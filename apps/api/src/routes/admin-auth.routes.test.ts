import { describe, expect, it, vi, beforeEach } from "vitest";
import express from "express";
import type { Request, Response, NextFunction } from "express";
import request from "supertest";
import mongoose from "mongoose";
import { createAdminAuthRouter } from "./admin-auth.routes.js";
import { AdminAuthController } from "../controllers/admin-auth.controller.js";
import { AdminAuthService } from "../services/auth/admin-auth.service.js";
import { errorHandler } from "../middleware/error.middleware.js";
import type { AdminDocument } from "../repositories/admin.repository.js";
import type { AdminSessionDocument } from "../repositories/admin-session.repository.js";

describe("Admin Auth Routes", () => {
  const adminId = new mongoose.Types.ObjectId();
  const sessionId = new mongoose.Types.ObjectId();

  let mockService: Partial<AdminAuthService>;
  let app: express.Express;

  beforeEach(() => {
    mockService = {
      login: vi.fn(),
      logout: vi.fn().mockResolvedValue(true),
      logoutAll: vi.fn().mockResolvedValue(3),
      getProfile: vi.fn().mockResolvedValue({
        id: adminId.toString(),
        name: "Super Admin",
        email: "admin@jobsetu.in",
        role: "super_admin",
        two_factor_enabled: false,
        last_login_at: new Date(),
      }),
      updateProfile: vi.fn().mockResolvedValue({
        id: adminId.toString(),
        name: "Updated Admin",
        email: "admin@jobsetu.in",
        role: "super_admin",
        two_factor_enabled: false,
      }),
      changePassword: vi.fn().mockResolvedValue(true),
      setupTotp: vi.fn().mockResolvedValue({
        secret: "JBSWY3DPEHPK3PXP",
        otpauth_url: "otpauth://totp/Job%20Setu:admin%40jobsetu.in?secret=JBSWY3DPEHPK3PXP",
      }),
      verifyAndEnableTotp: vi.fn().mockResolvedValue(true),
      disableTotp: vi.fn().mockResolvedValue(true),
      getActivityLogs: vi.fn().mockResolvedValue({
        logs: [
          {
            _id: new mongoose.Types.ObjectId(),
            admin_id: adminId,
            action: "login",
            subject_type: "Admin",
            description: "Super Admin logged in successfully.",
            createdAt: new Date(),
          },
        ],
        total: 1,
      }),
    };

    const controller = new AdminAuthController(mockService as AdminAuthService);

    // Mock auth middleware for route testing
    const mockAuthMiddleware = (req: Request, res: Response, next: NextFunction) => {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        res.status(401).json({
          message: "Authentication required. Bearer token missing.",
          errors: [],
        });
        return;
      }
      req.admin = {
        _id: adminId,
        name: "Super Admin",
        email: "admin@jobsetu.in",
        role: "super_admin",
      } as unknown as AdminDocument;
      req.adminSession = {
        _id: sessionId,
        admin_id: adminId,
      } as unknown as AdminSessionDocument;
      next();
    };

    const mockRoleMiddleware = (req: Request, res: Response, next: NextFunction) => {
      if (req.admin?.role !== "super_admin") {
        res.status(403).json({
          message: "Access denied. Insufficient administrative privileges.",
          errors: [],
        });
        return;
      }
      next();
    };

    const mockPassThroughLimiter = (_req: Request, _res: Response, next: NextFunction) => next();

    const router = createAdminAuthRouter({
      controller,
      authMiddleware: mockAuthMiddleware,
      roleMiddleware: mockRoleMiddleware,
      loginLimiter: mockPassThroughLimiter,
      changePasswordLimiter: mockPassThroughLimiter,
    });

    app = express();
    app.use(express.json());
    app.use("/api/v1", router);
    app.use(errorHandler);
  });

  describe("POST /api/v1/admin/auth/login", () => {
    it("returns 200 with token and admin data upon valid login", async () => {
      mockService.login = vi.fn().mockResolvedValue({
        requires_2fa: false,
        token: "a".repeat(64),
        admin: {
          id: adminId.toString(),
          name: "Super Admin",
          email: "admin@jobsetu.in",
          role: "super_admin",
          two_factor_enabled: false,
          last_login_at: new Date(),
        },
      });

      const res = await request(app)
        .post("/api/v1/admin/auth/login")
        .send({
          email: "admin@jobsetu.in",
          password: "SuperSecretPassword123!",
        });

      expect(res.status).toBe(200);
      expect(res.body.data.token).toBe("a".repeat(64));
      expect(res.body.data.admin.email).toBe("admin@jobsetu.in");
      expect(res.body.message).toBe("Admin login successful.");
    });

    it("returns 200 with 2FA challenge when 2FA is required", async () => {
      mockService.login = vi.fn().mockResolvedValue({
        requires_2fa: true,
        email: "admin@jobsetu.in",
        message: "Two-factor authentication code is required.",
      });

      const res = await request(app)
        .post("/api/v1/admin/auth/login")
        .send({
          email: "admin@jobsetu.in",
          password: "SuperSecretPassword123!",
        });

      expect(res.status).toBe(200);
      expect(res.body.data.requires_2fa).toBe(true);
      expect(res.body.data.email).toBe("admin@jobsetu.in");
    });

    it("returns 400 validation error when email is malformed", async () => {
      const res = await request(app)
        .post("/api/v1/admin/auth/login")
        .send({
          email: "not-an-email",
          password: "Password123!",
        });

      expect(res.status).toBe(400);
      expect(res.body.errors).toBeDefined();
    });
  });

  describe("POST /api/v1/admin/auth/logout & logout-all", () => {
    it("returns 200 and logs out current session", async () => {
      const res = await request(app)
        .post("/api/v1/admin/auth/logout")
        .set("Authorization", `Bearer ${"b".repeat(64)}`);

      expect(res.status).toBe(200);
      expect(res.body.data.success).toBe(true);
    });

    it("returns 200 and revokes all sessions on logout-all", async () => {
      const res = await request(app)
        .post("/api/v1/admin/auth/logout-all")
        .set("Authorization", `Bearer ${"b".repeat(64)}`);

      expect(res.status).toBe(200);
      expect(res.body.data.revoked_count).toBe(3);
    });

    it("rejects unauthenticated logout requests with 401", async () => {
      const res = await request(app).post("/api/v1/admin/auth/logout");
      expect(res.status).toBe(401);
    });
  });

  describe("GET & PUT /api/v1/admin/profile", () => {
    it("retrieves admin profile on GET /admin/profile", async () => {
      const res = await request(app)
        .get("/api/v1/admin/profile")
        .set("Authorization", `Bearer ${"b".repeat(64)}`);

      expect(res.status).toBe(200);
      expect(res.body.data.name).toBe("Super Admin");
      expect(res.body.data.role).toBe("super_admin");
    });

    it("retrieves admin profile on GET /admin/me alias", async () => {
      const res = await request(app)
        .get("/api/v1/admin/me")
        .set("Authorization", `Bearer ${"b".repeat(64)}`);

      expect(res.status).toBe(200);
      expect(res.body.data.email).toBe("admin@jobsetu.in");
    });

    it("updates admin profile on PUT /admin/profile", async () => {
      const res = await request(app)
        .put("/api/v1/admin/profile")
        .set("Authorization", `Bearer ${"b".repeat(64)}`)
        .send({ name: "Updated Admin" });

      expect(res.status).toBe(200);
      expect(res.body.data.name).toBe("Updated Admin");
    });
  });

  describe("POST /api/v1/admin/change-password", () => {
    it("changes password successfully", async () => {
      const res = await request(app)
        .post("/api/v1/admin/change-password")
        .set("Authorization", `Bearer ${"b".repeat(64)}`)
        .send({
          current_password: "OldPassword123!",
          new_password: "NewPassword456!",
          confirm_new_password: "NewPassword456!",
        });

      expect(res.status).toBe(200);
      expect(res.body.data.success).toBe(true);
      expect(res.body.message).toBe("Password changed successfully.");
    });

    it("rejects a new password shorter than 12 characters", async () => {
      const res = await request(app)
        .post("/api/v1/admin/change-password")
        .set("Authorization", `Bearer ${"b".repeat(64)}`)
        .send({
          current_password: "OldPassword123!",
          new_password: "Short123!",
          confirm_new_password: "Short123!",
        });

      expect(res.status).toBe(400);
      expect(mockService.changePassword).not.toHaveBeenCalled();
    });

    it("rejects password change if new passwords do not match", async () => {
      const res = await request(app)
        .post("/api/v1/admin/change-password")
        .set("Authorization", `Bearer ${"b".repeat(64)}`)
        .send({
          current_password: "OldPassword123!",
          new_password: "NewPassword456!",
          confirm_new_password: "DifferentPassword456!",
        });

      expect(res.status).toBe(400);
      expect(res.body.errors[0].message).toContain("Passwords do not match");
    });
  });

  describe("2FA Setup, Verify, and Disable Endpoints", () => {
    it("generates 2FA setup secret", async () => {
      const res = await request(app)
        .post("/api/v1/admin/2fa/setup")
        .set("Authorization", `Bearer ${"b".repeat(64)}`);

      expect(res.status).toBe(200);
      expect(res.body.data.secret).toBe("JBSWY3DPEHPK3PXP");
      expect(res.body.data.otpauth_url).toContain("otpauth://totp/");
    });

    it("verifies and enables 2FA with 6-digit code", async () => {
      const res = await request(app)
        .post("/api/v1/admin/2fa/verify")
        .set("Authorization", `Bearer ${"b".repeat(64)}`)
        .send({ totp_code: "123456" });

      expect(res.status).toBe(200);
      expect(res.body.data.two_factor_enabled).toBe(true);
    });

    it("disables 2FA with password confirmation", async () => {
      const res = await request(app)
        .post("/api/v1/admin/2fa/disable")
        .set("Authorization", `Bearer ${"b".repeat(64)}`)
        .send({ password: "CurrentPassword123!" });

      expect(res.status).toBe(200);
      expect(res.body.data.two_factor_enabled).toBe(false);
    });
  });

  describe("GET /api/v1/admin/activity-logs", () => {
    it("returns paginated activity logs per PRD Section 8.9", async () => {
      const res = await request(app)
        .get("/api/v1/admin/activity-logs?page=1&limit=10")
        .set("Authorization", `Bearer ${"b".repeat(64)}`);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data[0].action).toBe("login");
      expect(res.body.meta.total).toBe(1);
    });

    it("uses default page=1 and limit=20 when query parameters are omitted", async () => {
      const res = await request(app)
        .get("/api/v1/admin/activity-logs")
        .set("Authorization", `Bearer ${"b".repeat(64)}`);

      expect(res.status).toBe(200);
      expect(mockService.getActivityLogs).toHaveBeenCalledWith(
        adminId,
        { limit: 20, skip: 0 },
      );
    });

    it("accepts valid custom page and limit query parameters", async () => {
      const res = await request(app)
        .get("/api/v1/admin/activity-logs?page=3&limit=50")
        .set("Authorization", `Bearer ${"b".repeat(64)}`);

      expect(res.status).toBe(200);
      expect(mockService.getActivityLogs).toHaveBeenCalledWith(
        adminId,
        { limit: 50, skip: 100 },
      );
    });

    it("rejects page less than 1 with 400 validation error", async () => {
      const res = await request(app)
        .get("/api/v1/admin/activity-logs?page=0")
        .set("Authorization", `Bearer ${"b".repeat(64)}`);

      expect(res.status).toBe(400);
      expect(res.body.errors[0].message).toContain("Page must be at least 1");
    });

    it("rejects limit greater than 100 with 400 validation error", async () => {
      const res = await request(app)
        .get("/api/v1/admin/activity-logs?limit=101")
        .set("Authorization", `Bearer ${"b".repeat(64)}`);

      expect(res.status).toBe(400);
      expect(res.body.errors[0].message).toContain("Limit cannot exceed 100");
    });

    it("rejects non-numeric page with 400 validation error", async () => {
      const res = await request(app)
        .get("/api/v1/admin/activity-logs?page=abc")
        .set("Authorization", `Bearer ${"b".repeat(64)}`);

      expect(res.status).toBe(400);
      expect(res.body.errors[0].message).toContain("Page must be a valid number");
    });
  });
});
