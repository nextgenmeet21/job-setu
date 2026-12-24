import { type Types } from "mongoose";
import {
  adminRepository,
  adminSessionRepository,
  activityLogRepository,
  type AdminRepository,
  type AdminSessionRepository,
  type ActivityLogRepository,
} from "../../repositories/index.js";
import {
  generateSessionToken,
  hashSessionToken,
} from "../../utils/auth-crypto.js";
import {
  generateTotpSecret,
  generateTotpUri,
  hashPassword,
  verifyPassword,
  verifyTotpCode,
} from "../../utils/admin-crypto.js";
import type {
  AdminChangePasswordInput,
  AdminLoginInput,
  AdminUpdateProfileInput,
} from "../../validators/admin-auth.validator.js";

/**
 * Base error class for administrative authentication domain errors.
 */
export class AdminAuthError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number = 400,
    public readonly code: string = "ADMIN_AUTH_ERROR",
  ) {
    super(message);
    this.name = "AdminAuthError";
  }
}

export class InvalidAdminCredentialsError extends AdminAuthError {
  constructor(message: string = "Invalid email or password.") {
    super(message, 401, "INVALID_CREDENTIALS");
    this.name = "InvalidAdminCredentialsError";
  }
}

export class Admin2FaRequiredError extends AdminAuthError {
  constructor(message: string = "Two-factor authentication code is required.") {
    super(message, 403, "TWO_FACTOR_REQUIRED");
    this.name = "Admin2FaRequiredError";
  }
}

export class InvalidTotpCodeError extends AdminAuthError {
  constructor(message: string = "Invalid two-factor authentication code.") {
    super(message, 401, "INVALID_TOTP_CODE");
    this.name = "InvalidTotpCodeError";
  }
}

export class AdminAccountDeletedError extends AdminAuthError {
  constructor(message: string = "Admin account has been deactivated.") {
    super(message, 403, "ACCOUNT_DEACTIVATED");
    this.name = "AdminAccountDeletedError";
  }
}

export class InvalidCurrentPasswordError extends AdminAuthError {
  constructor(message: string = "Current password does not match.") {
    super(message, 400, "INVALID_CURRENT_PASSWORD");
    this.name = "InvalidCurrentPasswordError";
  }
}

export class AdminNotFoundError extends AdminAuthError {
  constructor(message: string = "Admin account not found.") {
    super(message, 404, "ADMIN_NOT_FOUND");
    this.name = "AdminNotFoundError";
  }
}

export interface AdminLoginSuccessResult {
  requires_2fa: false;
  token: string;
  admin: {
    id: string;
    name: string;
    email: string;
    role: string;
    permitted_modules: string[];
    two_factor_enabled: boolean;
    last_login_at: Date | null;
  };
}

export interface AdminLogin2FaChallengeResult {
  requires_2fa: true;
  email: string;
  message: string;
}

export type AdminLoginResult =
  | AdminLoginSuccessResult
  | AdminLogin2FaChallengeResult;

export interface RequestMetadata {
  ip?: string | null;
  userAgent?: string | null;
}

export const ADMIN_SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

export class AdminAuthService {
  constructor(
    private readonly adminRepo: AdminRepository = adminRepository,
    private readonly sessionRepo: AdminSessionRepository = adminSessionRepository,
    private readonly activityRepo: ActivityLogRepository = activityLogRepository,
    private readonly nowProvider: () => Date = () => new Date(),
  ) {}

  /**
   * Super Admin Login with email + password + optional 2FA.
   * If two_factor_enabled is true and no code is provided, returns challenge result.
   * If two_factor_enabled is true and code is provided, validates TOTP code.
   */
  async login(
    input: AdminLoginInput,
    metadata: RequestMetadata = {},
  ): Promise<AdminLoginResult> {
    const email = input.email.toLowerCase().trim();
    const admin = await this.adminRepo.findByEmail(email, true);

    if (!admin || admin.deleted_at !== null) {
      throw new InvalidAdminCredentialsError();
    }

    if (!admin.password_hash) {
      throw new InvalidAdminCredentialsError();
    }

    const passwordMatches = await verifyPassword(
      input.password,
      admin.password_hash,
    );
    if (!passwordMatches) {
      throw new InvalidAdminCredentialsError();
    }

    // Handle optional 2FA verification per PRD Section 2
    if (admin.two_factor_enabled) {
      if (!input.totp_code || input.totp_code.trim().length === 0) {
        return {
          requires_2fa: true,
          email: admin.email,
          message: "Two-factor authentication code is required.",
        };
      }

      if (!admin.two_factor_secret) {
        throw new AdminAuthError(
          "Two-factor authentication is enabled but no secret is configured.",
          500,
          "TOTP_CONFIGURATION_ERROR",
        );
      }

      const isTotpValid = verifyTotpCode(
        input.totp_code,
        admin.two_factor_secret,
        1,
        this.nowProvider(),
      );

      if (!isTotpValid) {
        throw new InvalidTotpCodeError();
      }
    }

    const now = this.nowProvider();
    const rawToken = generateSessionToken(32);
    const tokenHash = hashSessionToken(rawToken);
    const expiresAt = new Date(now.getTime() + ADMIN_SESSION_TTL_MS);

    await this.sessionRepo.createSession({
      admin_id: admin._id,
      token_hash: tokenHash,
      ip_address: metadata.ip ?? null,
      user_agent: metadata.userAgent ?? null,
      expires_at: expiresAt,
      last_used_at: now,
    });

    await this.adminRepo.updateLastLogin(admin._id, now);

    // Record login in activity log per PRD Section 8.9
    await this.activityRepo.logActivity({
      admin_id: admin._id,
      action: "login",
      subject_type: "Admin",
      subject_id: admin._id,
      description: "Super Admin logged in successfully.",
      ip_address: metadata.ip ?? null,
      user_agent: metadata.userAgent ?? null,
    });

    return {
      requires_2fa: false,
      token: rawToken,
      admin: {
        id: admin._id.toString(),
        name: admin.name,
        email: admin.email,
        role: admin.role,
        permitted_modules: Array.isArray(admin.permitted_modules)
          ? admin.permitted_modules
          : [],
        two_factor_enabled: admin.two_factor_enabled,
        last_login_at: now,
      },
    };
  }

