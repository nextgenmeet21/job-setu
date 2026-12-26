import type { NextFunction, Request, Response } from "express";
import {
  CURRENT_TERMS_VERSION,
  hasAcceptedCurrentTerms,
} from "../config/terms.js";
import { authService, AuthService } from "../services/auth/index.js";
import {
  candidateProfileRepository,
  userRepository,
} from "../repositories/index.js";
import type {
  CandidateProfileRepository,
  UserDocument,
  UserRepository,
} from "../repositories/index.js";
import {
  AccountBlockedError,
  AccountSoftDeletedError,
  AppleAuthConfigurationError,
  AppleEmailRequiredError,
  AuthError,
  GoogleAuthConfigurationError,
  InvalidAppleTokenError,
  InvalidGoogleTokenError,
  InvalidOtpError,
  MaxHourlySendsExceededError,
  MaxOtpAttemptsExceededError,
  OtpCooldownActiveError,
  UnverifiedAppleEmailError,
  UnverifiedGoogleEmailError,
} from "../services/auth/auth.types.js";
import { DuplicateSocialAccountError } from "../repositories/errors.js";
import { EmailDeliveryError } from "../services/email/email.types.js";
import { extractClientIp } from "../middleware/rate-limit.middleware.js";
import {
  CANDIDATE_SESSION_COOKIE_NAME,
} from "../middleware/auth.middleware.js";
import { sendError, sendSuccess } from "../utils/api-response.js";
import { logger } from "../utils/logger.js";

/**
 * Controller handling candidate authentication endpoints.
 * Supports dependency injection for offline unit testing.
 */
export class AuthController {
  constructor(
    private readonly auth: AuthService = authService,
    private readonly userRepo: UserRepository = userRepository,
    private readonly profileRepo: CandidateProfileRepository = candidateProfileRepository,
  ) { }

  /**
   * POST /api/v1/auth/email/request-otp
   * Requests a 6-digit numeric OTP for candidate sign-in or registration.
   */
  public requestOtp = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { email } = req.body;
      const clientIp = extractClientIp(req);
      const result = await this.auth.requestOtp(email, clientIp);

