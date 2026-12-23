import { beforeEach, describe, expect, it, vi } from "vitest";
import mongoose from "mongoose";
import { AdminUsersService } from "./admin-users.service.js";
import { AdminPanelError } from "./admin-panel.service.js";
import type { Admin } from "../../models/admin.model.js";

const callerId = new mongoose.Types.ObjectId();
const targetId = new mongoose.Types.ObjectId();

function adminDoc(overrides: Record<string, unknown> = {}) {
  return {
    _id: targetId,
    name: "Target Admin",
    email: "target@jobsetu.in",
    role: "editor",
    two_factor_enabled: false,
    last_login_at: null,
    createdAt: new Date("2026-01-01T00:00:00Z"),
    ...overrides,
  };
}

function setup(options: {
  existing?: ReturnType<typeof adminDoc> | null;
  otherSuperAdmins?: number;
  updated?: ReturnType<typeof adminDoc> | null;
} = {}) {
  const model = {
    findOne: vi.fn(() => ({
      lean: vi.fn().mockResolvedValue(
        options.existing === undefined ? adminDoc() : options.existing,
      ),
    })),
    findOneAndUpdate: vi.fn(() => ({
      lean: vi.fn().mockResolvedValue(options.updated ?? null),
    })),
    countDocuments: vi.fn().mockResolvedValue(options.otherSuperAdmins ?? 0),
    updateOne: vi.fn().mockResolvedValue({ modifiedCount: 1 }),
    create: vi.fn(),
  };
  const sessions = { revokeAllForAdmin: vi.fn().mockResolvedValue({ revokedCount: 3 }) };
  const activity = { logActivity: vi.fn().mockResolvedValue({}) };
  const hash = vi.fn().mockResolvedValue("hashed-password");

  const service = new AdminUsersService({
    model: model as unknown as typeof Admin,
    sessions: sessions as never,
    activity: activity as never,
    hash,
  });
  return { service, model, sessions, activity, hash };
}

const audit = { adminId: callerId, ip: "127.0.0.1", userAgent: "vitest" };