  /**
   * Super Admin single session logout.
   */
  async logout(
    tokenHash: string,
    adminId: string | Types.ObjectId,
    metadata: RequestMetadata = {},
  ): Promise<boolean> {
    const revoked = await this.sessionRepo.revokeByTokenHash(tokenHash);

    if (revoked) {
      await this.activityRepo.logActivity({
        admin_id: adminId,
        action: "logout",
        subject_type: "Admin",
        subject_id: adminId,
        description: "Super Admin logged out of session.",
        ip_address: metadata.ip ?? null,
        user_agent: metadata.userAgent ?? null,
      });
    }

    return revoked;
  }

  /**
   * Super Admin logout from all active sessions.
   */
  async logoutAll(
    adminId: string | Types.ObjectId,
    metadata: RequestMetadata = {},
  ): Promise<number> {
    const result = await this.sessionRepo.revokeAllForAdmin(adminId);

    await this.activityRepo.logActivity({
      admin_id: adminId,
      action: "logout",
      subject_type: "Admin",
      subject_id: adminId,
      description: `Super Admin logged out from all sessions (${result.revokedCount} revoked).`,
      ip_address: metadata.ip ?? null,
      user_agent: metadata.userAgent ?? null,
    });

    return result.revokedCount;
  }

  /**
   * Retrieves admin profile details.
   */
  async getProfile(adminId: string | Types.ObjectId): Promise<{
    id: string;
    name: string;
    email: string;
    role: string;
    permitted_modules: string[];
    two_factor_enabled: boolean;
    last_login_at: Date | null;
    createdAt?: Date;
  }> {
    const admin = await this.adminRepo.findById(adminId);
    if (!admin) {
      throw new AdminNotFoundError();
    }

    return {
      id: admin._id.toString(),
      name: admin.name,
      email: admin.email,
      role: admin.role,
      permitted_modules: Array.isArray(admin.permitted_modules)
        ? admin.permitted_modules
        : [],
      two_factor_enabled: admin.two_factor_enabled,
      last_login_at: admin.last_login_at,
      createdAt: admin.createdAt,
    };
  }

  /**
   * Updates admin profile details (name, email).
   */
  async updateProfile(
    adminId: string | Types.ObjectId,
    input: AdminUpdateProfileInput,
    metadata: RequestMetadata = {},
  ): Promise<{
    id: string;
    name: string;
    email: string;
    role: string;
    permitted_modules: string[];
    two_factor_enabled: boolean;
  }> {
    const existing = await this.adminRepo.findById(adminId);
    if (!existing) {
      throw new AdminNotFoundError();
    }

    const updated = await this.adminRepo.updateProfile(adminId, input);
    if (!updated) {
      throw new AdminNotFoundError();
    }

    await this.activityRepo.logActivity({
      admin_id: adminId,
      action: "update",
      subject_type: "Admin",
      subject_id: adminId,
      description: "Super Admin updated profile information.",
      changes: {
        before: { name: existing.name, email: existing.email },
        after: { name: updated.name, email: updated.email },
      },
      ip_address: metadata.ip ?? null,
      user_agent: metadata.userAgent ?? null,
    });

    return {
      id: updated._id.toString(),
      name: updated.name,
      email: updated.email,
      role: updated.role,
      permitted_modules: Array.isArray(updated.permitted_modules)
        ? updated.permitted_modules
        : [],
      two_factor_enabled: updated.two_factor_enabled,
    };
  }

