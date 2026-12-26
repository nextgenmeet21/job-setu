import type { NextFunction, Request, Response } from "express";
import {
  CURRENT_TERMS_VERSION,
  hasAcceptedCurrentTerms,
} from "../config/terms.js";
import { sendError } from "../utils/api-response.js";

/**
 * Enforces that an authenticated candidate has accepted the current
 * Terms of Service and Privacy Policy version before accessing protected
 * onboarding, profile, saved jobs, or notification settings endpoints.
 */
export function requireTermsConsent(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (!req.user) {
    sendError(res, "Authentication required. Bearer token missing.", [], 401);
    return;
  }

  if (!hasAcceptedCurrentTerms(req.user)) {
    sendError(
      res,
      "Please accept the current Terms of Service and Privacy Policy to continue.",
      [
        {
          field: "terms",
          code: "TERMS_CONSENT_REQUIRED",
          message: `Current terms version (${CURRENT_TERMS_VERSION}) must be accepted.`,
        },
      ],
      403,
    );
    return;
  }

  next();
}
