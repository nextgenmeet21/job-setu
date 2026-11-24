import crypto from "node:crypto";

/**
 * Resolves and validates the dedicated authentication secret for OTP operations.
 * Prefers the dedicated OTP_HMAC_SECRET from environment configuration.
 * Allows fallback to JWT_SECRET strictly in development and test environments.
 * In production, requires OTP_HMAC_SECRET to be configured (minimum 32 characters).
 * Strictly forbids reusing RATE_LIMIT_SECRET. Never logs secret values.
 *
 * @param customSecret - Optional override secret for testing or modular usage.
 * @returns Validated secret string.
 */
export function getOtpSecret(customSecret?: string): string {
  if (customSecret !== undefined) {
    if (typeof customSecret !== "string" || customSecret.trim().length < 32) {
      throw new Error(
        "Authentication secret must be a secure string of at least 32 characters.",
      );
    }
    return customSecret.trim();
  }

  const otpHmacSecret = process.env.OTP_HMAC_SECRET;
  if (
    typeof otpHmacSecret === "string" &&
    otpHmacSecret.trim().length >= 32
  ) {
    return otpHmacSecret.trim();
  }

  // In production, fallback to JWT_SECRET is strictly forbidden to preserve cryptographic isolation
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "FATAL: Dedicated OTP_HMAC_SECRET is missing or insecure in production (minimum 32 characters required).",
    );
  }

  // Fallback to JWT_SECRET allowed only in development and test environments
  const jwtSecret = process.env.JWT_SECRET;
  if (typeof jwtSecret === "string" && jwtSecret.trim().length >= 32) {
    return jwtSecret.trim();
  }

  throw new Error(
    "FATAL: Dedicated authentication secret (OTP_HMAC_SECRET or fallback JWT_SECRET) is missing or insecure (minimum 32 characters required).",
  );
}

/**
 * Generates a cryptographically secure numeric OTP code using crypto.randomInt.
 * Guarantees uniform random distribution and strict digit padding.
 * Strictly forbids using Math.random().
 *
 * @param length - The number of digits (default: 6).
 * @returns Exactly {length} numeric digits as a string (e.g., "042918").
 */
export function generateSecureOtp(length: number = 6): string {
  if (length <= 0 || !Number.isInteger(length)) {
    throw new Error("OTP length must be a positive integer.");
  }

  const max = 10 ** length;
  const num = crypto.randomInt(0, max);
  return num.toString().padStart(length, "0");
}

/**
 * Computes an HMAC-SHA256 hash of a 6-digit numeric OTP code using the dedicated secret.
 * Never logs or stores the raw plaintext OTP.
 *
 * @param otp - Exactly 6 numeric OTP digits.
 * @param secret - Optional dedicated authentication secret (defaults to JWT_SECRET).
 * @param context - Optional identifier context (e.g. user email) to bind the OTP to a specific recipient.
 * @returns 64-character lowercase hex digest string.
 */
export function hashOtp(
  otp: string,
  secret?: string,
  context?: string,
): string {
  if (typeof otp !== "string" || !/^\d{6}$/.test(otp.trim())) {
    throw new Error("Invalid OTP: must be exactly 6 numeric digits.");
  }

  const resolvedSecret = getOtpSecret(secret);
  const cleanOtp = otp.trim();
  const dataToHash = context
    ? `${context.toLowerCase().trim()}:${cleanOtp}`
    : cleanOtp;

  return crypto
    .createHmac("sha256", resolvedSecret)
    .update(dataToHash)
    .digest("hex");
}

/**
 * Compares two values in constant time using crypto.timingSafeEqual.
 * Pre-hashes inputs with SHA-256 to ensure equal buffer lengths,
 * safely handling unequal buffer lengths without throwing RangeError
 * and without leaking timing information about length differences.
 *
 * @param a - First value (string or Buffer).
 * @param b - Second value (string or Buffer).
 * @returns True if inputs are identical, false otherwise.
 */
export function constantTimeCompare(
  a: string | Buffer | unknown,
  b: string | Buffer | unknown,
): boolean {
  if (
    (!Buffer.isBuffer(a) && typeof a !== "string") ||
    (!Buffer.isBuffer(b) && typeof b !== "string")
  ) {
    return false;
  }

  if (a.length === 0 || b.length === 0) {
    return false;
  }

  const bufferA = Buffer.isBuffer(a)
    ? crypto.createHash("sha256").update(a).digest()
    : crypto.createHash("sha256").update(a as string).digest();

  const bufferB = Buffer.isBuffer(b)
    ? crypto.createHash("sha256").update(b).digest()
    : crypto.createHash("sha256").update(b as string).digest();

  return crypto.timingSafeEqual(bufferA, bufferB);
}

/**
 * Alias for constantTimeCompare for explicit naming.
 */
export const timingSafeCompare = constantTimeCompare;

/**
 * Safely verifies a candidate OTP against a stored HMAC-SHA256 hash.
 * Executes comparison in constant time and returns false safely on any malformed inputs.
 *
 * @param candidateOtp - The candidate OTP code provided by the user.
 * @param expectedHash - The stored 64-character hex hash.
 * @param secret - Optional dedicated authentication secret.
 * @param context - Optional identifier context (e.g. user email) used during hashing.
 * @returns True if candidate OTP matches the expected hash, false otherwise.
 */
export function verifyOtp(
  candidateOtp: unknown,
  expectedHash: unknown,
  secret?: string,
  context?: string,
): boolean {
  if (
    typeof candidateOtp !== "string" ||
    typeof expectedHash !== "string" ||
    !/^\d{6}$/.test(candidateOtp.trim())
  ) {
    return false;
  }

  const normalizedExpected = expectedHash.trim().toLowerCase();
  if (normalizedExpected.length === 0) {
    return false;
  }

  try {
    const candidateHash = hashOtp(candidateOtp.trim(), secret, context);
    return constantTimeCompare(candidateHash, normalizedExpected);
  } catch {
    return false;
  }
}

/**
 * Generates a cryptographically secure random session bearer token.
 * Uses crypto.randomBytes to ensure a minimum of 256 bits (32 bytes) of cryptographic entropy.
 * Returns an opaque lowercase hexadecimal string (64 characters) suitable for HTTP Authorization Bearer headers.
 * Never logs or persists the raw session token.
 *
 * @param bytes - The number of random bytes (default: 32, minimum: 32).
 * @returns 64-character (or bytes * 2) hexadecimal string.
 */
export function generateSessionToken(bytes: number = 32): string {
  if (typeof bytes !== "number" || bytes < 32 || !Number.isInteger(bytes)) {
    throw new Error(
      "Session token entropy requires at least 32 random bytes (256 bits).",
    );
  }
  return crypto.randomBytes(bytes).toString("hex");
}

/**
 * Computes a deterministic SHA-256 hash of an opaque bearer session token.
 * Produces a 64-character lowercase hexadecimal digest for safe database storage
 * and index lookups (token_hash).
 * Never logs or exposes raw tokens in error messages.
 *
 * @param token - The raw bearer session token.
 * @returns 64-character lowercase hexadecimal hash.
 */
export function hashSessionToken(token: string): string {
  if (typeof token !== "string" || token.trim().length === 0) {
    throw new Error("Invalid session token: token must be a non-empty string.");
  }

  return crypto
    .createHash("sha256")
    .update(token.trim())
    .digest("hex");
}

