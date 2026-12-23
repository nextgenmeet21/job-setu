import { describe, expect, it, vi, beforeEach } from "vitest";
import mongoose from "mongoose";
import type { Request, Response } from "express";
import {
  createAdminAuthMiddleware,
  requireAdminModule,
  requireAdminRole,
  verifyAdminSession,
} from "./admin-auth.middleware.js";
import { generateSessionToken, hashSessionToken } from "../utils/auth-crypto.js";
import type { AdminRepository } from "../repositories/admin.repository.js";
import type { AdminSessionRepository } from "../repositories/admin-session.repository.js";

describe("admin-auth middleware", () => {
  const adminId = new mongoose.Types.ObjectId();
  const sessionId = new mongoose.Types.ObjectId();

  let mockAdminRepo: Partial<AdminRepository>;
  let mockSessionRepo: Partial<AdminSessionRepository>;

  beforeEach(() => {
    mockAdminRepo = {
      findById: vi.fn(),
    };
    mockSessionRepo = {
      findActiveByTokenHash: vi.fn(),
      touchLastUsed: vi.fn().mockResolvedValue(true),
    };
  });

  describe("verifyAdminSession", () => {
    it("fails when authorization header is missing", async () => {
      const req = { headers: {} } as Request;
      const result = await verifyAdminSession(req, {
        adminRepo: mockAdminRepo as AdminRepository,
        sessionRepo: mockSessionRepo as AdminSessionRepository,
      });

      expect(result.success).toBe(false);
      expect(result.error?.statusCode).toBe(401);
      expect(result.error?.message).toContain("Bearer token missing");
    });

    it("fails when token is not 64 hex characters", async () => {
      const req = {
        headers: { authorization: "Bearer short-invalid-token" },
      } as Request;
      const result = await verifyAdminSession(req, {
        adminRepo: mockAdminRepo as AdminRepository,
        sessionRepo: mockSessionRepo as AdminSessionRepository,
      });

      expect(result.success).toBe(false);
      expect(result.error?.statusCode).toBe(401);
      expect(result.error?.message).toContain("Invalid session token format");
    });

    it("fails when session is expired or not found", async () => {
      const rawToken = generateSessionToken(32);
      const req = {
        headers: { authorization: `Bearer ${rawToken}` },
      } as Request;

      mockSessionRepo.findActiveByTokenHash = vi.fn().mockResolvedValue(null);

      const result = await verifyAdminSession(req, {
        adminRepo: mockAdminRepo as AdminRepository,
        sessionRepo: mockSessionRepo as AdminSessionRepository,
      });

      expect(result.success).toBe(false);
      expect(result.error?.statusCode).toBe(401);
      expect(result.error?.message).toContain("Invalid, expired, or revoked");
    });

    it("fails when admin account is soft-deleted", async () => {
      const rawToken = generateSessionToken(32);
      const req = {
        headers: { authorization: `Bearer ${rawToken}` },
      } as Request;

      mockSessionRepo.findActiveByTokenHash = vi.fn().mockResolvedValue({
        _id: sessionId,
        admin_id: adminId,
        last_used_at: new Date(),
      });

      mockAdminRepo.findById = vi.fn().mockResolvedValue({
        _id: adminId,
        name: "Admin",
        email: "admin@jobsetu.in",
        role: "super_admin",
        deleted_at: new Date(),
      });

      const result = await verifyAdminSession(req, {
        adminRepo: mockAdminRepo as AdminRepository,
        sessionRepo: mockSessionRepo as AdminSessionRepository,
      });

      expect(result.success).toBe(false);
      expect(result.error?.statusCode).toBe(401);
      expect(result.error?.message).toContain("deactivated");
    });

    it("succeeds and returns admin and session when valid", async () => {
      const rawToken = generateSessionToken(32);
      const tokenHash = hashSessionToken(rawToken);
      const req = {
        headers: { authorization: `Bearer ${rawToken}` },
      } as Request;

      const mockSession = {
        _id: sessionId,
        admin_id: adminId,
        last_used_at: new Date(Date.now() - 120 * 1000), // 2 mins ago (should trigger touch)
      };

      const mockAdmin = {
        _id: adminId,
        name: "Super Admin",
        email: "admin@jobsetu.in",
        role: "super_admin",
        deleted_at: null,
      };

      mockSessionRepo.findActiveByTokenHash = vi.fn().mockResolvedValue(mockSession);
      mockAdminRepo.findById = vi.fn().mockResolvedValue(mockAdmin);

      const result = await verifyAdminSession(req, {
        adminRepo: mockAdminRepo as AdminRepository,
        sessionRepo: mockSessionRepo as AdminSessionRepository,
      });

      expect(result.success).toBe(true);
      expect(result.admin).toBe(mockAdmin);
      expect(result.session).toBe(mockSession);
      expect(mockSessionRepo.findActiveByTokenHash).toHaveBeenCalledWith(
        tokenHash,
        expect.any(Object),
      );
      expect(mockSessionRepo.touchLastUsed).toHaveBeenCalledWith(
        sessionId,
        expect.any(Object),
      );
    });
  });

  describe("authenticateAdmin middleware", () => {
    it("calls next() when verification succeeds", async () => {
      const rawToken = generateSessionToken(32);
      const req = {
        headers: { authorization: `Bearer ${rawToken}` },
      } as unknown as Request;
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response;
      const next = vi.fn();

      mockSessionRepo.findActiveByTokenHash = vi.fn().mockResolvedValue({
        _id: sessionId,
        admin_id: adminId,
        last_used_at: new Date(),
      });

      mockAdminRepo.findById = vi.fn().mockResolvedValue({
        _id: adminId,
        role: "super_admin",
        deleted_at: null,
      });

      const middleware = createAdminAuthMiddleware({
        adminRepo: mockAdminRepo as AdminRepository,
        sessionRepo: mockSessionRepo as AdminSessionRepository,
      });

      await middleware(req, res, next);

      expect(next).toHaveBeenCalled();
      expect(req.admin).toBeDefined();
      expect(req.adminSession).toBeDefined();
    });

    it("rejects request with 401 when verification fails", async () => {
      const req = { headers: {} } as unknown as Request;
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response;
      const next = vi.fn();

      const middleware = createAdminAuthMiddleware({
        adminRepo: mockAdminRepo as AdminRepository,
        sessionRepo: mockSessionRepo as AdminSessionRepository,
      });

      await middleware(req, res, next);

      expect(next).not.toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(401);
    });
  });

  describe("requireAdminRole middleware", () => {
    it("allows access when admin role matches", () => {
      const req = {
        admin: { role: "super_admin" },
      } as unknown as Request;
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response;
      const next = vi.fn();

      const middleware = requireAdminRole("super_admin");
      middleware(req, res, next);

      expect(next).toHaveBeenCalled();
    });

    it("rejects access with 403 when admin role does not match", () => {
      const req = {
        admin: { role: "moderator" },
      } as unknown as Request;
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response;
      const next = vi.fn();

      const middleware = requireAdminRole("super_admin");
      middleware(req, res, next);

      expect(next).not.toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(403);
    });
  });

  describe("requireAdminModule middleware", () => {
    it("allows super_admin to access any module", () => {
      const req = {
        admin: { role: "super_admin", permitted_modules: [] },
      } as unknown as Request;
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response;
      const next = vi.fn();

      requireAdminModule("ads")(req, res, next);
      expect(next).toHaveBeenCalled();
    });

    it("restricts scoped editor/moderator to permitted_modules when configured", () => {
      const req = {
        admin: { role: "moderator", permitted_modules: ["overview", "jobs"] },
      } as unknown as Request;
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response;
      const nextAllowed = vi.fn();
      const nextBlocked = vi.fn();

      requireAdminModule("jobs")(req, res, nextAllowed);
      expect(nextAllowed).toHaveBeenCalled();

      requireAdminModule("ads")(req, res, nextBlocked);
      expect(nextBlocked).not.toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(403);
    });
  });
});
