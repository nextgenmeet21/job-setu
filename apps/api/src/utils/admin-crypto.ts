import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { timingSafeCompare } from "./auth-crypto.js";

/**
 * Standard RFC 4648 Base32 alphabet.
 */
const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

/**
 * Encodes a Buffer to a base32 string without padding.
 */
export function base32Encode(buffer: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = "";

  for (let i = 0; i < buffer.length; i++) {
    value = (value << 8) | buffer[i];
    bits += 8;

    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }

  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }

  return output;
}

/**
 * Decodes an RFC 4648 Base32 string to a Buffer.
 * Strips whitespace, hyphens, and padding characters before decoding.
 */
export function base32Decode(base32String: string): Buffer {
  const cleanInput = base32String
    .toUpperCase()
    .replace(/[\s\-=]/g, "");

  if (cleanInput.length === 0) {
    return Buffer.alloc(0);
  }

  let bits = 0;
  let value = 0;
  const bytes: number[] = [];

  for (let i = 0; i < cleanInput.length; i++) {
    const char = cleanInput[i];
    const index = BASE32_ALPHABET.indexOf(char);
    if (index === -1) {
      throw new Error(`Invalid Base32 character: '${char}'`);
    }

    value = (value << 5) | index;
    bits += 5;

    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }

  return Buffer.from(bytes);
}

/**
 * Generates a cryptographically secure random Base32 secret for TOTP 2FA.
 * Default is 20 random bytes (160 bits) resulting in a 32-character Base32 string.
 */
export function generateTotpSecret(bytes: number = 20): string {
  if (bytes < 16) {
    throw new Error("TOTP secret entropy must be at least 16 bytes (128 bits).");
  }
  const randomBytes = crypto.randomBytes(bytes);
  return base32Encode(randomBytes);
}

/**
 * Computes a standard RFC 6238 TOTP code for a given secret and counter/timestamp.
 *
 * @param secret - RFC 4648 Base32 encoded secret.
 * @param time - Date object or UNIX timestamp in milliseconds (defaults to Date.now()).
 * @param stepSeconds - Time step in seconds (RFC 6238 default: 30).
 * @param digits - Code length (RFC 6238 default: 6).
 */
export function generateTotpCode(
  secret: string,
  time: Date | number = Date.now(),
  stepSeconds: number = 30,
  digits: number = 6,
): string {
  if (typeof secret !== "string" || secret.trim().length === 0) {
    throw new Error("A valid Base32 secret is required to generate a TOTP code.");
  }

  const timestampMs = typeof time === "number" ? time : time.getTime();
  const counter = Math.floor(timestampMs / 1000 / stepSeconds);

  // Convert counter to 8-byte big-endian buffer
  const counterBuffer = Buffer.alloc(8);
  counterBuffer.writeBigInt64BE(BigInt(counter), 0);

  const secretBuffer = base32Decode(secret);

  // Compute HMAC-SHA1
  const hmac = crypto
    .createHmac("sha1", secretBuffer)
    .update(counterBuffer)
    .digest();

  // Dynamic truncation (RFC 4226 / RFC 6238)
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);

  const otp = binary % 10 ** digits;
  return otp.toString().padStart(digits, "0");
}

/**
 * Verifies a candidate 6-digit TOTP code against a Base32 secret with time window tolerance.
 * Window tolerance allows ±windowSteps time steps to accommodate client clock drift.
 *
 * @param candidateCode - 6-digit string provided by the user.
 * @param secret - RFC 4648 Base32 encoded secret.
 * @param windowSteps - Number of 30-second steps to check backward and forward (default: 1 step = ±30s).
 * @param time - Date or timestamp override for testing.
 */
export function verifyTotpCode(
  candidateCode: unknown,
  secret: string,
  windowSteps: number = 1,
  time: Date | number = Date.now(),
): boolean {
  if (
    typeof candidateCode !== "string" ||
    !/^\d{6}$/.test(candidateCode.trim()) ||
    typeof secret !== "string" ||
    secret.trim().length === 0
  ) {
    return false;
  }

  const cleanCode = candidateCode.trim();
  const cleanSecret = secret.trim();
  const baseTimeMs = typeof time === "number" ? time : time.getTime();

  try {
    for (let step = -windowSteps; step <= windowSteps; step++) {
      const stepTimeMs = baseTimeMs + step * 30 * 1000;
      const expectedCode = generateTotpCode(cleanSecret, stepTimeMs);
      if (timingSafeCompare(cleanCode, expectedCode)) {
        return true;
      }
    }
  } catch {
    return false;
  }

  return false;
}

/**
 * Formats a standard otpauth URI compatible with Google Authenticator, Microsoft Authenticator,
 * and 1Password.
 *
 * @param email - The admin user email address.
 * @param secret - The Base32 encoded secret.
 * @param issuer - The application display name (default: "Job Setu").
 */
export function generateTotpUri(
  email: string,
  secret: string,
  issuer: string = "Job Setu",
): string {
  const cleanEmail = email.trim();
  const cleanSecret = secret.trim();
  const cleanIssuer = issuer.trim();

  const label = `${encodeURIComponent(cleanIssuer)}:${encodeURIComponent(cleanEmail)}`;
  const params = new URLSearchParams({
    secret: cleanSecret,
    issuer: cleanIssuer,
    algorithm: "SHA1",
    digits: "6",
    period: "30",
  });

  return `otpauth://totp/${label}?${params.toString()}`;
}

/**
 * Hashes a plaintext password using bcrypt with 12 salt rounds.
 *
 * @param password - Plaintext password.
 * @returns Bcrypt hash string.
 */
export async function hashPassword(password: string): Promise<string> {
  if (typeof password !== "string" || password.length === 0) {
    throw new Error("Password must be a non-empty string.");
  }
  return bcrypt.hash(password, 12);
}

/**
 * Verifies a plaintext password against a stored bcrypt hash in constant time.
 * Returns false safely if either input is invalid without throwing.
 *
 * @param password - Plaintext password candidate.
 * @param hash - Stored bcrypt hash.
 * @returns True if password matches hash, false otherwise.
 */
export async function verifyPassword(
  password: unknown,
  hash: unknown,
): Promise<boolean> {
  if (
    typeof password !== "string" ||
    typeof hash !== "string" ||
    password.length === 0 ||
    hash.length === 0
  ) {
    return false;
  }

  try {
    return await bcrypt.compare(password, hash);
  } catch {
    return false;
  }
}
