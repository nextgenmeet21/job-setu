import { OAuth2Client, type TokenPayload } from "google-auth-library";
import {
  GoogleAuthConfigurationError,
  InvalidGoogleTokenError,
  UnverifiedGoogleEmailError,
} from "./auth.types.js";
import { getGoogleClientConfig, type GoogleClientConfig } from "../../config/env.js";
import { logger } from "../../utils/logger.js";

export interface GoogleVerifiedClaims {
  sub: string;
  email: string;
  name: string | null;
  picture: string | null;
}

export interface GoogleVerifierDependencies {
  client?: OAuth2Client;
  getConfig?: () => GoogleClientConfig;
  now?: () => number;
}

const CLOCK_SKEW_TOLERANCE_SEC = 300; // 5 minutes clock skew tolerance
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Service responsible for cryptographic verification of Google Identity Services ID tokens.
 *
 * Current Scope: Strictly Web Browser only.
 * Android and iOS Google authentication are deferred.
 *
 * Security Requirements (PRD & Web Hardening):
 * 1. Cryptographically verifies signatures using official google-auth-library OAuth2Client.
 * 2. Enforces trusted Google issuer validation (accounts.google.com or https://accounts.google.com).
 * 3. Enforces token expiration (exp).
 * 4. Enforces issued-at (iat) validation and rejects future timestamps beyond 5-minute clock skew.
 * 5. Enforces audience (aud) validation strictly against configured GOOGLE_CLIENT_ID_WEB.
 *    Does NOT accept Android or iOS client IDs as audiences.
 * 6. Validates authorized party (azp) if present: must strictly match GOOGLE_CLIENT_ID_WEB.
 *    Rejects tokens with unexpected azp.
 * 7. Enforces non-empty Google subject (sub).
 * 8. Enforces non-empty, valid email format and email verification (email_verified === true).
 * 9. Extracts verified claims (sub, email, name, picture) strictly from token payload.
 * 10. Fails safely with GoogleAuthConfigurationError if Web Client ID is unconfigured.
 */
export class GoogleAuthVerifier {
  private readonly client: OAuth2Client;
  private readonly getConfig: () => GoogleClientConfig;
  private readonly now: () => number;

  constructor(dependencies: GoogleVerifierDependencies = {}) {
    this.client = dependencies.client ?? new OAuth2Client();
    this.getConfig = dependencies.getConfig ?? (() => getGoogleClientConfig());
    this.now = dependencies.now ?? (() => Math.floor(Date.now() / 1000));
  }

  /**
   * Resolves configured Web Google OAuth client ID audience.
   * For Web Browser scope, only GOOGLE_CLIENT_ID_WEB is accepted.
   * Android and iOS client IDs are deferred and strictly excluded from accepted audiences.
   */
  public getConfiguredAudiences(): string[] {
    const config = this.getConfig();
    const audiences: string[] = [];

    if (
      typeof config.web === "string" &&
      config.web.trim().length > 0
    ) {
      audiences.push(config.web.trim());
    }

    return audiences;
  }

  /**
   * Cryptographically verifies a Google ID token and returns trusted claims.
   *
   * @param idToken Raw ID token string received from client.
   * @returns Verified claims extracted directly from the verified token payload.
   */
  public async verifyIdToken(idToken: string): Promise<GoogleVerifiedClaims> {
    // 1. Validate presence of token before processing
    if (!idToken || typeof idToken !== "string" || idToken.trim().length === 0) {
      throw new InvalidGoogleTokenError("Google ID token is required.");
    }
    const token = idToken.trim();

    // 2. Resolve configured Web audience
    const validAudiences = this.getConfiguredAudiences();
    if (validAudiences.length === 0) {
      logger.error(
        { context: "AUTH" },
        "Google authentication rejected: GOOGLE_CLIENT_ID_WEB is not configured on server",
      );
      throw new GoogleAuthConfigurationError(
        "Google authentication is not properly configured on this server.",
      );
    }
    const webClientId = validAudiences[0];

    // 3. Cryptographically verify signature and standard claims using google-auth-library
    let payload: TokenPayload | undefined;
    try {
      const ticket = await this.client.verifyIdToken({
        idToken: token,
        audience: webClientId,
      });
      payload = ticket.getPayload();
    } catch (err: unknown) {
      logger.warn(
        {
          context: "AUTH",
          err: err instanceof Error ? err.message : "Verification error",
        },
        "Google ID token cryptographic verification failed",
      );
      throw new InvalidGoogleTokenError(
        err instanceof Error
          ? `Invalid Google ID token: ${err.message}`
          : "Invalid or forged Google ID token.",
      );
    }

    if (!payload) {
      throw new InvalidGoogleTokenError("Google ID token payload is empty.");
    }

    // 4. Validate trusted issuer
    const issuer = payload.iss;
    if (issuer !== "accounts.google.com" && issuer !== "https://accounts.google.com") {
      logger.warn(
        { context: "AUTH", issuer },
        "Google ID token rejected: untrusted issuer",
      );
      throw new InvalidGoogleTokenError(`Invalid Google token issuer: ${issuer}`);
    }

    const nowSec = this.now();

    // 5. Validate issued-at (iat)
    if (
      payload.iat === undefined ||
      payload.iat === null ||
      typeof payload.iat !== "number" ||
      !Number.isFinite(payload.iat) ||
      Number.isNaN(payload.iat) ||
      payload.iat <= 0
    ) {
      logger.warn(
        { context: "AUTH", iat: payload.iat },
        "Google ID token rejected: missing or invalid issued-at (iat)",
      );
      throw new InvalidGoogleTokenError(
        "Google ID token issued-at claim is missing or invalid.",
      );
    }

    if (payload.iat > nowSec + CLOCK_SKEW_TOLERANCE_SEC) {
      logger.warn(
        { context: "AUTH", iat: payload.iat, now: nowSec },
        "Google ID token rejected: token issued in future beyond clock skew tolerance",
      );
      throw new InvalidGoogleTokenError("Google ID token was issued in the future.");
    }

    // 6. Validate expiration (exp)
    if (
      payload.exp === undefined ||
      payload.exp === null ||
      typeof payload.exp !== "number" ||
      !Number.isFinite(payload.exp) ||
      payload.exp < nowSec
    ) {
      logger.warn(
        { context: "AUTH", exp: payload.exp, now: nowSec },
        "Google ID token rejected: token has expired",
      );
      throw new InvalidGoogleTokenError("Google ID token has expired.");
    }

    // 7. Validate audience strictly against Web client ID
    if (!payload.aud || payload.aud !== webClientId) {
      logger.warn(
        { context: "AUTH", aud: payload.aud, expectedAud: webClientId },
        "Google ID token rejected: audience mismatch",
      );
      throw new InvalidGoogleTokenError("Google ID token audience mismatch.");
    }

    // 8. Validate authorized party (azp) if present
    if (payload.azp !== undefined && payload.azp !== null) {
      if (typeof payload.azp !== "string" || payload.azp.trim() !== webClientId) {
        logger.warn(
          { context: "AUTH", azp: payload.azp, expectedAzp: webClientId },
          "Google ID token rejected: authorized party (azp) mismatch",
        );
        throw new InvalidGoogleTokenError(
          "Google ID token authorized party (azp) mismatch.",
        );
      }
    }

    // 9. Validate subject (sub)
    if (!payload.sub || typeof payload.sub !== "string" || payload.sub.trim().length === 0) {
      logger.warn(
        { context: "AUTH" },
        "Google ID token rejected: missing or empty subject (sub)",
      );
      throw new InvalidGoogleTokenError("Google ID token subject claim is missing or empty.");
    }

    // 10. Validate email and email format
    if (
      !payload.email ||
      typeof payload.email !== "string" ||
      payload.email.trim().length === 0 ||
      !EMAIL_REGEX.test(payload.email.trim())
    ) {
      logger.warn(
        { context: "AUTH" },
        "Google ID token rejected: missing or invalid email claim",
      );
      throw new InvalidGoogleTokenError("Google ID token email claim is missing or invalid.");
    }

    // 11. Require verified email (email_verified === true)
    const isEmailVerified =
      payload.email_verified === true ||
      (payload.email_verified as unknown) === "true";
    if (!isEmailVerified) {
      logger.warn(
        { context: "AUTH" },
        "Google ID token rejected: email is not verified by Google",
      );
      throw new UnverifiedGoogleEmailError("Google account email is not verified.");
    }

    // 12. Extract and sanitize verified claims
    return {
      sub: payload.sub.trim(),
      email: payload.email.trim().toLowerCase(),
      name:
        typeof payload.name === "string" && payload.name.trim().length > 0
          ? payload.name.trim()
          : null,
      picture:
        typeof payload.picture === "string" && payload.picture.trim().length > 0
          ? payload.picture.trim()
          : null,
    };
  }
}

export const googleAuthVerifier = new GoogleAuthVerifier();
