import { Router } from "express";
import type { RequestHandler, Router as ExpressRouter } from "express";
import { authController, AuthController } from "../controllers/auth.controller.js";
import { authenticateCandidate } from "../middleware/auth.middleware.js";
import {
  otpRequestHourLimiter,
  otpRequestMinuteLimiter,
  otpVerifyLimiter,
} from "../middleware/rate-limit.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import {
  appleAuthSchema,
  deleteAccountSchema,
  googleAuthSchema,
  requestOtpSchema,
  verifyOtpSchema,
} from "../validators/auth.validator.js";

export interface AuthRouterDependencies {
  controller?: AuthController;
  authMiddleware?: RequestHandler;
  minuteLimiter?: RequestHandler;
  hourLimiter?: RequestHandler;
  verifyLimiter?: RequestHandler;
  userLimiter?: RequestHandler;
}

/**
 * Creates the candidate authentication router with configured middlewares and controller.
 * Supports dependency injection for offline unit and integration testing.
 *
 * Middleware Order for POST /auth/email/send-otp:
 * 1. minuteLimiter (3 req/min per email+IP)
 * 2. hourLimiter (10 req/hr per email+IP)
 * 3. validate({ body: requestOtpSchema })
 * 4. controller.requestOtp (Authoritative hourly quota of 5 successful sends/hr is enforced in AuthService)
 *
 * Middleware Order for POST /auth/email/verify-otp:
 * 1. verifyLimiter (10 req/min per email+IP)
 * 2. validate({ body: verifyOtpSchema })
 * 3. controller.verifyOtp
 *
 * Middleware Order for GET /me:
 * 1. authMiddleware (Bearer session authentication)
 * 2. controller.getMe
 *
 * Middleware Order for POST /auth/logout:
 * 1. authMiddleware (Bearer session authentication)
 * 2. controller.logout
 *
 * Middleware Order for POST /auth/logout-all:
 * 1. authMiddleware (Bearer session authentication)
 * 2. controller.logoutAll
 *
 * Requests rejected by rate limiters never reach validation or AuthService.
 */
export function createAuthRouter(
  dependencies: AuthRouterDependencies = {},
): ExpressRouter {
  const router: ExpressRouter = Router();

  const controller = dependencies.controller ?? authController;
  const authMiddleware = dependencies.authMiddleware ?? authenticateCandidate;
  const minuteLimiter = dependencies.minuteLimiter ?? otpRequestMinuteLimiter;
  const hourLimiter = dependencies.hourLimiter ?? otpRequestHourLimiter;
  const verifyLimiter = dependencies.verifyLimiter ?? otpVerifyLimiter;
  const userLimiter = dependencies.userLimiter;
  const protectedMiddlewares: RequestHandler[] = [
    authMiddleware,
    ...(userLimiter ? [userLimiter] : []),
  ];

  router.post(
    "/auth/email/send-otp",
    minuteLimiter,
    hourLimiter,
    validate({ body: requestOtpSchema }),
    controller.requestOtp,
  );

  router.post(
    "/auth/email/request-otp",
    minuteLimiter,
    hourLimiter,
    validate({ body: requestOtpSchema }),
    controller.requestOtp,
  );

  router.post(
    "/auth/email/verify-otp",
    verifyLimiter,
    validate({ body: verifyOtpSchema }),
    controller.verifyOtp,
  );

  router.post(
    "/auth/google",
    validate({ body: googleAuthSchema }),
    controller.googleAuth,
  );

  router.post(
    "/auth/apple",
    validate({ body: appleAuthSchema }),
    controller.appleAuth,
  );

  router.get(
    "/me",
    ...protectedMiddlewares,
    controller.getMe,
  );

  router.delete(
    "/me",
    ...protectedMiddlewares,
    validate({ body: deleteAccountSchema }),
    controller.deleteMe,
  );

  router.post(
    "/auth/logout",
    ...protectedMiddlewares,
    controller.logout,
  );

  router.post(
    "/auth/logout-all",
    ...protectedMiddlewares,
    controller.logoutAll,
  );

  return router;
}

export const authRouter: ExpressRouter = createAuthRouter();
