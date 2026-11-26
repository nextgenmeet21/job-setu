import { describe, expect, it, vi } from "vitest";
import mongoose from "mongoose";
import type { Request, Response } from "express";
import {
  createAdminAuthMiddleware,
  verifyAdminSession,
} from "./admin-auth.middleware.js";
import {
  createCandidateAuthMiddleware,
  verifyCandidateSession,
} from "./auth.middleware.js";
import { generateSessionToken, hashSessionToken } from "../utils/auth-crypto.js";
import type { UserRepository } from "../repositories/user.repository.js";
import type { SessionRepository } from "../repositories/session.repository.js";
import type { AdminRepository } from "../repositories/admin.repository.js";
import type { AdminSessionRepository } from "../repositories/admin-session.repository.js";

describe("Candidate and Admin Authentication Isolation", () => {
  const candidateUserId = new mongoose.Types.ObjectId();
  const candidateSessionId = new mongoose.Types.ObjectId();
  const adminId = new mongoose.Types.ObjectId();
  const adminSessionId = new mongoose.Types.ObjectId();

  const candidateToken = generateSessionToken(32);
  const candidateTokenHash = hashSessionToken(candidateToken);

  const adminToken = generateSessionToken(32);
  const adminTokenHash = hashSessionToken(adminToken);

  // Candidate DB Mock: holds candidate session & user, knows NOTHING about admin tokens
  const mockCandidateSessionRepo = {
    findActiveByTokenHash: vi.fn(async (tokenHash: string) => {
      if (tokenHash === candidateTokenHash) {
        return {
          _id: candidateSessionId,
          user_id: candidateUserId,
          last_used_at: new Date(),
        };
      }
      return null;
    }),
    touchLastUsed: vi.fn().mockResolvedValue(true),
  };

  const mockCandidateUserRepo = {
    findById: vi.fn(async (userId: mongoose.Types.ObjectId | string) => {
      if (userId.toString() === candidateUserId.toString()) {
        return {
          _id: candidateUserId,
          name: "Candidate User",
          email: "candidate@example.com",
          status: "active",
          deleted_at: null,
        };
      }
      return null;
    }),
  };

  // Admin DB Mock: holds admin session & admin user, knows NOTHING about candidate tokens
  const mockAdminSessionRepo = {
    findActiveByTokenHash: vi.fn(async (tokenHash: string) => {
      if (tokenHash === adminTokenHash) {
        return {
          _id: adminSessionId,
          admin_id: adminId,
          last_used_at: new Date(),
        };
      }
      return null;
    }),
    touchLastUsed: vi.fn().mockResolvedValue(true),
  };

  const mockAdminRepo = {
    findById: vi.fn(async (id: mongoose.Types.ObjectId | string) => {
      if (id.toString() === adminId.toString()) {
        return {
          _id: adminId,
          name: "Super Admin",
          email: "admin@jobsetu.in",
          role: "super_admin",
          deleted_at: null,
        };
      }
      return null;
    }),
  };

  describe("Cross-boundary session rejection", () => {
    it("strictly rejects candidate token when presented to authenticateAdmin", async () => {
      const req = {
        headers: { authorization: `Bearer ${candidateToken}` },
      } as Request;

      const result = await verifyAdminSession(req, {
        adminRepo: mockAdminRepo as unknown as AdminRepository,
        sessionRepo: mockAdminSessionRepo as unknown as AdminSessionRepository,
      });

      expect(result.success).toBe(false);
      expect(result.admin).toBeUndefined();
      expect(result.error?.statusCode).toBe(401);
      expect(result.error?.message).toContain("Invalid, expired, or revoked admin session token");
    });

    it("strictly rejects admin token when presented to authenticateCandidate", async () => {
      const req = {
        headers: { authorization: `Bearer ${adminToken}` },
      } as Request;

      const result = await verifyCandidateSession(req, {
        userRepo: mockCandidateUserRepo as unknown as UserRepository,
        sessionRepo: mockCandidateSessionRepo as unknown as SessionRepository,
      });

      expect(result.success).toBe(false);
      expect(result.user).toBeUndefined();
      expect(result.error?.statusCode).toBe(401);
      expect(result.error?.message).toContain("Invalid or expired session token");
    });

    it("admin middleware attaches req.admin and req.adminSession, never req.user or req.session", async () => {
      const req = {
        headers: { authorization: `Bearer ${adminToken}` },
      } as unknown as Request;
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response;
      const next = vi.fn();

      const middleware = createAdminAuthMiddleware({
        adminRepo: mockAdminRepo as unknown as AdminRepository,
        sessionRepo: mockAdminSessionRepo as unknown as AdminSessionRepository,
      });

      await middleware(req, res, next);

      expect(next).toHaveBeenCalled();
      expect(req.admin).toBeDefined();
      expect(req.admin?._id).toBe(adminId);
      expect(req.adminSession).toBeDefined();
      expect(req.user).toBeUndefined();
      expect(req.session).toBeUndefined();
    });

    it("candidate middleware attaches req.user and req.session, never req.admin or req.adminSession", async () => {
      const req = {
        headers: { authorization: `Bearer ${candidateToken}` },
      } as unknown as Request;
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response;
      const next = vi.fn();

      const middleware = createCandidateAuthMiddleware({
        userRepo: mockCandidateUserRepo as unknown as UserRepository,
        sessionRepo: mockCandidateSessionRepo as unknown as SessionRepository,
      });

      await middleware(req, res, next);

      expect(next).toHaveBeenCalled();
      expect(req.user).toBeDefined();
      expect(req.user?._id).toBe(candidateUserId);
      expect(req.session).toBeDefined();
      expect(req.admin).toBeUndefined();
      expect(req.adminSession).toBeUndefined();
    });
  });
});
