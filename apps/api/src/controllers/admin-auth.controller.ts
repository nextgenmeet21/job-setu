import type { Request, Response } from "express";
import {
  adminAuthService,
  AdminAuthService,
  AdminAuthError,
  InvalidCurrentPasswordError,
  AdminNotFoundError,
} from "../services/auth/admin-auth.service.js";
import { sendError, sendSuccess } from "../utils/api-response.js";
import { extractClientIp } from "../middleware/rate-limit.middleware.js";
import { hashSessionToken } from "../utils/auth-crypto.js";
import type { AuthenticatedAdminRequest } from "../types/express.js";
import { DuplicateEmailError } from "../repositories/errors.js";

export class AdminAuthController {
  constructor(
    private readonly service: AdminAuthService = adminAuthService,
  ) {}

  private extractMetadata(req: Request) {
    return {
      ip: extractClientIp(req),
      userAgent: req.headers["user-agent"] ?? null,
    };
  }

  /**
   * POST /api/v1/admin/auth/login
   * Handles email + password + optional 2FA login.
   */
  login = async (req: Request, res: Response): Promise<void> => {
    try {
      const metadata = this.extractMetadata(req);
      const result = await this.service.login(req.body, metadata);

      if (result.requires_2fa) {
        sendSuccess(
          res,
          {
            data: {
              requires_2fa: true,
              email: result.email,
            },
            message: result.message,
          },
          200,
        );
        return;
      }

      sendSuccess(
        res,
        {
          data: {
            token: result.token,
            admin: result.admin,
          },
          message: "Admin login successful.",
        },
        200,
      );
    } catch (error) {
      if (error instanceof AdminAuthError) {
        sendError(
          res,
          error.message,
          [{ code: error.code, message: error.message }],
          error.statusCode,
        );
        return;
      }

      sendError(res, "An unexpected error occurred during admin login.", [], 500);
    }
  };

  /**
   * POST /api/v1/admin/auth/logout
   * Revokes current session.
   */
  logout = async (req: Request, res: Response): Promise<void> => {
    try {
      const authReq = req as AuthenticatedAdminRequest;
      const authHeader = req.headers.authorization ?? "";
      const rawToken = authHeader.replace(/^Bearer\s+/i, "").trim();
      const tokenHash = hashSessionToken(rawToken);
      const metadata = this.extractMetadata(req);

      await this.service.logout(tokenHash, authReq.admin._id, metadata);

      sendSuccess(
        res,
        {
          data: { success: true },
          message: "Logged out successfully.",
        },
        200,
      );
    } catch {
      sendError(res, "Failed to log out.", [], 500);
    }
  };

  /**
   * POST /api/v1/admin/auth/logout-all
   * Revokes all active sessions for current admin.
   */
  logoutAll = async (req: Request, res: Response): Promise<void> => {
    try {
      const authReq = req as AuthenticatedAdminRequest;
      const metadata = this.extractMetadata(req);

      const revokedCount = await this.service.logoutAll(
        authReq.admin._id,
        metadata,
      );

      sendSuccess(
        res,
        {
          data: { revoked_count: revokedCount },
          message: "All admin sessions have been revoked.",
        },
        200,
      );
    } catch {
      sendError(res, "Failed to revoke admin sessions.", [], 500);
    }
  };

  /**
   * GET /api/v1/admin/profile or GET /api/v1/admin/me
   */
  getProfile = async (req: Request, res: Response): Promise<void> => {
    try {
      const authReq = req as AuthenticatedAdminRequest;
      const profile = await this.service.getProfile(authReq.admin._id);

      sendSuccess(
        res,
        {
          data: profile,
          message: "Admin profile retrieved successfully.",
        },
        200,
      );
    } catch (error) {
      if (error instanceof AdminNotFoundError) {
        sendError(res, error.message, [], 404);
        return;
      }
      sendError(res, "Failed to retrieve admin profile.", [], 500);
    }
  };

  /**
   * PUT /api/v1/admin/profile
   */
  updateProfile = async (req: Request, res: Response): Promise<void> => {
    try {
      const authReq = req as AuthenticatedAdminRequest;
      const metadata = this.extractMetadata(req);

      const profile = await this.service.updateProfile(
        authReq.admin._id,
        req.body,
        metadata,
      );

      sendSuccess(
        res,
        {
          data: profile,
          message: "Admin profile updated successfully.",
        },
        200,
      );
    } catch (error) {
      if (error instanceof DuplicateEmailError) {
        sendError(
          res,
          "An admin with this email address already exists.",
          [{ field: "email", message: "Email is already registered." }],
          409,
        );
        return;
      }
      if (error instanceof AdminNotFoundError) {
        sendError(res, error.message, [], 404);
        return;
      }
      sendError(res, "Failed to update admin profile.", [], 500);
    }
  };