      sendSuccess(
        res,
        {
          data: { success: result.success },
          message: result.message,
        },
        200,
      );
    } catch (error) {
      if (error instanceof AccountBlockedError) {
        logger.warn(
          { context: "SECURITY", reason: "Blocked candidate OTP request" },
          "OTP request rejected: candidate account is blocked",
        );
        sendError(res, error.message, [], 403);
        return;
      }

      if (error instanceof OtpCooldownActiveError) {
        logger.warn(
          { context: "AUTH", remaining: error.cooldownSecondsRemaining },
          "OTP request rejected: cooldown active",
        );
        res.setHeader(
          "Retry-After",
          String(error.cooldownSecondsRemaining),
        );
        sendError(
          res,
          error.message,
          [
            {
              field: "email",
              code: "OTP_COOLDOWN_ACTIVE",
              message: `Please wait ${error.cooldownSecondsRemaining} seconds before requesting another code.`,
            },
          ],
          429,
        );
        return;
      }

      if (error instanceof MaxHourlySendsExceededError) {
        logger.warn(
          { context: "AUTH" },
          "OTP request rejected: hourly send quota exceeded",
        );
        sendError(res, error.message, [], 429);
        return;
      }

      if (error instanceof EmailDeliveryError) {
        logger.error(
          { context: "MAIL", err: error.message },
          "OTP request failed: mail delivery error",
        );
        sendError(
          res,
          "Email delivery service is temporarily unavailable. Please try again shortly.",
          [],
          502,
        );
        return;
      }

      if (error instanceof AuthError) {
        logger.warn(
          { context: "AUTH", err: error.message },
          "OTP request rejected: validation error",
        );
        sendError(res, error.message, [], 400);
        return;
      }

      next(error);
    }
  };

  /**
   * POST /api/v1/auth/email/verify-otp
   * Verifies candidate OTP and completes login or registration.
   * Returns a 256-bit bearer session token upon success.
   */
  public verifyOtp = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { email, otp, device_name, platform } = req.body;
      const result = await this.auth.verifyOtp({
        email,
        otp,
        device_name,
        platform,
      });

      res.cookie(CANDIDATE_SESSION_COOKIE_NAME, result.token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });

      sendSuccess(
        res,
        {
          data: {
            user: result.user,
            is_new_user: result.is_new_user,
            onboarding_completed: result.onboarding_completed,
          },
          message: "Authentication successful",
        },
        200,
      );
    } catch (error) {
      if (error instanceof InvalidOtpError) {
        logger.warn(
          { context: "AUTH", attemptsRemaining: error.attemptsRemaining },
          "OTP verification failed: invalid code",
        );
        const errors =
          error.attemptsRemaining !== undefined
            ? [
              {
                field: "otp",
                code: "INVALID_OTP",
                message: `Invalid verification code. Attempts remaining: ${error.attemptsRemaining}.`,
              },
            ]
            : [];
        sendError(res, error.message, errors, 400);
        return;
      }

      if (error instanceof MaxOtpAttemptsExceededError) {
        logger.warn(
          { context: "SECURITY", reason: "Max verification attempts exceeded" },
          "Candidate OTP permanently invalidated",
        );
        sendError(res, error.message, [], 400);
        return;
      }

      if (error instanceof AccountBlockedError) {
        logger.warn(
          { context: "SECURITY", reason: "Blocked candidate login attempt" },
          "Authentication rejected: candidate account is blocked",
        );
        sendError(res, error.message, [], 403);
        return;
      }

      if (error instanceof AuthError) {
        logger.warn(
          { context: "AUTH", err: error.message },
          "OTP verification rejected: validation error",
        );
        sendError(res, error.message, [], 400);
        return;
      }

      next(error);
    }
  };

  /**
   * POST /api/v1/auth/google
   * Authenticates or registers a candidate via Google Identity Services ID token.
   * Derives candidate identity strictly from cryptographically verified claims.
   */
  public googleAuth = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { id_token, device_name, platform } = req.body;
      const result = await this.auth.loginWithGoogle({
        id_token,
        device_name,
        platform,
      });

      res.cookie(CANDIDATE_SESSION_COOKIE_NAME, result.token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });

      sendSuccess(
        res,
        {
          data: {
            user: result.user,
            is_new_user: result.is_new_user,
            onboarding_completed: result.onboarding_completed,
          },
          message: result.is_new_user
            ? "Registration successful"
            : "Authentication successful",
        },
        200,
      );
    } catch (error) {
      if (error instanceof InvalidGoogleTokenError) {
        logger.warn(
          { context: "AUTH", err: error.message },
          "Google authentication rejected: invalid token",
        );
        sendError(res, error.message, [], 401);
        return;
      }

      if (error instanceof UnverifiedGoogleEmailError) {
        logger.warn(
          { context: "AUTH", err: error.message },
          "Google authentication rejected: unverified email",
        );
        sendError(res, error.message, [], 403);
        return;
      }

      if (error instanceof AccountBlockedError) {
        logger.warn(
          { context: "AUTH", reason: "Blocked candidate Google login attempt" },
          "Google authentication rejected: account blocked",
        );
        sendError(res, error.message, [], 403);
        return;
      }

      if (error instanceof AccountSoftDeletedError) {
        logger.warn(
          {
            context: "AUTH",
            reason: "Soft-deleted candidate Google login attempt",
          },
          "Google authentication rejected: account soft-deleted",
        );
        sendError(res, error.message, [], 403);
        return;
      }

      if (error instanceof DuplicateSocialAccountError) {
        logger.warn(
          { context: "AUTH", err: error.message },
          "Google authentication rejected: duplicate social account",
        );
        sendError(res, error.message, [], 409);
        return;
      }

      if (error instanceof GoogleAuthConfigurationError) {
        logger.error(
          { context: "AUTH", err: error.message },
          "Google authentication unavailable: configuration error",
        );
        sendError(
          res,
          "Google authentication is temporarily unavailable.",
          [],
          503,
        );
        return;
      }

      if (error instanceof AuthError) {
        logger.warn(
          { context: "AUTH", err: error.message },
          "Google authentication rejected: auth error",
        );
        sendError(res, error.message, [], 400);
        return;
      }

      next(error);
    }
  };

  /**
   * POST /api/v1/auth/apple
   * Authenticates or registers a candidate via Apple Identity Token.
   * Derives candidate identity strictly from cryptographically verified Apple claims.
   */
  public appleAuth = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const {
        identity_token,
        device_name,
        platform,
        email,
        first_name,
        last_name,
        full_name,
      } = req.body;
      const result = await this.auth.loginWithApple({
        identity_token,
        device_name,
        platform,
        email,
        first_name,
        last_name,
        full_name,
      });

      res.cookie(CANDIDATE_SESSION_COOKIE_NAME, result.token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });

      sendSuccess(
        res,
        {
          data: {
            user: result.user,
            is_new_user: result.is_new_user,
            onboarding_completed: result.onboarding_completed,
          },
          message: result.is_new_user
            ? "Registration successful"
            : "Authentication successful",
        },
        200,
      );
    } catch (error) {
      if (error instanceof InvalidAppleTokenError) {
        logger.warn(
          { context: "AUTH", err: error.message },
          "Apple authentication rejected: invalid token",
        );
        sendError(res, error.message, [], 401);
        return;
      }

      if (error instanceof UnverifiedAppleEmailError) {
        logger.warn(
          { context: "AUTH", err: error.message },
          "Apple authentication rejected: unverified email",
        );
        sendError(res, error.message, [], 403);
        return;
      }

      if (error instanceof AppleEmailRequiredError) {
        logger.warn(
          { context: "AUTH", err: error.message },
          "Apple authentication rejected: email required",
        );
        sendError(res, error.message, [], 400);
        return;
      }

      if (error instanceof AccountBlockedError) {
        logger.warn(
          { context: "AUTH", reason: "Blocked candidate Apple login attempt" },
          "Apple authentication rejected: account blocked",
        );
        sendError(res, error.message, [], 403);
        return;
      }

      if (error instanceof AccountSoftDeletedError) {
        logger.warn(
          {
            context: "AUTH",
            reason: "Soft-deleted candidate Apple login attempt",
          },
          "Apple authentication rejected: account soft-deleted",
        );
        sendError(res, error.message, [], 403);
        return;
      }

      if (error instanceof DuplicateSocialAccountError) {
        logger.warn(
          { context: "AUTH", err: error.message },
          "Apple authentication rejected: duplicate social account",
        );
        sendError(res, error.message, [], 409);
        return;
      }

      if (error instanceof AppleAuthConfigurationError) {
        logger.error(
          { context: "AUTH", err: error.message },
          "Apple authentication unavailable: configuration error",
        );
        sendError(
          res,
          "Apple authentication is temporarily unavailable.",
          [],
          503,
        );
        return;
      }

      if (error instanceof AuthError) {
        logger.warn(
          { context: "AUTH", err: error.message },
          "Apple authentication rejected: auth error",
        );
        sendError(res, error.message, [], 400);
        return;
      }

      next(error);
    }
  };

  /**
   * GET /api/v1/me
   * Retrieves the authenticated candidate's profile and account identity.
   * Requires authenticateCandidate middleware to be mounted prior to this handler.
   */
  public getMe = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      // 1. Read the authenticated candidate from the middleware-populated request
      const authUser = req.user as UserDocument | undefined;
      if (!authUser || !authUser._id) {
        logger.warn(
          { context: "AUTH" },
          "Candidate identity request rejected: unauthenticated",
        );
        sendError(
          res,
          "Authentication required. Bearer token missing.",
          [],
          401,
        );
        return;
      }

      // 2. Fetch the candidate's current record using repository architecture
      const user = await this.userRepo.findById(authUser._id);
      if (!user) {
        sendError(res, "Candidate record not found.", [], 404);
        return;
      }

      // 3. Fetch optional candidate profile information
      const profile = await this.profileRepo.findByUserId(user._id);

      // 4. Return sanitized candidate payload strictly excluding sensitive internal fields
      res.setHeader(
        "Cache-Control",
        "no-store, no-cache, must-revalidate, private",
      );
      sendSuccess(
        res,
        {
          data: {
            user: {
              id: user._id.toString(),
              email: user.email,
              name: user.name ?? null,
              avatar: user.avatar ?? null,
              email_verified_at: user.email_verified_at ?? null,
              onboarding_step: user.onboarding_step ?? 0,
              onboarding_completed_at: user.onboarding_completed_at ?? null,
              status: user.status,
              terms_accepted_at: user.termsAcceptedAt ?? null,
              terms_version: user.termsVersion ?? null,
              terms_accepted: hasAcceptedCurrentTerms(user),
              created_at: user.createdAt,
              updated_at: user.updatedAt,
            },
            profile: profile
              ? {
                id: profile._id.toString(),
                gender: profile.gender ?? null,
                mobile: profile.mobile ?? null,
                completion_percent: profile.completion_percent ?? 0,
              }
              : null,
          },
          message: "Candidate profile retrieved successfully",
        },
        200,
      );
    } catch (error) {
      next(error);
    }
  };

  /**
   * POST /api/v1/me/consent
   * Records candidate acceptance of the current Terms of Service and Privacy Policy version.
   */
  public acceptTermsConsent = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const authUser = req.user as UserDocument | undefined;
      if (!authUser || !authUser._id) {
        sendError(
          res,
          "Authentication required. Bearer token missing.",
          [],
          401,
        );
        return;
      }

      const body = (req.body ?? {}) as { version?: unknown };
      const requestedVersion =
        typeof body.version === "string" && body.version.trim()
          ? body.version.trim()
          : CURRENT_TERMS_VERSION;

      if (requestedVersion !== CURRENT_TERMS_VERSION) {
        sendError(
          res,
          `Outdated terms version. Current version is ${CURRENT_TERMS_VERSION}.`,
          [
            {
              field: "version",
              code: "TERMS_VERSION_MISMATCH",
              message: `Expected version ${CURRENT_TERMS_VERSION}.`,
            },
          ],
          400,
        );
        return;
      }

      const updated = await this.userRepo.acceptTermsConsent(
        authUser._id,
        CURRENT_TERMS_VERSION,
      );
      if (!updated) {
        sendError(res, "Candidate record not found.", [], 404);
        return;
      }

      sendSuccess(
        res,
        {
          data: {
            terms_accepted_at: updated.termsAcceptedAt ?? null,
            terms_version: updated.termsVersion ?? null,
            terms_accepted: hasAcceptedCurrentTerms(updated),
          },
          message: "Terms and Privacy consent recorded.",
        },
        200,
      );
    } catch (error) {
      next(error);
    }
  };

  /**
   * DELETE /api/v1/me
   * Initiates candidate account soft-deletion with a 30-day restoration window.
   * Requires authenticateCandidate middleware to be mounted prior to this handler.
   */
  public deleteMe = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const authUser = req.user as UserDocument | undefined;
      const session = req.session;
      if (!authUser || !authUser._id) {
        logger.warn(
          { context: "AUTH" },
          "Candidate account deletion request rejected: unauthenticated",
        );
        sendError(
          res,
          "Authentication required. Bearer token missing.",
          [],
          401,
        );
        return;
      }

      const result = await this.auth.deleteAccount(authUser._id, session?._id);

      res.clearCookie(CANDIDATE_SESSION_COOKIE_NAME, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
      });

      sendSuccess(
        res,
        {
          data: {
            deleted: result.deleted,
            deletion_scheduled_at: result.deletion_scheduled_at,
          },
          message: result.message,
        },
        200,
      );
    } catch (error) {
      if (error instanceof AccountBlockedError) {
        sendError(res, error.message, [], 403);
        return;
      }
      next(error);
    }
  };

  /**
   * POST /api/v1/auth/logout
   * Logs out the candidate from the current device session by revoking the bearer token.
   * Requires authenticateCandidate middleware to be mounted prior to this handler.
   */
  public logout = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const session = req.session;
      if (!session || !session._id) {
        logger.warn(
          { context: "AUTH" },
          "Candidate logout request rejected: unauthenticated",
        );
        sendError(
          res,
          "Authentication required. Bearer token missing.",
          [],
          401,
        );
        return;
      }

      const result = await this.auth.logout(session._id);
      res.clearCookie(CANDIDATE_SESSION_COOKIE_NAME, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
      });

      sendSuccess(
        res,
        {
          data: { success: result.success },
          message: result.message,
        },
        200,
      );
    } catch (error) {
      next(error);
    }
  };

  /**
   * POST /api/v1/auth/logout-all
   * Logs out the candidate from all devices by revoking all active sessions.
   * Requires authenticateCandidate middleware to be mounted prior to this handler.
   */
  public logoutAll = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const authUser = req.user;
      if (!authUser || !authUser._id) {
        logger.warn(
          { context: "AUTH" },
          "Candidate logout-all request rejected: unauthenticated",
        );
        sendError(
          res,
          "Authentication required. Bearer token missing.",
          [],
          401,
        );
        return;
      }

      const result = await this.auth.logoutAll(authUser._id);
      res.clearCookie(CANDIDATE_SESSION_COOKIE_NAME, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
      });

      sendSuccess(
        res,
        {
          data: {
            success: result.success,
            revoked_count: result.revoked_count,
          },
          message: result.message,
        },
        200,
      );
    } catch (error) {
      next(error);
    }
  };
}

export const authController = new AuthController();