  /**
   * Changes admin password after verifying the current password.
   */
  async changePassword(
    adminId: string | Types.ObjectId,
    input: AdminChangePasswordInput,
    metadata: RequestMetadata = {},
    currentSessionId?: string | Types.ObjectId,
  ): Promise<boolean> {
    const admin = await this.adminRepo.findById(adminId, true);
    if (!admin || !admin.password_hash) {
      throw new AdminNotFoundError();
    }

    const matches = await verifyPassword(
      input.current_password,
      admin.password_hash,
    );
    if (!matches) {
      throw new InvalidCurrentPasswordError();
    }

    const newHash = await hashPassword(input.new_password);
    await this.adminRepo.updatePassword(adminId, newHash);

    // A password change must end every other signed-in session.
    if (currentSessionId) {
      await this.sessionRepo.revokeOthersForAdmin(adminId, currentSessionId);
    } else {
      await this.sessionRepo.revokeAllForAdmin(adminId);
    }

    await this.activityRepo.logActivity({
      admin_id: adminId,
      action: "update",
      subject_type: "Admin",
      subject_id: adminId,
      description: "Super Admin changed account password.",
      ip_address: metadata.ip ?? null,
      user_agent: metadata.userAgent ?? null,
    });

    return true;
  }

  /**
   * Generates a new TOTP secret and setup URI for an admin.
   * Stores secret on admin document in pending state (two_factor_enabled remains false until verified).
   */
  async setupTotp(adminId: string | Types.ObjectId): Promise<{
    secret: string;
    otpauth_url: string;
  }> {
    const admin = await this.adminRepo.findById(adminId);
    if (!admin) {
      throw new AdminNotFoundError();
    }

    // Replacing the secret would switch 2FA off without the password check in disableTotp
    if (admin.two_factor_enabled) {
      throw new AdminAuthError(
        "Two-factor authentication is already enabled. Disable it first.",
        409,
        "TWO_FACTOR_ALREADY_ENABLED",
      );
    }

    const secret = generateTotpSecret(20);
    const otpauthUrl = generateTotpUri(admin.email, secret, "Job Setu");

    // Persist secret but keep two_factor_enabled false until user verifies code
    await this.adminRepo.updateTwoFactor(adminId, false, secret);

    return {
      secret,
      otpauth_url: otpauthUrl,
    };
  }

  /**
   * Verifies a TOTP code and activates two-factor authentication on the admin account.
   */
  async verifyAndEnableTotp(
    adminId: string | Types.ObjectId,
    totpCode: string,
    metadata: RequestMetadata = {},
  ): Promise<boolean> {
    const admin = await this.adminRepo.findById(adminId, true);
    if (!admin) {
      throw new AdminNotFoundError();
    }

    if (!admin.two_factor_secret) {
      throw new AdminAuthError(
        "No pending two-factor setup found. Call 2FA setup first.",
        400,
        "NO_PENDING_2FA_SETUP",
      );
    }

    const isValid = verifyTotpCode(
      totpCode,
      admin.two_factor_secret,
      1,
      this.nowProvider(),
    );
    if (!isValid) {
      throw new InvalidTotpCodeError();
    }

    await this.adminRepo.updateTwoFactor(adminId, true);

    await this.activityRepo.logActivity({
      admin_id: adminId,
      action: "update",
      subject_type: "Admin",
      subject_id: adminId,
      description: "Super Admin enabled TOTP two-factor authentication.",
      ip_address: metadata.ip ?? null,
      user_agent: metadata.userAgent ?? null,
    });

    return true;
  }

  /**
   * Disables two-factor authentication on an admin account after verifying password.
   */
  async disableTotp(
    adminId: string | Types.ObjectId,
    password: string,
    metadata: RequestMetadata = {},
  ): Promise<boolean> {
    const admin = await this.adminRepo.findById(adminId, true);
    if (!admin || !admin.password_hash) {
      throw new AdminNotFoundError();
    }

    const matches = await verifyPassword(password, admin.password_hash);
    if (!matches) {
      // 400, not 401: the admin app signs the user out on any 401
      throw new InvalidCurrentPasswordError("Password does not match.");
    }

    await this.adminRepo.updateTwoFactor(adminId, false, null);

    await this.activityRepo.logActivity({
      admin_id: adminId,
      action: "update",
      subject_type: "Admin",
      subject_id: adminId,
      description: "Super Admin disabled TOTP two-factor authentication.",
      ip_address: metadata.ip ?? null,
      user_agent: metadata.userAgent ?? null,
    });

    return true;
  }

  /**
   * Queries activity logs for the admin or a specific candidate.
   */
  async getUserActivityLogs(options: {
    user_id?: string | Types.ObjectId;
    limit: number;
    skip: number;
  }) {
    return this.activityRepo.findRecentUserActivity(options);
  }

  async getActivityLogs(
    adminId: string | Types.ObjectId,
    options: { limit?: number; skip?: number } = {},
  ) {
    return this.activityRepo.findRecent({
      admin_id: adminId,
      limit: options.limit,
      skip: options.skip,
    });
  }
}

export const adminAuthService = new AdminAuthService();
