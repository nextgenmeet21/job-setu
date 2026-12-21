import type { NextFunction, Request, Response } from "express";
import { extractClientIp } from "../middleware/rate-limit.middleware.js";
import { AdminPanelError, type AuditContext } from "../services/admin/admin-panel.service.js";
import {
  adminUsersService,
  type AdminUsersService,
} from "../services/admin/admin-users.service.js";
import type { AuthenticatedAdminRequest } from "../types/express.js";
import type {
  AdminUserCreateInput,
  AdminUserListQuery,
  AdminUserUpdateInput,
} from "../validators/admin-users.validator.js";
import {
  sendCreated,
  sendError,
  sendPaginatedSuccess,
  sendSuccess,
} from "../utils/api-response.js";

function getAuditContext(req: Request): AuditContext {
  const authReq = req as unknown as AuthenticatedAdminRequest;
  return {
    adminId: authReq.admin._id,
    ip: extractClientIp(req),
    userAgent:
      typeof req.headers["user-agent"] === "string" ? req.headers["user-agent"] : null,
  };
}

function handleError(error: unknown, res: Response, next: NextFunction): void {
  if (error instanceof AdminPanelError) {
    sendError(
      res,
      error.message,
      error.field
        ? [{ field: error.field, code: "ADMIN_USER_ERROR", message: error.message }]
        : [],
      error.statusCode,
    );
    return;
  }
  next(error);
}

export class AdminUsersController {
  constructor(private readonly service: AdminUsersService = adminUsersService) {}

  public list = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await this.service.list(req.query as unknown as AdminUserListQuery);
      sendPaginatedSuccess(res, result.items, result.meta, "Admin users fetched.");
    } catch (error) {
      handleError(error, res, next);
    }
  };

  public get = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.service.get(String(req.params.id));
      sendSuccess(res, { data, message: "Admin user fetched." });
    } catch (error) {
      handleError(error, res, next);
    }
  };

  public create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.service.create(
        req.body as AdminUserCreateInput,
        getAuditContext(req),
      );
      sendCreated(res, { data, message: "Admin user created successfully." });
    } catch (error) {
      handleError(error, res, next);
    }
  };

  public update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.service.update(
        String(req.params.id),
        req.body as AdminUserUpdateInput,
        getAuditContext(req),
      );
      sendSuccess(res, { data, message: "Admin user updated successfully." });
    } catch (error) {
      handleError(error, res, next);
    }
  };

  public remove = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.service.remove(String(req.params.id), getAuditContext(req));
      sendSuccess(res, { data, message: "Admin user removed successfully." });
    } catch (error) {
      handleError(error, res, next);
    }
  };

  public resetPassword = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const body = req.body as { new_password: string };
      const data = await this.service.resetPassword(
        String(req.params.id),
        body.new_password,
        getAuditContext(req),
      );
      sendSuccess(res, { data, message: "Admin password reset successfully." });
    } catch (error) {
      handleError(error, res, next);
    }
  };
}

export const adminUsersController = new AdminUsersController();
