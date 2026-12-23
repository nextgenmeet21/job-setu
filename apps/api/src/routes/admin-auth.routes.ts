import { Router } from "express";
import type { RequestHandler, Router as ExpressRouter } from "express";
import {
  adminAuthController,
  AdminAuthController,
} from "../controllers/admin-auth.controller.js";
import {
  authenticateAdmin,
  requireAdminRole,
} from "../middleware/admin-auth.middleware.js";
import {
  adminChangePasswordLimiter,
  adminLoginLimiter,
} from "../middleware/rate-limit.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import {
  adminChangePasswordSchema,
  adminLoginSchema,
  adminTotpDisableSchema,
  adminTotpVerifySchema,
  adminUpdateProfileSchema,
  activityLogQuerySchema,
} from "../validators/admin-auth.validator.js";

export interface AdminAuthRouterDependencies {
  controller?: AdminAuthController;
  authMiddleware?: RequestHandler;
  loginLimiter?: RequestHandler;
  changePasswordLimiter?: RequestHandler;
  roleMiddleware?: RequestHandler;
}

/**
 * Creates the Super Admin authentication router.
 * Supports dependency injection for offline testing.
 */
export function createAdminAuthRouter(
  dependencies: AdminAuthRouterDependencies = {},
): ExpressRouter {
  const router: ExpressRouter = Router();

  const controller = dependencies.controller ?? adminAuthController;
  const authMiddleware = dependencies.authMiddleware ?? authenticateAdmin;
  const roleMiddleware =
    dependencies.roleMiddleware ??
    requireAdminRole("super_admin", "editor", "moderator");
  const loginLimiter = dependencies.loginLimiter ?? adminLoginLimiter;
  const changePasswordLimiter =
    dependencies.changePasswordLimiter ?? adminChangePasswordLimiter;

  const protectedMiddlewares: RequestHandler[] = [
    authMiddleware,
    roleMiddleware,
  ];

  // 1. Super Admin Login (throttled: 5 attempts per 15 mins)
  router.post(
    "/admin/auth/login",
    loginLimiter,
    validate({ body: adminLoginSchema }),
    controller.login,
  );

  // 2. Super Admin Logout (current session)
  router.post(
    "/admin/auth/logout",
    ...protectedMiddlewares,
    controller.logout,
  );

  // 3. Super Admin Logout All (all sessions)
  router.post(
    "/admin/auth/logout-all",
    ...protectedMiddlewares,
    controller.logoutAll,
  );

  // 4. Super Admin Profile (GET /admin/profile and GET /admin/me)
  router.get(
    "/admin/profile",
    ...protectedMiddlewares,
    controller.getProfile,
  );

  router.get(
    "/admin/me",
    ...protectedMiddlewares,
    controller.getProfile,
  );

  // 5. Super Admin Update Profile
  router.put(
    "/admin/profile",
    ...protectedMiddlewares,
    validate({ body: adminUpdateProfileSchema }),
    controller.updateProfile,
  );

  // 6. Super Admin Change Password
  router.post(
    "/admin/change-password",
    ...protectedMiddlewares,
    changePasswordLimiter,
    validate({ body: adminChangePasswordSchema }),
    controller.changePassword,
  );

  // 7. Super Admin 2FA Setup (generates Base32 secret and otpauth URI)
  router.post(
    "/admin/2fa/setup",
    ...protectedMiddlewares,
    controller.setupTotp,
  );

  // 8. Super Admin 2FA Verify & Activate
  router.post(
    "/admin/2fa/verify",
    ...protectedMiddlewares,
    validate({ body: adminTotpVerifySchema }),
    controller.verifyTotp,
  );

  // 9. Super Admin 2FA Disable (requires password confirmation)
  router.post(
    "/admin/2fa/disable",
    ...protectedMiddlewares,
    validate({ body: adminTotpDisableSchema }),
    controller.disableTotp,
  );

  // 10. Super Admin Activity Logs (PRD Section 8.9)
  router.get(
    "/admin/activity-logs",
    ...protectedMiddlewares,
    validate({ query: activityLogQuerySchema }),
    controller.getActivityLogs,
  );

  return router;
}

export const adminAuthRouter: ExpressRouter = createAdminAuthRouter();
