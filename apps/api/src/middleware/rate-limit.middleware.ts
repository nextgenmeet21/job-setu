import type { Request, Response, NextFunction } from "express";
import { RateLimit } from "../models/rate-limit.model.js";
import { sendError } from "../utils/api-response.js";
import { logger } from "../utils/logger.js";
import mongoose from "mongoose";
import crypto from "node:crypto";
import net from "node:net";

/**
 * Validates that a dedicated, secure RATE_LIMIT_SECRET is configured.
 * Strictly forbids predictable or hardcoded secrets. Does not expose the secret in errors or logs.
 */
export function validateRateLimitSecret(): string {
  const secret = process.env.RATE_LIMIT_SECRET;
  if (!secret || typeof secret !== "string" || secret.trim().length < 32) {
    throw new Error(
      "FATAL: RATE_LIMIT_SECRET environment variable is missing or insecure (minimum 32 characters required).",
    );
  }
  return secret.trim();
}

/**
 * Computes a deterministic keyed HMAC-SHA256 hash for privacy-sensitive identifiers (email, IP, user ID).
 * Prevents raw PII from being stored in rate-limit database keys or surfaced in logs.
 */
export function hashRateLimitIdentifier(value: string): string {
  const secret = validateRateLimitSecret();
  return crypto
    .createHmac("sha256", secret)
    .update(value.toLowerCase().trim())
    .digest("hex");
}

/**
 * Normalizes an IP string:
 * - Trims whitespace
 * - Strips IPv4-mapped IPv6 prefix (e.g. "::ffff:192.0.2.1" -> "192.0.2.1")
 * - Validates format using node:net isIP
 * - Defaults to "127.0.0.1" if unparseable
 */
export function normalizeIp(ip: string): string {
  const trimmed = ip.trim();
  const stripped = trimmed.replace(/^::ffff:/i, "");
  if (net.isIP(stripped) !== 0) {
    return stripped;
  }
  if (net.isIP(trimmed) !== 0) {
    return trimmed;
  }
  return "127.0.0.1";
}

/**
 * Securely extracts and validates the client IP address:
 * 1. Checks Vercel's 'x-vercel-forwarded-for' ONLY when positively running on Vercel (process.env.VERCEL is set).
 *    Never blindly trusts this header in standalone, Docker, or VPS environments where it could be spoofed.
 * 2. Uses Express 'req.ip' (evaluated securely via single-hop 'trust proxy: 1').
 * 3. Falls back to direct TCP socket connection remote address.
 * 4. Normalizes IPv4-mapped IPv6 addresses (::ffff:x.x.x.x -> x.x.x.x).
 */
export function extractClientIp(req: Request): string {
  // 1. Vercel edge injects 'x-vercel-forwarded-for' containing the true client IP.
  // Positively trust this header ONLY when deployed on Vercel environment.
  if (process.env.VERCEL) {
    const vercelHeader = req.headers["x-vercel-forwarded-for"];
    if (typeof vercelHeader === "string") {
      const candidateIp = vercelHeader.split(",")[0]?.trim();
      if (candidateIp && candidateIp.length > 0) {
        return normalizeIp(candidateIp);
      }
    }
  }

  // 2. Evaluated by Express proxy-addr when 'trust proxy: 1' is configured
  if (typeof req.ip === "string" && req.ip.length > 0) {
    return normalizeIp(req.ip);
  }

  // 3. Fallback to direct TCP socket connection in standalone mode
  const socketIp = req.socket?.remoteAddress;
  if (typeof socketIp === "string" && socketIp.length > 0) {
    return normalizeIp(socketIp);
  }

  return "127.0.0.1";
}

/**
 * Safely extracts email from request body without throwing or logging credentials.
 * Returns null if email is missing, empty, or malformed, allowing key generators
 * to fall back to IP-only keys instead of a shared global bucket.
 */
