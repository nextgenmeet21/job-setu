import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import {
  AppleAuthConfigurationError,
  AuthError,
  InvalidAppleTokenError,
  UnverifiedAppleEmailError,
} from "./auth.types.js";
import { getAppleClientConfig, type AppleClientConfig } from "../../config/env.js";
import { logger } from "../../utils/logger.js";

export interface AppleJwk {
  kty: string;
  kid: string;
  use?: string;
  alg?: string;
  n: string;
  e: string;
}

export interface AppleVerifiedClaims {
  sub: string;
  email: string | null;
  email_verified: boolean | null;
  is_private_email?: boolean;
}

export interface AppleVerifierDependencies {
  fetchJwks?: () => Promise<{ keys: AppleJwk[] }>;
  getConfig?: () => AppleClientConfig;
  jwksCacheTtlMs?: number;
  now?: () => number;
}

const CLOCK_SKEW_TOLERANCE_SEC = 300; // 5 minutes clock skew tolerance
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Service responsible for cryptographic verification of Sign in with Apple Identity Tokens.
 *
 * Current Scope: Strictly Web Browser only.
 * Native iOS and Android authentication are deferred.
 *
 * Security Requirements (PRD & Apple Web Hardening):
 * 1. Cryptographically verifies RS256 signatures using official Apple JWKS public keys.
 * 2. Fetches and caches Apple public keys from https://appleid.apple.com/auth/keys.
 * 3. Enforces trusted Apple issuer validation (https://appleid.apple.com).
 * 4. Enforces token expiration (exp) and issued-at (iat) validation with 5-minute clock skew tolerance.
 * 5. Enforces audience validation strictly against configured Web Services ID (APPLE_CLIENT_ID_WEB).
 *    Does NOT accept native iOS Bundle IDs or deferred clients.
 * 6. Validates email verification (email_verified === true or "true") and email format when email claim is present.
 * 7. Requires non-empty Apple subject (sub).
 * 8. Handles unknown kid through safe JWKS refresh; preserves cache and fail-closed timeout behavior.
 * 9. Extracts verified claims strictly from token payload. Never trusts client-submitted metadata.
 * 10. Fails safely with AppleAuthConfigurationError if Web Services ID is unconfigured.
 */
export class AppleAuthVerifier {
  private cachedKeys: Map<string, string> = new Map();
  private lastFetchTime: number = 0;
  private readonly cacheTtlMs: number;
  private readonly fetchJwks?: () => Promise<{ keys: AppleJwk[] }>;
  private readonly getConfig: () => AppleClientConfig;
  private readonly now: () => number;

  constructor(dependencies: AppleVerifierDependencies = {}) {
    this.fetchJwks = dependencies.fetchJwks;
    this.getConfig = dependencies.getConfig ?? (() => getAppleClientConfig());
    this.cacheTtlMs = dependencies.jwksCacheTtlMs ?? 24 * 60 * 60 * 1000; // 24 hours default
    this.now = dependencies.now ?? (() => Math.floor(Date.now() / 1000));
  }

  /**
   * Resolves configured Web Apple Services ID audience.
   * For Web Browser scope, only APPLE_CLIENT_ID_WEB is accepted.
   * Native iOS Bundle IDs and deferred clients are strictly excluded.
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
   * Retrieves public key PEM for the specified kid, refreshing JWKS if necessary.
   */
  private async getPublicKey(kid: string): Promise<string> {
    const now = Date.now();
    if (this.cachedKeys.has(kid) && now - this.lastFetchTime < this.cacheTtlMs) {
      return this.cachedKeys.get(kid)!;
    }

    await this.refreshJwks();

    const key = this.cachedKeys.get(kid);
    if (!key) {
      logger.warn(
        { context: "AUTH", kid },
        "Apple token verification rejected: no matching Apple public key for kid",
      );
      throw new InvalidAppleTokenError(`No matching Apple public key found for kid: ${kid}`);
    }

    return key;
  }

  /**
   * Fetches fresh JWKS from Apple and populates key cache with converted PEM public keys.
   */
  private async refreshJwks(): Promise<void> {
    let jwksData: { keys: AppleJwk[] };
    if (this.fetchJwks) {
      try {
        jwksData = await this.fetchJwks();
      } catch (err) {
        logger.error(
          { context: "AUTH", err: err instanceof Error ? err.message : String(err) },
          "Custom fetchJwks handler failed",
        );
        throw new InvalidAppleTokenError("Unable to retrieve Apple public signing keys.");
      }
    } else {
      try {
        const response = await fetch("https://appleid.apple.com/auth/keys", {
          signal: AbortSignal.timeout(5000),
        });
        if (!response.ok) {
          throw new Error(`Failed to fetch Apple JWKS: HTTP ${response.status}`);
        }
        jwksData = (await response.json()) as { keys: AppleJwk[] };
      } catch (err) {
        logger.error(
          { context: "AUTH", err: err instanceof Error ? err.message : String(err) },
          "Failed to fetch Apple JWKS from appleid.apple.com",
        );
        throw new InvalidAppleTokenError("Unable to retrieve Apple public signing keys.");
      }
    }

    if (!jwksData || !Array.isArray(jwksData.keys)) {
      throw new InvalidAppleTokenError("Apple JWKS response is malformed.");
    }

    const newCache = new Map<string, string>();
    for (const jwk of jwksData.keys) {
      if (jwk.kid && jwk.kty === "RSA" && jwk.n && jwk.e) {
        try {
          const keyObject = crypto.createPublicKey({
            key: jwk as never,
            format: "jwk",
          });
          const pem = keyObject.export({ type: "spki", format: "pem" }) as string;
          newCache.set(jwk.kid, pem);
        } catch (err) {
          logger.warn(
            { context: "AUTH", kid: jwk.kid, err: err instanceof Error ? err.message : String(err) },
            "Failed to convert Apple JWK to public key PEM",
          );
        }
      }
    }

    this.cachedKeys = newCache;
    this.lastFetchTime = Date.now();
  }

  /**
   * Cryptographically verifies an Apple identity token and returns verified claims.
   *
   * @param idToken Raw identity token JWT received from client.
   * @returns Verified claims extracted directly from the verified token payload.
   */
  public async verifyIdToken(idToken: string): Promise<AppleVerifiedClaims> {
    // 1. Validate presence of token before processing
    if (!idToken || typeof idToken !== "string" || idToken.trim().length === 0) {
      throw new InvalidAppleTokenError("Apple identity token is required.");
    }
    const token = idToken.trim();

    // 2. Decode unverified header to extract kid and alg
    const decoded = jwt.decode(token, { complete: true });
    if (!decoded || typeof decoded !== "object" || !decoded.header) {
      throw new InvalidAppleTokenError("Apple identity token is malformed.");
    }

    const { header } = decoded;
    if (header.alg !== "RS256") {
      logger.warn(
        { context: "AUTH", alg: header.alg },
        "Apple identity token rejected: unsupported signing algorithm",
      );
      throw new InvalidAppleTokenError(
        `Unsupported Apple token algorithm: ${header.alg}. Expected RS256.`,
      );
    }

    if (!header.kid || typeof header.kid !== "string" || header.kid.trim().length === 0) {
      logger.warn(
        { context: "AUTH" },
        "Apple identity token rejected: missing kid in header",
      );
      throw new InvalidAppleTokenError("Apple identity token header is missing kid.");
    }

    // 3. Resolve configured Web audience
    const validAudiences = this.getConfiguredAudiences();
    if (validAudiences.length === 0) {
      logger.error(
        { context: "AUTH" },
        "Apple authentication rejected: APPLE_CLIENT_ID_WEB is not configured on server",
      );
      throw new AppleAuthConfigurationError(
        "Apple authentication is not properly configured on this server.",
      );
    }
    const webServicesId = validAudiences[0];

    // 4. Retrieve public key for kid (refreshes if unknown or expired)
    const publicKey = await this.getPublicKey(header.kid);

    const nowSec = this.now();

    // 5. Cryptographically verify signature and standard claims
    let payload: jwt.JwtPayload;
    try {
      const verified = jwt.verify(token, publicKey, {
        algorithms: ["RS256"],
        issuer: "https://appleid.apple.com",
        audience: webServicesId,
        clockTimestamp: nowSec,
      });

      if (typeof verified === "string" || !verified) {
        throw new InvalidAppleTokenError("Apple identity token payload is invalid.");
      }
      payload = verified as jwt.JwtPayload;
    } catch (err: unknown) {
      if (err instanceof AuthError) throw err;
      if (err instanceof jwt.TokenExpiredError) {
        logger.warn(
          { context: "AUTH", err: err.message, now: nowSec },
          "Apple identity token rejected: token has expired",
        );
        throw new InvalidAppleTokenError("Apple identity token has expired.");
      }
      logger.warn(
        {
          context: "AUTH",
          err: err instanceof Error ? err.message : "Verification error",
        },
        "Apple identity token cryptographic verification failed",
      );
      throw new InvalidAppleTokenError(
        err instanceof Error
          ? `Invalid Apple identity token: ${err.message}`
          : "Invalid or forged Apple identity token.",
      );
    }

    // 6. Enforce trusted issuer strictly equals https://appleid.apple.com
    if (payload.iss !== "https://appleid.apple.com") {
      logger.warn(
        { context: "AUTH", issuer: payload.iss },
        "Apple identity token rejected: untrusted issuer",
      );
      throw new InvalidAppleTokenError(`Invalid Apple token issuer: ${payload.iss}`);
    }

    // 7. Validate issued-at (iat)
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
        "Apple identity token rejected: missing or invalid issued-at (iat)",
      );
      throw new InvalidAppleTokenError(
        "Apple identity token issued-at claim is missing or invalid.",
      );
    }

    if (payload.iat > nowSec + CLOCK_SKEW_TOLERANCE_SEC) {
      logger.warn(
        { context: "AUTH", iat: payload.iat, now: nowSec },
        "Apple identity token rejected: token issued in future beyond clock skew tolerance",
      );
      throw new InvalidAppleTokenError("Apple identity token was issued in the future.");
    }

    // 8. Validate expiration (exp)
    if (
      payload.exp === undefined ||
      payload.exp === null ||
      typeof payload.exp !== "number" ||
      !Number.isFinite(payload.exp) ||
      payload.exp < nowSec
    ) {
      logger.warn(
        { context: "AUTH", exp: payload.exp, now: nowSec },
        "Apple identity token rejected: token has expired",
      );
      throw new InvalidAppleTokenError("Apple identity token has expired.");
    }

    // 9. Enforce audience strictly matches Web Services ID
    const tokenAud = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
    const hasAudMatch = tokenAud.includes(webServicesId);
    if (!hasAudMatch) {
      logger.warn(
        { context: "AUTH", aud: payload.aud, expectedAud: webServicesId },
        "Apple identity token rejected: audience mismatch",
      );
      throw new InvalidAppleTokenError("Apple identity token audience mismatch.");
    }

    // 10. Enforce non-empty subject (sub)
    if (
      !payload.sub ||
      typeof payload.sub !== "string" ||
      payload.sub.trim().length === 0
    ) {
      logger.warn(
        { context: "AUTH" },
        "Apple identity token rejected: missing or empty subject (sub)",
      );
      throw new InvalidAppleTokenError("Apple identity token subject claim is missing or empty.");
    }

    // 11. Extract and validate verified email if present
    let email: string | null = null;
    let emailVerified: boolean | null = null;

    if (payload.email !== undefined && payload.email !== null) {
      if (typeof payload.email !== "string" || payload.email.trim().length === 0) {
        logger.warn(
          { context: "AUTH" },
          "Apple identity token rejected: empty email claim",
        );
        throw new InvalidAppleTokenError("Apple identity token email claim is invalid.");
      }

      const trimmedEmail = payload.email.trim().toLowerCase();
      if (!EMAIL_REGEX.test(trimmedEmail)) {
        logger.warn(
          { context: "AUTH", email: payload.email },
          "Apple identity token rejected: malformed email format",
        );
        throw new InvalidAppleTokenError("Apple identity token email claim is invalid.");
      }

      // Apple spec: email_verified may be boolean true or string "true"
      const isVerified =
        payload.email_verified === true || payload.email_verified === "true";

      if (!isVerified) {
        logger.warn(
          { context: "AUTH", email: trimmedEmail },
          "Apple identity token rejected: email is not verified",
        );
        throw new UnverifiedAppleEmailError("Apple account email is not verified.");
      }

      email = trimmedEmail;
      emailVerified = true;
    }

    const isPrivateEmail =
      payload.is_private_email === true || payload.is_private_email === "true";

    return {
      sub: payload.sub.trim(),
      email,
      email_verified: emailVerified,
      is_private_email: isPrivateEmail,
    };
  }
}

export const appleAuthVerifier = new AppleAuthVerifier();