describe("AdminUsersService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("create", () => {
    it("hashes the password, stores the role and logs without secrets", async () => {
      const created = { ...adminDoc(), toObject: () => adminDoc() };
      const ctx = setup();
      ctx.model.create.mockResolvedValue(created);

      const result = await ctx.service.create(
        { name: "Target Admin", email: "target@jobsetu.in", password: "a-very-long-password", role: "editor" },
        audit,
      );

      expect(ctx.hash).toHaveBeenCalledWith("a-very-long-password");
      expect(ctx.model.create).toHaveBeenCalledWith(
        expect.objectContaining({ password_hash: "hashed-password", role: "editor", deleted_at: null }),
      );
      expect(result).not.toHaveProperty("password_hash");
      const logged = JSON.stringify(ctx.activity.logActivity.mock.calls[0][0]);
      expect(logged).not.toContain("a-very-long-password");
      expect(logged).not.toContain("hashed-password");
    });

    it("supports moderator role with scoped permitted_modules", async () => {
      const createdDoc = adminDoc({
        role: "moderator",
        permitted_modules: ["overview", "jobs"],
      });
      const ctx = setup();
      ctx.model.create.mockResolvedValue({ ...createdDoc, toObject: () => createdDoc });

      const result = await ctx.service.create(
        {
          name: "Mod One",
          email: "mod@jobsetu.in",
          password: "a-very-long-password",
          role: "moderator",
          permitted_modules: ["overview", "jobs"],
        },
        audit,
      );

      expect(result.role).toBe("moderator");
      expect(result.permitted_modules).toEqual(["overview", "jobs"]);
      expect(ctx.model.create).toHaveBeenCalledWith(
        expect.objectContaining({
          role: "moderator",
          permitted_modules: ["overview", "jobs"],
        }),
      );
    });

    it("maps a duplicate key error to 409 on the email field", async () => {
      const ctx = setup();
      ctx.model.create.mockRejectedValue(Object.assign(new Error("dup"), { code: 11000 }));
      await expect(
        ctx.service.create(
          { name: "A", email: "a@b.in", password: "a-very-long-password", role: "editor" },
          audit,
        ),
      ).rejects.toMatchObject({ statusCode: 409, field: "email" });
    });
  });

  describe("update", () => {
    it("blocks changing your own role", async () => {
      const ctx = setup({ existing: adminDoc({ _id: callerId, role: "super_admin" }) });
      await expect(
        ctx.service.update(callerId.toString(), { role: "editor" }, audit),
      ).rejects.toMatchObject({ statusCode: 403 });
      expect(ctx.model.findOneAndUpdate).not.toHaveBeenCalled();
    });

    it("blocks demoting the last active super admin", async () => {
      const ctx = setup({ existing: adminDoc({ role: "super_admin" }), otherSuperAdmins: 0 });
      await expect(
        ctx.service.update(targetId.toString(), { role: "editor" }, audit),
      ).rejects.toMatchObject({ statusCode: 409 });
    });

    it("allows demotion when another super admin exists and logs before/after", async () => {
      const ctx = setup({
        existing: adminDoc({ role: "super_admin" }),
        otherSuperAdmins: 1,
        updated: adminDoc({ role: "editor" }),
      });
      const result = await ctx.service.update(targetId.toString(), { role: "editor" }, audit);
      expect(result.role).toBe("editor");
      const entry = ctx.activity.logActivity.mock.calls[0][0];
      expect(entry.action).toBe("update");
      expect(entry.changes).toEqual({
        before: { role: "super_admin" },
        after: { role: "editor" },
      });
    });

    it("does nothing (and logs nothing) when no field actually changes", async () => {
      const ctx = setup();
      await ctx.service.update(targetId.toString(), { name: "Target Admin" }, audit);
      expect(ctx.model.findOneAndUpdate).not.toHaveBeenCalled();
      expect(ctx.activity.logActivity).not.toHaveBeenCalled();
    });

    it("returns 404 for an unknown admin", async () => {
      const ctx = setup({ existing: null });
      await expect(
        ctx.service.update(targetId.toString(), { name: "X" }, audit),
      ).rejects.toBeInstanceOf(AdminPanelError);
    });
  });

  describe("remove", () => {
    it("blocks deleting yourself", async () => {
      const ctx = setup();
      await expect(ctx.service.remove(callerId.toString(), audit)).rejects.toMatchObject({
        statusCode: 403,
      });
      expect(ctx.model.updateOne).not.toHaveBeenCalled();
    });

    it("blocks deleting the last active super admin", async () => {
      const ctx = setup({ existing: adminDoc({ role: "super_admin" }), otherSuperAdmins: 0 });
      await expect(ctx.service.remove(targetId.toString(), audit)).rejects.toMatchObject({
        statusCode: 409,
      });
      expect(ctx.model.updateOne).not.toHaveBeenCalled();
    });

    it("soft deletes, revokes every session and writes an audit entry", async () => {
      const ctx = setup();
      const result = await ctx.service.remove(targetId.toString(), audit);

      expect(result).toEqual({ deleted: true, id: targetId.toString() });
      const [, update] = ctx.model.updateOne.mock.calls[0];
      expect(update.$set.deleted_at).toBeInstanceOf(Date);
      expect(ctx.sessions.revokeAllForAdmin).toHaveBeenCalledWith(targetId.toString());
      expect(ctx.activity.logActivity.mock.calls[0][0]).toMatchObject({
        action: "delete",
        subject_type: "Admin",
      });
    });
  });

  describe("resetPassword", () => {
    it("blocks resetting your own password here", async () => {
      const ctx = setup();
      await expect(
        ctx.service.resetPassword(callerId.toString(), "a-very-long-password", audit),
      ).rejects.toMatchObject({ statusCode: 403 });
      expect(ctx.hash).not.toHaveBeenCalled();
    });

    it("stores only the hash, revokes sessions and never logs the password", async () => {
      const ctx = setup();
      const result = await ctx.service.resetPassword(
        targetId.toString(),
        "a-very-long-password",
        audit,
      );

      expect(result).toMatchObject({ reset: true, sessions_revoked: 3 });
      expect(ctx.model.updateOne.mock.calls[0][1]).toEqual({
        $set: { password_hash: "hashed-password" },
      });
      expect(ctx.sessions.revokeAllForAdmin).toHaveBeenCalledWith(targetId.toString());
      const logged = JSON.stringify(ctx.activity.logActivity.mock.calls[0][0]);
      expect(logged).not.toContain("a-very-long-password");
      expect(logged).not.toContain("hashed-password");
    });
  });

  describe("list", () => {
    it("paginates and escapes the search term", async () => {
      const chain = {
        sort: vi.fn().mockReturnThis(),
        skip: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        lean: vi.fn().mockResolvedValue([adminDoc()]),
      };
      const ctx = setup();
      ctx.model.countDocuments.mockResolvedValue(41);
      (ctx.model as unknown as { find: unknown }).find = vi.fn(() => chain);

      const result = await ctx.service.list({
        page: 2,
        per_page: 20,
        search: "a.b(c",
      });

      expect(chain.skip).toHaveBeenCalledWith(20);
      expect(chain.limit).toHaveBeenCalledWith(20);
      expect(result.meta).toEqual({ current_page: 2, last_page: 3, per_page: 20, total: 41 });
      const filter = (ctx.model as unknown as { find: { mock: { calls: unknown[][] } } }).find
        .mock.calls[0][0] as { $or: { name: RegExp }[]; deleted_at: null };
      expect(filter.deleted_at).toBeNull();
      expect(filter.$or[0].name.test("xa.b(cx")).toBe(true);
      expect(filter.$or[0].name.test("aXb(c")).toBe(false);
    });
  });
});
