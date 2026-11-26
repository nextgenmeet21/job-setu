import { describe, expect, it, vi, beforeEach } from "vitest";
import mongoose from "mongoose";
import { AdminRepository } from "./admin.repository.js";
import { AdminSessionRepository } from "./admin-session.repository.js";
import { ActivityLogRepository } from "./activity-log.repository.js";

describe("Admin Repositories", () => {
  const adminId = new mongoose.Types.ObjectId();
  const sessionId = new mongoose.Types.ObjectId();

  describe("AdminRepository", () => {
    let mockModel: Record<string, ReturnType<typeof vi.fn>>;
    let repo: AdminRepository;

    beforeEach(() => {
      mockModel = {
        findOne: vi.fn(),
        create: vi.fn(),
        updateOne: vi.fn(),
        findOneAndUpdate: vi.fn(),
      };
      repo = new AdminRepository(mockModel as unknown as typeof mongoose.Model);
    });

    it("finds active admin by email (case-insensitive and trimmed)", async () => {
      const mockExec = vi.fn().mockResolvedValue({
        _id: adminId,
        email: "superadmin@jobsetu.in",
      });
      mockModel.findOne.mockReturnValue({
        select: vi.fn().mockReturnThis(),
        exec: mockExec,
      });

      const result = await repo.findByEmail("  SuperAdmin@JobSetu.in  ", true);

      expect(mockModel.findOne).toHaveBeenCalledWith({
        email: "superadmin@jobsetu.in",
        deleted_at: null,
      });
      expect(result).toBeDefined();
    });

    it("creates a new admin record with trimmed email and default role", async () => {
      mockModel.create.mockResolvedValue({
        _id: adminId,
        name: "Test Admin",
        email: "test@jobsetu.in",
        role: "super_admin",
      });

      const result = await repo.createAdmin({
        name: "Test Admin",
        email: "Test@JobSetu.in",
        password_hash: "hash123",
      });

      expect(mockModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          email: "test@jobsetu.in",
          role: "super_admin",
          deleted_at: null,
        }),
      );
      expect(result).toBeDefined();
    });

    it("updates admin password hash", async () => {
      mockModel.updateOne.mockReturnValue({
        exec: vi.fn().mockResolvedValue({ modifiedCount: 1 }),
      });

      const success = await repo.updatePassword(adminId, "newHash456");
      expect(success).toBe(true);
      expect(mockModel.updateOne).toHaveBeenCalledWith(
        { _id: adminId, deleted_at: null },
        { $set: { password_hash: "newHash456" } },
      );
    });

    it("updates two-factor authentication configuration", async () => {
      mockModel.updateOne.mockReturnValue({
        exec: vi.fn().mockResolvedValue({ modifiedCount: 1 }),
      });

      const success = await repo.updateTwoFactor(adminId, true, "SECRET123");
      expect(success).toBe(true);
      expect(mockModel.updateOne).toHaveBeenCalledWith(
        { _id: adminId, deleted_at: null },
        { $set: { two_factor_enabled: true, two_factor_secret: "SECRET123" } },
      );
    });
  });

  describe("AdminSessionRepository", () => {
    let mockModel: Record<string, ReturnType<typeof vi.fn>>;
    let repo: AdminSessionRepository;

    beforeEach(() => {
      mockModel = {
        create: vi.fn(),
        findOne: vi.fn(),
        updateOne: vi.fn(),
        updateMany: vi.fn(),
      };
      repo = new AdminSessionRepository(mockModel as unknown as typeof mongoose.Model);
    });

    it("creates an admin session and strips token_hash from return", async () => {
      const createdDoc = {
        _id: sessionId,
        admin_id: adminId,
        token_hash: "secret_hash",
        device_name: "MacBook",
        expires_at: new Date(),
        _doc: { token_hash: "secret_hash" },
      };
      mockModel.create.mockResolvedValue(createdDoc);

      const result = await repo.createSession({
        admin_id: adminId,
        token_hash: "hash_to_store",
        device_name: "MacBook",
        expires_at: new Date(),
      });

      expect(mockModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          admin_id: adminId,
          token_hash: "hash_to_store",
          revoked_at: null,
        }),
      );
      expect((result as unknown as Record<string, unknown>).token_hash).toBeUndefined();
    });

    it("finds active session by token hash", async () => {
      const mockExec = vi.fn().mockResolvedValue({
        _id: sessionId,
        admin_id: adminId,
      });
      mockModel.findOne.mockReturnValue({ exec: mockExec });

      const result = await repo.findActiveByTokenHash("testhash123");
      expect(mockModel.findOne).toHaveBeenCalledWith(
        expect.objectContaining({
          token_hash: "testhash123",
          revoked_at: null,
        }),
      );
      expect(result).toBeDefined();
    });

    it("revokes session by token hash", async () => {
      mockModel.updateOne.mockReturnValue({
        exec: vi.fn().mockResolvedValue({ modifiedCount: 1 }),
      });

      const success = await repo.revokeByTokenHash("testhash123");
      expect(success).toBe(true);
      expect(mockModel.updateOne).toHaveBeenCalledWith(
        { token_hash: "testhash123", revoked_at: null },
        expect.objectContaining({ $set: expect.any(Object) }),
      );
    });

    it("revokes all active sessions for an admin", async () => {
      mockModel.updateMany.mockReturnValue({
        exec: vi.fn().mockResolvedValue({ modifiedCount: 3 }),
      });

      const result = await repo.revokeAllForAdmin(adminId);
      expect(result.revokedCount).toBe(3);
      expect(mockModel.updateMany).toHaveBeenCalledWith(
        { admin_id: adminId, revoked_at: null },
        expect.objectContaining({ $set: expect.any(Object) }),
      );
    });
  });

  describe("ActivityLogRepository", () => {
    let mockModel: Record<string, ReturnType<typeof vi.fn>>;
    let repo: ActivityLogRepository;

    beforeEach(() => {
      mockModel = {
        create: vi.fn(),
        find: vi.fn(),
        countDocuments: vi.fn(),
      };
      repo = new ActivityLogRepository(mockModel as unknown as typeof mongoose.Model);
    });

    it("records an administrative action per PRD Section 8.9", async () => {
      mockModel.create.mockResolvedValue({
        _id: new mongoose.Types.ObjectId(),
        admin_id: adminId,
        action: "login",
        subject_type: "Admin",
      });

      const result = await repo.logActivity({
        admin_id: adminId,
        action: "login",
        subject_type: "Admin",
        description: "Super Admin logged in.",
      });

      expect(mockModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          admin_id: adminId,
          action: "login",
          subject_type: "Admin",
          description: "Super Admin logged in.",
        }),
      );
      expect(result).toBeDefined();
    });

    it("retrieves paginated activity logs", async () => {
      const mockExecFind = vi.fn().mockResolvedValue([{ action: "login" }]);
      const mockExecCount = vi.fn().mockResolvedValue(1);

      mockModel.find.mockReturnValue({
        sort: vi.fn().mockReturnThis(),
        skip: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnValue({ exec: mockExecFind }),
      });
      mockModel.countDocuments.mockReturnValue({ exec: mockExecCount });

      const result = await repo.findRecent({ admin_id: adminId, limit: 10, skip: 0 });
      expect(result.logs.length).toBe(1);
      expect(result.total).toBe(1);
    });
  });
});