export function extractEmailFromBody(req: Request): string | null {
  if (
    typeof req.body === "object" &&
    req.body !== null &&
    "email" in req.body &&
    typeof req.body.email === "string"
  ) {
    const trimmed = req.body.email.trim().toLowerCase();
    if (trimmed.length > 0 && trimmed.includes("@")) {
      return trimmed;
    }
  }
  return null;
}

export interface RateLimitOptions {
  windowMs: number;
  max: number;
  keyGenerator: (req: Request) => string;
  message?: string | ((req: Request) => string);
}

const MAX_UPSERT_RETRIES = 3;

export function createMongoRateLimiter(options: RateLimitOptions) {
  const {
    windowMs,
    max,
    keyGenerator,
    message = "Too many requests. Please try again later.",
  } = options;

  return async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    // 1. Fail-Closed Check: If MongoDB is not connected, reject request with 503
    if (mongoose.connection.readyState !== 1) {
      logger.error(
        { context: "SECURITY", readyState: mongoose.connection.readyState },
        "Rate limiter rejecting request: database is not connected (fail-closed)",
      );
      sendError(
        res,
        "Rate limiting service is temporarily unavailable. Please try again shortly.",
        [],
        503,
      );
      return;
    }

    let key: string;
    try {
      key = keyGenerator(req);
    } catch (keyErr: unknown) {
      logger.error(
        { err: keyErr instanceof Error ? keyErr.message : "Key generation failed" },
        "Rate limiter key generation error: request rejected (fail-closed)",
      );
      sendError(
        res,
        "Rate limiting service is temporarily unavailable. Please try again shortly.",
        [],
        503,
      );
      return;
    }

    // 2. Atomic MongoDB update pipeline with bounded retry for E11000 duplicate-key upsert races
    for (let attempt = 0; attempt < MAX_UPSERT_RETRIES; attempt++) {
      try {
        const now = new Date();
        const expiresAt = new Date(now.getTime() + windowMs);

        const updatePipeline = [
          {
            $set: {
              points: {
                $cond: {
                  if: {
                    $or: [
                      { $eq: [{ $ifNull: ["$reset_at", null] }, null] },
                      { $lte: ["$reset_at", now] },
                    ],
                  },
                  then: 1,
                  else: { $add: ["$points", 1] },
                },
              },
              reset_at: {
                $cond: {
                  if: {
                    $or: [
                      { $eq: [{ $ifNull: ["$reset_at", null] }, null] },
                      { $lte: ["$reset_at", now] },
                    ],
                  },
                  then: expiresAt,
                  else: "$reset_at",
                },
              },
              expires_at: {
                $cond: {
                  if: {
                    $or: [
                      { $eq: [{ $ifNull: ["$reset_at", null] }, null] },
                      { $lte: ["$reset_at", now] },
                    ],
                  },
                  then: expiresAt,
                  else: "$expires_at",
                },
              },
              createdAt: {
                $cond: {
                  if: { $eq: [{ $ifNull: ["$createdAt", null] }, null] },
                  then: now,
                  else: "$createdAt",
                },
              },
              updatedAt: now,
            },
          },
        ];

        const record = await RateLimit.findOneAndUpdate(
          { key },
          updatePipeline,
          {
            upsert: true,
            returnDocument: "after",
            updatePipeline: true,
          },
        );

        if (!record) {
          throw new Error("Rate limit update returned empty record");
        }

        const remaining = Math.max(0, max - record.points);
        const resetSeconds = Math.ceil(record.reset_at.getTime() / 1000);

        res.setHeader("X-RateLimit-Limit", max);
        res.setHeader("X-RateLimit-Remaining", remaining);
        res.setHeader("X-RateLimit-Reset", resetSeconds);

        if (record.points > max) {
          const retryAfterSeconds = Math.max(
            1,
            Math.ceil((record.reset_at.getTime() - now.getTime()) / 1000),
          );
          res.setHeader("Retry-After", retryAfterSeconds);
          logger.warn(
            { context: "SECURITY", retryAfterSeconds },
            "Rate limit exceeded: request rejected (429)",
          );
          const resolvedMessage =
            typeof message === "function" ? message(req) : message;
          sendError(res, resolvedMessage, [], 429);
          return;
        }

        next();
        return;
      } catch (error: unknown) {
        // Handle MongoDB duplicate key error (code 11000) during initial concurrent upserts
        const isDuplicateKey =
          typeof error === "object" &&
          error !== null &&
          "code" in error &&
          (error as { code: number }).code === 11000;

        if (isDuplicateKey && attempt < MAX_UPSERT_RETRIES - 1) {
          // Bounded retry with small backoff allows winner's insert to settle, then atomic update succeeds
          await new Promise((resolve) =>
            setTimeout(resolve, 10 * (attempt + 1)),
          );
          continue;
        }

        // Fail-Closed: Log sanitized failure metadata (never secrets or PII) and reject request
        logger.error(
          {
            context: "SECURITY",
            err: error instanceof Error ? error.message : "Unknown error",
            attempt,
          },
          "Rate limiter storage error: request rejected (fail-closed)",
        );
        sendError(
          res,
          "Rate limiting service is temporarily unavailable. Please try again shortly.",
          [],
          503,
        );
        return;
      }
    }
  };
}

