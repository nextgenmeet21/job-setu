import type { Request, Response, NextFunction } from "express";
import { RateLimit } from "../models/rate-limit.model.js";
import { sendError } from "../utils/api-response.js";
import { logger } from "../utils/logger.js";
import mongoose from "mongoose";
import crypto from "node:crypto";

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
 * Securely extracts the true client IP address:
 * 1. Checks Vercel's trusted 'x-vercel-forwarded-for' header (injected by Vercel Edge; cannot be forged by clients).
 * 2. Uses Express 'req.ip' (evaluated securely via single-hop 'trust proxy: 1').
 * 3. Falls back to direct TCP socket remote address.
 * Never blindly trusts raw untrusted 'x-forwarded-for' header chains.
 */
export function extractClientIp(req: Request): string {
  // 1. Vercel edge injects 'x-vercel-forwarded-for' containing the true client IP.
  const vercelHeader = req.headers["x-vercel-forwarded-for"];
  if (typeof vercelHeader === "string") {
    const clientIp = vercelHeader.split(",")[0]?.trim();
    if (clientIp && clientIp.length > 0) {
      return clientIp;
    }
  }

  // 2. Evaluated by Express proxy-addr when 'trust proxy: 1' is configured
  if (typeof req.ip === "string" && req.ip.length > 0) {
    return req.ip;
  }

  // 3. Fallback to direct TCP socket connection in standalone mode
  return req.socket?.remoteAddress || "127.0.0.1";
}

/**
 * Safely extracts email from request body without throwing or logging credentials.
 */
export function extractEmailFromBody(req: Request): string {
  if (
    typeof req.body === "object" &&
    req.body !== null &&
    "email" in req.body &&
    typeof req.body.email === "string"
  ) {
    const trimmed = req.body.email.trim().toLowerCase();
    if (trimmed.length > 0) {
      return trimmed;
    }
  }
  return "anonymous";
}

export interface RateLimitOptions {
  windowMs: number;
  max: number;
  keyGenerator: (req: Request) => string;
  message?: string;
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
        { readyState: mongoose.connection.readyState },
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
            new: true,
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
          sendError(res, message, [], 429);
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

// 1. General API: 60 requests per minute per authenticated user (or IP if unauthenticated)
export const generalApiLimiter = createMongoRateLimiter({
  windowMs: 60 * 1000,
  max: 60,
  keyGenerator: (req) => {
    const user = (req as { user?: { id?: string; _id?: string } }).user;
    const userId = user?.id || user?._id;
    if (userId) {
      return `api:user:${hashRateLimitIdentifier(String(userId))}`;
    }
    const clientIp = extractClientIp(req);
    return `api:ip:${hashRateLimitIdentifier(clientIp)}`;
  },
  message: "Too many requests. General API rate limit is 60 requests per minute.",
});

// 2. Authenticated User Limiter: 60 requests per minute (for mounting after auth middleware)
export const authenticatedUserLimiter = createMongoRateLimiter({
  windowMs: 60 * 1000,
  max: 60,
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
    "Too many requests. Authenticated rate limit is 60 requests per minute.",
});

// 3. OTP Request limiter (minute): 3 requests per minute per email + IP
export const otpRequestMinuteLimiter = createMongoRateLimiter({
  windowMs: 60 * 1000,
  max: 3,
  keyGenerator: (req) => {
    const email = extractEmailFromBody(req);
    const clientIp = extractClientIp(req);
    const emailHmac = hashRateLimitIdentifier(email);
    const ipHmac = hashRateLimitIdentifier(clientIp);
    return `otp:req:min:${emailHmac}:${ipHmac}`;
  },
  message:
    "Too many OTP requests. Please wait a minute before requesting another OTP.",
});

// 4. OTP Request limiter (hourly): 10 requests per hour per email + IP
export const otpRequestHourLimiter = createMongoRateLimiter({
  windowMs: 60 * 60 * 1000,
  max: 10,
  keyGenerator: (req) => {
    const email = extractEmailFromBody(req);
    const clientIp = extractClientIp(req);
    const emailHmac = hashRateLimitIdentifier(email);
    const ipHmac = hashRateLimitIdentifier(clientIp);
    return `otp:req:hr:${emailHmac}:${ipHmac}`;
  },
  message: "Too many OTP requests. Maximum 10 OTP requests per hour allowed.",
});

// 5. OTP Dispatch limiter (hourly): Maximum 5 sends per email per hour
export const otpSendHourlyLimiter = createMongoRateLimiter({
  windowMs: 60 * 60 * 1000,
  max: 5,
  keyGenerator: (req) => {
    const email = extractEmailFromBody(req);
    const emailHmac = hashRateLimitIdentifier(email);
    return `otp:send:hr:${emailHmac}`;
  },
  message: "Maximum 5 OTP dispatches per email per hour exceeded.",
});
