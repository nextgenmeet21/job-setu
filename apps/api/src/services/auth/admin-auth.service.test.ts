import { describe, expect, it, vi, beforeEach } from "vitest";
import mongoose from "mongoose";
import {
  AdminAuthService,
  InvalidAdminCredentialsError,
  InvalidTotpCodeError,
  InvalidCurrentPasswordError,
} from "./admin-auth.service.js";
import {
  generateTotpCode,
  generateTotpSecret,
  hashPassword,
} from "../../utils/admin-crypto.js";
import type { AdminRepository } from "../../repositories/admin.repository.js";
import type { AdminSessionRepository } from "../../repositories/admin-session.repository.js";
import type { ActivityLogRepository } from "../../repositories/activity-log.repository.js";

import type { AdminSessionDocument } from "../../repositories/admin-session.repository.js";
import type { ActivityLogDocument } from "../../repositories/activity-log.repository.js";

describe("AdminAuthService", () => {
  const adminId = new mongoose.Types.ObjectId();
  const mockPassword = "SuperAdminPassword123!";
  let mockPasswordHash: string;

  let mockAdminRepo: Partial<AdminRepository>;
  let mockSessionRepo: Partial<AdminSessionRepository>;
  let mockActivityRepo: Partial<ActivityLogRepository>;
  let service: AdminAuthService;

  beforeEach(async () => {
    mockPasswordHash = await hashPassword(mockPassword);

    mockAdminRepo = {
      findByEmail: vi.fn(),
      findById: vi.fn(),
      updatePassword: vi.fn().mockResolvedValue(true),
      updateLastLogin: vi.fn().mockResolvedValue(true),
      updateTwoFactor: vi.fn().mockResolvedValue(true),
      updateProfile: vi.fn(),
    };

    mockSessionRepo = {
      createSession: vi.fn().mockResolvedValue({ _id: new mongoose.Types.ObjectId() } as unknown as AdminSessionDocument),
      revokeByTokenHash: vi.fn().mockResolvedValue(true),
      revokeAllForAdmin: vi.fn().mockResolvedValue({ revokedCount: 2 }),
      revokeOthersForAdmin: vi.fn().mockResolvedValue({ revokedCount: 1 }),
      findActiveByTokenHash: vi.fn(),
      touchLastUsed: vi.fn().mockResolvedValue(true),
    };

    mockActivityRepo = {
      logActivity: vi.fn().mockResolvedValue({ _id: new mongoose.Types.ObjectId() } as unknown as ActivityLogDocument),
      findRecent: vi.fn().mockResolvedValue({ logs: [], total: 0 }),
    };

    service = new AdminAuthService(
      mockAdminRepo as AdminRepository,
      mockSessionRepo as AdminSessionRepository,
      mockActivityRepo as ActivityLogRepository,
    );
  });

  describe("login", () => {
    it("successfully logs in admin with valid password when 2FA is disabled", async () => {
      mockAdminRepo.findByEmail = vi.fn().mockResolvedValue({
        _id: adminId,
        name: "Super Admin",
        email: "admin@jobsetu.in",
        password_hash: mockPasswordHash,
        role: "super_admin",
        two_factor_enabled: false,
        deleted_at: null,
      });

      const result = await service.login({
        email: "admin@jobsetu.in",
        password: mockPassword,
      });

      expect(result.requires_2fa).toBe(false);
      if (!result.requires_2fa) {
        expect(result.token).toMatch(/^[a-f0-9]{64}$/);
        expect(result.admin.email).toBe("admin@jobsetu.in");
        expect(result.admin.role).toBe("super_admin");
      }

      expect(mockSessionRepo.createSession).toHaveBeenCalled();
      expect(mockAdminRepo.updateLastLogin).toHaveBeenCalled();
      expect(mockActivityRepo.logActivity).toHaveBeenCalledWith(
        expect.objectContaining({
          admin_id: adminId,
          action: "login",
          subject_type: "Admin",
        }),
      );
    });

    it("rejects login when password does not match", async () => {
      mockAdminRepo.findByEmail = vi.fn().mockResolvedValue({
        _id: adminId,
        name: "Super Admin",
        email: "admin@jobsetu.in",
        password_hash: mockPasswordHash,
        role: "super_admin",
        two_factor_enabled: false,
        deleted_at: null,
      });

      await expect(
        service.login({
          email: "admin@jobsetu.in",
          password: "WrongPassword!",
        }),
      ).rejects.toThrow(InvalidAdminCredentialsError);

      expect(mockSessionRepo.createSession).not.toHaveBeenCalled();
    });

    it("rejects login when admin is soft-deleted", async () => {
      mockAdminRepo.findByEmail = vi.fn().mockResolvedValue({
        _id: adminId,
        name: "Super Admin",
        email: "admin@jobsetu.in",
        password_hash: mockPasswordHash,
        role: "super_admin",
        two_factor_enabled: false,
        deleted_at: new Date(),
      });

      await expect(
        service.login({
          email: "admin@jobsetu.in",
          password: mockPassword,
        }),
      ).rejects.toThrow(InvalidAdminCredentialsError);
    });

    it("returns requires_2fa challenge when 2FA is enabled and no code is provided", async () => {
      mockAdminRepo.findByEmail = vi.fn().mockResolvedValue({
        _id: adminId,
        name: "Super Admin",
        email: "admin@jobsetu.in",
        password_hash: mockPasswordHash,
        role: "super_admin",
        two_factor_enabled: true,
        two_factor_secret: "JBSWY3DPEHPK3PXP",
        deleted_at: null,
      });

      const result = await service.login({
        email: "admin@jobsetu.in",
        password: mockPassword,
      });

      expect(result.requires_2fa).toBe(true);
      if (result.requires_2fa) {
        expect(result.email).toBe("admin@jobsetu.in");
        expect(result.message).toContain("Two-factor authentication code is required");
      }
      expect(mockSessionRepo.createSession).not.toHaveBeenCalled();
    });

    it("rejects login when 2FA is enabled and code is invalid", async () => {
      mockAdminRepo.findByEmail = vi.fn().mockResolvedValue({
        _id: adminId,
        name: "Super Admin",
        email: "admin@jobsetu.in",
        password_hash: mockPasswordHash,
        role: "super_admin",
        two_factor_enabled: true,
        two_factor_secret: "JBSWY3DPEHPK3PXP",
        deleted_at: null,
      });

      await expect(
        service.login({
          email: "admin@jobsetu.in",
          password: mockPassword,
          totp_code: "000000",
        }),
      ).rejects.toThrow(InvalidTotpCodeError);
    });

    it("succeeds when 2FA is enabled and valid code is provided", async () => {
      const secret = generateTotpSecret();
      const code = generateTotpCode(secret);

      mockAdminRepo.findByEmail = vi.fn().mockResolvedValue({
        _id: adminId,
        name: "Super Admin",
        email: "admin@jobsetu.in",
        password_hash: mockPasswordHash,
        role: "super_admin",
        two_factor_enabled: true,
        two_factor_secret: secret,
        deleted_at: null,
      });

      const result = await service.login({
        email: "admin@jobsetu.in",
        password: mockPassword,
        totp_code: code,
      });

      expect(result.requires_2fa).toBe(false);
      expect(mockSessionRepo.createSession).toHaveBeenCalled();
    });
  });

  describe("logout & logoutAll", () => {
    it("revokes session and records activity log on single logout", async () => {
      const revoked = await service.logout("tokenhash123", adminId);
      expect(revoked).toBe(true);
      expect(mockSessionRepo.revokeByTokenHash).toHaveBeenCalledWith("tokenhash123");
      expect(mockActivityRepo.logActivity).toHaveBeenCalledWith(
        expect.objectContaining({
          admin_id: adminId,
          action: "logout",
        }),
      );
    });

    it("revokes all sessions and records activity log on logout-all", async () => {
      const count = await service.logoutAll(adminId);
      expect(count).toBe(2);
      expect(mockSessionRepo.revokeAllForAdmin).toHaveBeenCalledWith(adminId);
      expect(mockActivityRepo.logActivity).toHaveBeenCalledWith(
        expect.objectContaining({
          admin_id: adminId,
          action: "logout",
        }),
      );
    });
  });

  describe("changePassword", () => {
    it("verifies current password and updates to new password", async () => {
      mockAdminRepo.findById = vi.fn().mockResolvedValue({
        _id: adminId,
        password_hash: mockPasswordHash,
        deleted_at: null,
      });

      const success = await service.changePassword(adminId, {
        current_password: mockPassword,
        new_password: "BrandNewSecurePassword456!",
      });

      expect(success).toBe(true);
      expect(mockAdminRepo.updatePassword).toHaveBeenCalled();
      expect(mockActivityRepo.logActivity).toHaveBeenCalledWith(
        expect.objectContaining({
          admin_id: adminId,
          action: "update",
        }),
      );
    });

    it("revokes other sessions but keeps the current one", async () => {
      mockAdminRepo.findById = vi.fn().mockResolvedValue({
        _id: adminId,
        password_hash: mockPasswordHash,
        deleted_at: null,
      });
      const sessionId = new mongoose.Types.ObjectId();

      await service.changePassword(
        adminId,
        { current_password: mockPassword, new_password: "BrandNewSecurePassword456!" },
        {},
        sessionId,
      );

      expect(mockSessionRepo.revokeOthersForAdmin).toHaveBeenCalledWith(adminId, sessionId);
      expect(mockSessionRepo.revokeAllForAdmin).not.toHaveBeenCalled();
    });

    it("throws error when current password is wrong", async () => {
      mockAdminRepo.findById = vi.fn().mockResolvedValue({
        _id: adminId,
        password_hash: mockPasswordHash,
        deleted_at: null,
      });

      await expect(
        service.changePassword(adminId, {
          current_password: "WrongCurrentPassword!",
          new_password: "BrandNewSecurePassword456!",
        }),
      ).rejects.toThrow(InvalidCurrentPasswordError);

      expect(mockAdminRepo.updatePassword).not.toHaveBeenCalled();
    });
  });

  describe("TOTP 2FA setup, verify, and disable", () => {
    it("generates secret and setup URL", async () => {
      mockAdminRepo.findById = vi.fn().mockResolvedValue({
        _id: adminId,
        email: "admin@jobsetu.in",
        deleted_at: null,
      });

      const setup = await service.setupTotp(adminId);
      expect(setup.secret).toMatch(/^[A-Z2-7]{32}$/);
      expect(setup.otpauth_url).toContain("otpauth://totp/");
      expect(mockAdminRepo.updateTwoFactor).toHaveBeenCalledWith(
        adminId,
        false,
        setup.secret,
      );
    });

    it("refuses a new setup while 2FA is enabled", async () => {
      mockAdminRepo.findById = vi.fn().mockResolvedValue({
        _id: adminId,
        email: "admin@jobsetu.in",
        two_factor_enabled: true,
        deleted_at: null,
      });

      await expect(service.setupTotp(adminId)).rejects.toMatchObject({
        statusCode: 409,
      });
      expect(mockAdminRepo.updateTwoFactor).not.toHaveBeenCalled();
    });

    it("verifies and activates 2FA with valid code", async () => {
      const secret = generateTotpSecret();
      const code = generateTotpCode(secret);

      mockAdminRepo.findById = vi.fn().mockResolvedValue({
        _id: adminId,
        two_factor_secret: secret,
        deleted_at: null,
      });

      const verified = await service.verifyAndEnableTotp(adminId, code);
      expect(verified).toBe(true);
      expect(mockAdminRepo.updateTwoFactor).toHaveBeenCalledWith(adminId, true);
      expect(mockActivityRepo.logActivity).toHaveBeenCalledWith(
        expect.objectContaining({
          admin_id: adminId,
          action: "update",
        }),
      );
    });

    it("disables 2FA when valid password confirmation is provided", async () => {
      mockAdminRepo.findById = vi.fn().mockResolvedValue({
        _id: adminId,
        password_hash: mockPasswordHash,
        deleted_at: null,
      });

      const disabled = await service.disableTotp(adminId, mockPassword);
      expect(disabled).toBe(true);
      expect(mockAdminRepo.updateTwoFactor).toHaveBeenCalledWith(
        adminId,
        false,
        null,
      );
    });
  });
});