// 1. General API: 300 requests per minute per authenticated user (or IP if unauthenticated)
export const generalApiLimiter = createMongoRateLimiter({
  windowMs: 60 * 1000,
  max: 300,
  keyGenerator: (req) => {
    const user = (req as { user?: { id?: string; _id?: string } }).user;
    const userId = user?.id || user?._id;
    if (userId) {
      return `api:user:${hashRateLimitIdentifier(String(userId))}`;
    }
    const clientIp = extractClientIp(req);
    return `api:ip:${hashRateLimitIdentifier(clientIp)}`;
  },
  message: (req) => {
    const user = (req as { user?: { id?: string; _id?: string } }).user;
    const userId = user?.id || user?._id;
    if (userId) {
      return "Too many requests. Authenticated rate limit is 300 requests per minute.";
    }
    return "Too many requests. General API rate limit is 300 requests per minute.";
  },
});

// 2. Authenticated User Limiter: 300 requests per minute (for mounting after auth middleware)
export const authenticatedUserLimiter = createMongoRateLimiter({
  windowMs: 60 * 1000,
  max: 300,
  keyGenerator: (req) => {
    const user = (req as { user?: { id?: string; _id?: string } }).user;
    const userId = user?.id || user?._id;
    if (!userId) {
      const clientIp = extractClientIp(req);
      return `api:ip:${hashRateLimitIdentifier(clientIp)}`;
    }
    return `api:user:${hashRateLimitIdentifier(String(userId))}`;
  },
  message:
    "Too many requests. Authenticated rate limit is 300 requests per minute.",
});

// 3. OTP Request limiter (minute): 3 requests per minute per email + IP
// Uses IP-only bucket fallback if email is missing or malformed to avoid shared anonymous bucket pollution
export const otpRequestMinuteLimiter = createMongoRateLimiter({
  windowMs: 60 * 1000,
  max: 3,
  keyGenerator: (req) => {
    const clientIp = extractClientIp(req);
    const ipHmac = hashRateLimitIdentifier(clientIp);
    const email = extractEmailFromBody(req);
    if (!email) {
      return `otp:req:min:ip:${ipHmac}`;
    }
    const emailHmac = hashRateLimitIdentifier(email);
    return `otp:req:min:${emailHmac}:${ipHmac}`;
  },
  message:
    "Too many OTP requests. Please wait a minute before requesting another OTP.",
});

