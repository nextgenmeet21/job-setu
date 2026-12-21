import { Router } from "express";
import type { RequestHandler, Router as ExpressRouter } from "express";
import {
  adminUsersController,
  type AdminUsersController,
} from "../controllers/admin-users.controller.js";
import {
  authenticateAdmin,
  requireAdminRole,
} from "../middleware/admin-auth.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import {
  adminUserCreateSchema,
  adminUserIdParamSchema,
  adminUserListQuerySchema,
  adminUserResetPasswordSchema,
  adminUserUpdateSchema,
} from "../validators/admin-users.validator.js";

export interface AdminUsersRouterDependencies {
  controller?: AdminUsersController;
  authMiddleware?: RequestHandler;
  roleMiddleware?: RequestHandler;
}

export function createAdminUsersRouter(
  dependencies: AdminUsersRouterDependencies = {},
): ExpressRouter {
  const router: ExpressRouter = Router();

  const controller = dependencies.controller ?? adminUsersController;
  const authMiddleware = dependencies.authMiddleware ?? authenticateAdmin;
  // Admin user management is strictly super_admin only.
  const roleMiddleware = dependencies.roleMiddleware ?? requireAdminRole("super_admin");
  const protectedMiddlewares: RequestHandler[] = [
    (_req, res, next) => {
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
      next();
    },
    authMiddleware,
    roleMiddleware,
  ];

  router.get(
    "/admin/users",
    ...protectedMiddlewares,
    validate({ query: adminUserListQuerySchema }),
    controller.list,
  );
  router.get(
    "/admin/users/:id",
    ...protectedMiddlewares,
    validate({ params: adminUserIdParamSchema }),
    controller.get,
  );
  router.post(
    "/admin/users",
    ...protectedMiddlewares,
    validate({ body: adminUserCreateSchema }),
    controller.create,
  );
  router.patch(
    "/admin/users/:id",
    ...protectedMiddlewares,
    validate({ params: adminUserIdParamSchema, body: adminUserUpdateSchema }),
    controller.update,
  );
  router.post(
    "/admin/users/:id/reset-password",
    ...protectedMiddlewares,
    validate({ params: adminUserIdParamSchema, body: adminUserResetPasswordSchema }),
    controller.resetPassword,
  );
  router.delete(
    "/admin/users/:id",
    ...protectedMiddlewares,
    validate({ params: adminUserIdParamSchema }),
    controller.remove,
  );

  return router;
}

export const adminUsersRouter: ExpressRouter = createAdminUsersRouter();