  /**
   * POST /api/v1/admin/change-password
   */
  changePassword = async (req: Request, res: Response): Promise<void> => {
    try {
      const authReq = req as AuthenticatedAdminRequest;
      const metadata = this.extractMetadata(req);

      await this.service.changePassword(
        authReq.admin._id,
        req.body,
        metadata,
        authReq.adminSession?._id,
      );

      sendSuccess(
        res,
        {
          data: { success: true },
          message: "Password changed successfully.",
        },
        200,
      );
    } catch (error) {
      if (error instanceof InvalidCurrentPasswordError) {
        sendError(
          res,
          error.message,
          [{ field: "current_password", message: error.message }],
          400,
        );
        return;
      }
      sendError(res, "Failed to change password.", [], 500);
    }
  };

  /**
   * POST /api/v1/admin/2fa/setup
   */
  setupTotp = async (req: Request, res: Response): Promise<void> => {
    try {
      const authReq = req as AuthenticatedAdminRequest;
      const result = await this.service.setupTotp(authReq.admin._id);

      sendSuccess(
        res,
        {
          data: result,
          message: "Two-factor authentication secret generated successfully.",
        },
        200,
      );
    } catch (error) {
      if (error instanceof AdminAuthError) {
        sendError(
          res,
          error.message,
          [{ code: error.code, message: error.message }],
          error.statusCode,
        );
        return;
      }
      sendError(res, "Failed to generate two-factor setup.", [], 500);
    }
  };

  /**
   * POST /api/v1/admin/2fa/verify
   */
  verifyTotp = async (req: Request, res: Response): Promise<void> => {
    try {
      const authReq = req as AuthenticatedAdminRequest;
      const metadata = this.extractMetadata(req);

      await this.service.verifyAndEnableTotp(
        authReq.admin._id,
        req.body.totp_code,
        metadata,
      );

      sendSuccess(
        res,
        {
          data: { two_factor_enabled: true },
          message: "Two-factor authentication has been enabled successfully.",
        },
        200,
      );
    } catch (error) {
      if (error instanceof AdminAuthError) {
        sendError(
          res,
          error.message,
          [{ code: error.code, message: error.message }],
          error.statusCode,
        );
        return;
      }
      sendError(res, "Failed to verify two-factor authentication.", [], 500);
    }
  };

  /**
   * POST /api/v1/admin/2fa/disable
   */
  disableTotp = async (req: Request, res: Response): Promise<void> => {
    try {
      const authReq = req as AuthenticatedAdminRequest;
      const metadata = this.extractMetadata(req);

      await this.service.disableTotp(
        authReq.admin._id,
        req.body.password,
        metadata,
      );

      sendSuccess(
        res,
        {
          data: { two_factor_enabled: false },
          message: "Two-factor authentication has been disabled.",
        },
        200,
      );
    } catch (error) {
      if (error instanceof AdminAuthError) {
        sendError(
          res,
          error.message,
          [{ code: error.code, message: error.message }],
          error.statusCode,
        );
        return;
      }
      sendError(res, "Failed to disable two-factor authentication.", [], 500);
    }
  };

  /**
   * GET /api/v1/admin/activity-logs
   */
  getActivityLogs = async (req: Request, res: Response): Promise<void> => {
    try {
      const authReq = req as AuthenticatedAdminRequest;
      const limit = req.query.limit
        ? Number.parseInt(req.query.limit as string, 10)
        : 20;
      const page = req.query.page
        ? Number.parseInt(req.query.page as string, 10)
        : 1;
      const skip = (page - 1) * limit;

      const userId =
        typeof req.query.user_id === "string" && req.query.user_id.trim()
          ? req.query.user_id.trim()
          : undefined;

      const result =
        req.query.type === "user" || userId
          ? await this.service.getUserActivityLogs({
              user_id: userId,
              limit,
              skip,
            })
          : await this.service.getActivityLogs(authReq.admin._id, {
              limit,
              skip,
            });

      sendSuccess(
        res,
        {
          data: result.logs,
          meta: {
            current_page: page,
            per_page: limit,
            total: result.total,
            last_page: Math.ceil(result.total / limit) || 1,
          },
          message: "Activity logs retrieved successfully.",
        },
        200,
      );
    } catch {
      sendError(res, "Failed to retrieve activity logs.", [], 500);
    }
  };
}

export const adminAuthController = new AdminAuthController();