// 4. OTP Request limiter (hourly): 10 requests per hour per email + IP
// Uses IP-only bucket fallback if email is missing or malformed
export const otpRequestHourLimiter = createMongoRateLimiter({
  windowMs: 60 * 60 * 1000,
  max: 10,
  keyGenerator: (req) => {
    const clientIp = extractClientIp(req);
    const ipHmac = hashRateLimitIdentifier(clientIp);
    const email = extractEmailFromBody(req);
    if (!email) {
      return `otp:req:hr:ip:${ipHmac}`;
    }
    const emailHmac = hashRateLimitIdentifier(email);
    return `otp:req:hr:${emailHmac}:${ipHmac}`;
  },
  message: "Too many OTP requests. Maximum 10 OTP requests per hour allowed.",
});

// 5. OTP Verification limiter: 10 verification requests per minute per email + IP
// Prevents brute-force guessing and resource exhaustion on verification
export const otpVerifyLimiter = createMongoRateLimiter({
  windowMs: 60 * 1000,
  max: 10,
  keyGenerator: (req) => {
    const clientIp = extractClientIp(req);
    const ipHmac = hashRateLimitIdentifier(clientIp);
    const email = extractEmailFromBody(req);
    if (!email) {
      return `otp:verify:ip:${ipHmac}`;
    }
    const emailHmac = hashRateLimitIdentifier(email);
    return `otp:verify:${emailHmac}:${ipHmac}`;
  },
  message: "Too many verification attempts. Please try again shortly.",
});

// 6. OTP Dispatch limiter (hourly): Maximum 5 sends per email per hour
// Maintained for backward compatibility or direct middleware testing
export const otpSendHourlyLimiter = createMongoRateLimiter({
  windowMs: 60 * 60 * 1000,
  max: 5,
  keyGenerator: (req) => {
    const clientIp = extractClientIp(req);
    const email = extractEmailFromBody(req);
    if (!email) {
      const ipHmac = hashRateLimitIdentifier(clientIp);
      return `otp:send:hr:ip:${ipHmac}`;
    }
    const emailHmac = hashRateLimitIdentifier(email);
    return `otp:send:hr:${emailHmac}`;
  },
  message: "Maximum 5 OTP dispatches per email per hour exceeded.",
});

// 7. Super Admin Login Throttling per PRD Section 8.9:
// Maximum 5 failed or repeated login requests per 15 minutes per email + IP
export const adminLoginLimiter = createMongoRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 5,
  keyGenerator: (req) => {
    const clientIp = extractClientIp(req);
    const ipHmac = hashRateLimitIdentifier(clientIp);
    const email = extractEmailFromBody(req);
    if (!email) {
      return `admin:login:ip:${ipHmac}`;
    }
    const emailHmac = hashRateLimitIdentifier(email);
    return `admin:login:${emailHmac}:${ipHmac}`;
  },
  message: "Too many admin login attempts. Please try again after 15 minutes.",
});

// 8. Super Admin change-password throttling: 5 attempts per 15 minutes per admin account.
// Must be mounted after admin authentication so req.admin is available.
export const adminChangePasswordLimiter = createMongoRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 5,
  keyGenerator: (req) => {
    const adminId = req.admin?._id
      ? String(req.admin._id)
      : extractClientIp(req);
    return `admin:change-password:${hashRateLimitIdentifier(adminId)}`;
  },
  message: "Too many password change attempts. Please try again after 15 minutes.",
});

export interface SendQuotaReservation {
  reserved: boolean;
  reservationId?: string;
  release: () => Promise<void>;
  finalize: () => Promise<void>;
}

export interface ReserveQuotaOptions {
  maxSends?: number;
  windowMs?: number;
  now?: Date;
}

/**
 * Authoritative atomic quota reservation mechanism for OTP email dispatches.
 *
 * Guarantees:
 * 1. Every reservation has a cryptographically unique reservation ID (UUID).
 * 2. A request may release ONLY its own reservation (scoped by reservation ID).
 * 3. A failed SMTP request never decrements another concurrent request's quota.
 * 4. A finalized successful dispatch cannot be released (state transitions: reserved -> finalized).
 * 5. Duplicate release calls are strictly idempotent (in-memory and database level).
 * 6. Concurrent reservations never exceed 5 per rolling one-hour quota window.
 * 7. Process crashes and ambiguous SMTP outcomes fail conservatively (remain counted).
 * 8. Reset-window races use Compare-And-Swap (CAS) on reset_at, preventing overwrites of newer windows.
 */
export async function reserveHourlySendQuota(
  email: string,
  options?: ReserveQuotaOptions,
): Promise<SendQuotaReservation> {
  const maxSends = options?.maxSends ?? 5;
  const windowMs = options?.windowMs ?? 60 * 60 * 1000;
  const now = options?.now ?? new Date();

  // 1. Fail-closed check: MongoDB connection must be ready
  if (mongoose.connection.readyState !== 1) {
    logger.error(
      { context: "SECURITY", readyState: mongoose.connection.readyState },
      "Rate limiter rejecting quota reservation: database is not connected (fail-closed)",
    );
    throw new Error(
      "Rate limiting service is temporarily unavailable. Please try again shortly.",
    );
  }

  const emailHmac = hashRateLimitIdentifier(email);
  const key = `otp:send:hr:${emailHmac}`;
  const reservationId = crypto.randomUUID();

  let isReleased = false;
  let isFinalized = false;

  for (let attempt = 0; attempt < MAX_UPSERT_RETRIES; attempt++) {
    try {
      const expiresAt = new Date(now.getTime() + windowMs);

      const existing = await RateLimit.findOne({ key }).exec();

      if (!existing) {
        try {
          await RateLimit.create({
            key,
            points: 1,
            reset_at: expiresAt,
            expires_at: expiresAt,
            reservations: [
              {
                id: reservationId,
                status: "reserved",
                created_at: now,
              },
            ],
          });

          const currentResetAt = expiresAt;

          return {
            reserved: true,
            reservationId,
            release: async () => {
              if (isReleased || isFinalized) return;
              isReleased = true;
              try {
                await RateLimit.findOneAndUpdate(
                  {
                    key,
                    reset_at: currentResetAt,
                    points: { $gt: 0 },
                    reservations: {
                      $elemMatch: { id: reservationId, status: "reserved" },
                    },
                  },
                  {
                    $inc: { points: -1 },
                    $set: { "reservations.$.status": "released" },
                  },
                ).exec();
              } catch (err) {
                logger.error(
                  { err: err instanceof Error ? err.message : "Unknown error", reservationId },
                  "Failed to release send quota reservation",
                );
              }
            },
            finalize: async () => {
              if (isFinalized || isReleased) return;
              isFinalized = true;
              try {
                await RateLimit.findOneAndUpdate(
                  {
                    key,
                    reset_at: currentResetAt,
                    reservations: {
                      $elemMatch: { id: reservationId, status: "reserved" },
                    },
                  },
                  {
                    $set: { "reservations.$.status": "finalized" },
                  },
                ).exec();
              } catch (err) {
                logger.error(
                  { err: err instanceof Error ? err.message : "Unknown error", reservationId },
                  "Failed to finalize send quota reservation",
                );
              }
            },
          };
        } catch (createErr: unknown) {
          const isDup =
            typeof createErr === "object" &&
            createErr !== null &&
            "code" in createErr &&
            (createErr as { code: number }).code === 11000;

          if (isDup) {
            // Concurrent race on insert: retry
            continue;
          }
          throw createErr;
        }
      }

      // Check if previous 1-hour window has expired
      if (existing.reset_at.getTime() <= now.getTime()) {
        const resetRecord = await RateLimit.findOneAndUpdate(
          {
            key,
            reset_at: existing.reset_at, // Safe CAS: ensures we don't overwrite a newer window
          },
          {
            $set: {
              points: 1,
              reset_at: expiresAt,
              expires_at: expiresAt,
              reservations: [
                {
                  id: reservationId,
                  status: "reserved",
                  created_at: now,
                },
              ],
            },
          },
          { returnDocument: "after" },
        ).exec();

        if (!resetRecord) {
          // Concurrent update changed reset_at: retry
          continue;
        }

        const currentResetAt = expiresAt;

        return {
          reserved: true,
          reservationId,
          release: async () => {
            if (isReleased || isFinalized) return;
            isReleased = true;
            try {
              await RateLimit.findOneAndUpdate(
                {
                  key,
                  reset_at: currentResetAt,
                  points: { $gt: 0 },
                  reservations: {
                    $elemMatch: { id: reservationId, status: "reserved" },
                  },
                },
                {
                  $inc: { points: -1 },
                  $set: { "reservations.$.status": "released" },
                },
              ).exec();
            } catch (err) {
              logger.error(
                { err: err instanceof Error ? err.message : "Unknown error", reservationId },
                "Failed to release send quota reservation",
              );
            }
          },
          finalize: async () => {
            if (isFinalized || isReleased) return;
            isFinalized = true;
            try {
              await RateLimit.findOneAndUpdate(
                {
                  key,
                  reset_at: currentResetAt,
                  reservations: {
                    $elemMatch: { id: reservationId, status: "reserved" },
                  },
                },
                {
                  $set: { "reservations.$.status": "finalized" },
                },
              ).exec();
            } catch (err) {
              logger.error(
                { err: err instanceof Error ? err.message : "Unknown error", reservationId },
                "Failed to finalize send quota reservation",
              );
            }
          },
        };
      }

      // Active window: check capacity
      if (existing.points >= maxSends) {
        return {
          reserved: false,
          release: async () => {},
          finalize: async () => {},
        };
      }

      // Atomically reserve a slot only if points < maxSends and reset_at matches
      const updated = await RateLimit.findOneAndUpdate(
        {
          key,
          reset_at: existing.reset_at,
          points: { $lt: maxSends },
        },
        {
          $inc: { points: 1 },
          $push: {
            reservations: {
              id: reservationId,
              status: "reserved",
              created_at: now,
            },
          },
        },
        { returnDocument: "after" },
      ).exec();

      if (!updated) {
        // Another concurrent request updated points or reset_at: retry
        continue;
      }

      const currentResetAt = existing.reset_at;

      return {
        reserved: true,
        reservationId,
        release: async () => {
          if (isReleased || isFinalized) return;
          isReleased = true;
          try {
            await RateLimit.findOneAndUpdate(
              {
                key,
                reset_at: currentResetAt,
                points: { $gt: 0 },
                reservations: {
                  $elemMatch: { id: reservationId, status: "reserved" },
                },
              },
              {
                $inc: { points: -1 },
                $set: { "reservations.$.status": "released" },
              },
            ).exec();
          } catch (err) {
            logger.error(
              { err: err instanceof Error ? err.message : "Unknown error", reservationId },
              "Failed to release send quota reservation",
            );
          }
        },
        finalize: async () => {
          if (isFinalized || isReleased) return;
          isFinalized = true;
          try {
            await RateLimit.findOneAndUpdate(
              {
                key,
                reset_at: currentResetAt,
                reservations: {
                  $elemMatch: { id: reservationId, status: "reserved" },
                },
              },
              {
                $set: { "reservations.$.status": "finalized" },
              },
            ).exec();
          } catch (err) {
            logger.error(
              { err: err instanceof Error ? err.message : "Unknown error", reservationId },
              "Failed to finalize send quota reservation",
            );
          }
        },
      };
    } catch (error: unknown) {
      if (attempt < MAX_UPSERT_RETRIES - 1) {
        await new Promise((resolve) =>
          setTimeout(resolve, 10 * (attempt + 1)),
        );
        continue;
      }
      logger.error(
        { err: error instanceof Error ? error.message : "Quota reservation error", attempt },
        "Send quota storage error (fail-closed)",
      );
      throw error;
    }
  }

  return {
    reserved: false,
    release: async () => {},
    finalize: async () => {},
  };
}
