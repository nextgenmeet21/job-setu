import { z } from "zod";

/**
 * Normalizes and validates candidate email address:
 * - Trims whitespace
 * - Validates standard RFC 5322 format
 * - Enforces minimum 1 and maximum 255 characters
 * - Converts to lowercase for consistent case-insensitive database lookups
 */
export const emailSchema = z
  .string({
    error: "Email is required",
  })
  .trim()
  .min(1, "Email cannot be empty")
  .max(255, "Email cannot exceed 255 characters")
  .email("Invalid email format")
  .transform((val) => val.toLowerCase());

/**
 * Validates 6-digit numeric OTP code:
 * - Trims whitespace
 * - Must be exactly 6 numeric digits (000000 - 999999)
 */
export const otpSchema = z
  .string({
    error: "OTP is required",
  })
  .trim()
  .regex(/^\d{6}$/, "OTP must be exactly 6 numeric digits");

/**
 * Supported client platforms: web, android, ios
 */
export const platformEnum = z.enum(["web", "android", "ios"], {
  error: "Platform must be one of: web, android, ios",
});
export type PlatformType = z.infer<typeof platformEnum>;

/**
 * Validates client device name:
 * - Trims whitespace
 * - Length: 1 to 100 characters
 */
export const deviceNameSchema = z
  .string({
    error: "Device name is required",
  })
  .trim()
  .min(1, "Device name cannot be empty")
  .max(100, "Device name cannot exceed 100 characters");

/**
 * Reusable device details schema for session and token management
 */
export const deviceDetailsSchema = z.object({
  device_name: deviceNameSchema,
  platform: platformEnum,
});
export type DeviceDetailsInput = z.infer<typeof deviceDetailsSchema>;

/**
 * Normalizes device properties from request payloads, supporting camelCase aliases.
 */
function normalizeDevicePayload(raw: unknown): unknown {
  if (typeof raw !== "object" || raw === null) return raw;
  const obj = { ...(raw as Record<string, unknown>) };
  if (!obj.device_name && typeof obj.deviceName === "string") {
    obj.device_name = obj.deviceName;
  }
  return obj;
}

/**
 * Schema for POST /api/v1/auth/email/request-otp
 */
export const requestOtpSchema = z.object({
  email: emailSchema,
});
export type RequestOtpInput = z.infer<typeof requestOtpSchema>;

/**
 * Schema for POST /api/v1/auth/email/verify-otp
 */
export const verifyOtpSchema = z.preprocess(
  normalizeDevicePayload,
  z.object({
    email: emailSchema,
    otp: otpSchema,
    device_name: deviceNameSchema,
    platform: platformEnum,
  }),
);
export type VerifyOtpInput = z.infer<typeof verifyOtpSchema>;

/**
 * Schema for DELETE /api/v1/me
 * Requires explicit confirmation payload { "confirm": true }.
 */
export const deleteAccountSchema = z.object({
  confirm: z.literal(true, {
    message: "You must explicitly confirm account deletion by setting confirm to true.",
  }),
});
export type DeleteAccountInput = z.infer<typeof deleteAccountSchema>;

/**
 * Schema for POST /api/v1/auth/google
 */
export const googleAuthSchema = z.preprocess(
  (raw: unknown) => {
    if (typeof raw !== "object" || raw === null) return raw;
    const obj = { ...(raw as Record<string, unknown>) };
    if (!obj.id_token && typeof obj.idToken === "string") {
      obj.id_token = obj.idToken;
    }
    if (!obj.device_name && typeof obj.deviceName === "string") {
      obj.device_name = obj.deviceName;
    }
    return obj;
  },
  z.object({
    id_token: z
      .string({
        error: "Google ID token is required",
      })
      .trim()
      .min(1, "Google ID token cannot be empty"),
    device_name: deviceNameSchema,
    platform: platformEnum,
  }),
);
export type GoogleAuthInput = z.infer<typeof googleAuthSchema>;

/**
 * Schema for POST /api/v1/auth/apple
 *
 * TRUST BOUNDARY & SECURITY NOTE (SEC-04):
 * The client may optionally submit profile metadata (e.g., user.name, user.email) during
 * first-time Apple authorization. However, the downstream authentication controller
 * MUST derive candidate identity and trusted email EXCLUSIVELY from cryptographically
 * verified Apple Identity Token claims (validated against Apple's official JWKS public keys).
 * Client-submitted email or profile fields must NEVER be blindly trusted as verified identity.
 */
export const appleAuthSchema = z.preprocess(
  (raw: unknown) => {
    if (typeof raw !== "object" || raw === null) return raw;
    const obj = { ...(raw as Record<string, unknown>) };

    // Resolve nested user object from Apple native SDK payload if present
    const userObj =
      typeof obj.user === "object" && obj.user !== null
        ? (obj.user as Record<string, unknown>)
        : undefined;

    const userNameObj =
      userObj && typeof userObj.name === "object" && userObj.name !== null
        ? (userObj.name as Record<string, unknown>)
        : undefined;

    // Token alias resolution
    if (!obj.identity_token) {
      if (typeof obj.identityToken === "string") {
        obj.identity_token = obj.identityToken;
      } else if (typeof obj.id_token === "string") {
        obj.identity_token = obj.id_token;
      } else if (typeof obj.idToken === "string") {
        obj.identity_token = obj.idToken;
      }
    }

    // Device name alias resolution
    if (!obj.device_name && typeof obj.deviceName === "string") {
      obj.device_name = obj.deviceName;
    }

    // Email resolution: top-level has precedence, fallback to nested user.email
    if (!obj.email && userObj && typeof userObj.email === "string") {
      obj.email = userObj.email;
    }

    // First name resolution: top-level, camelCase, or nested user.name.firstName
    if (!obj.first_name) {
      if (typeof obj.firstName === "string") {
        obj.first_name = obj.firstName;
      } else if (userNameObj && typeof userNameObj.firstName === "string") {
        obj.first_name = userNameObj.firstName;
      }
    }

    // Last name resolution: top-level, camelCase, or nested user.name.lastName
    if (!obj.last_name) {
      if (typeof obj.lastName === "string") {
        obj.last_name = obj.lastName;
      } else if (userNameObj && typeof userNameObj.lastName === "string") {
        obj.last_name = userNameObj.lastName;
      }
    }

    // Full name resolution: top-level, camelCase, or synthesized from first + last
    if (!obj.full_name) {
      if (typeof obj.fullName === "string") {
        obj.full_name = obj.fullName;
      } else if (
        typeof obj.first_name === "string" &&
        obj.first_name.trim().length > 0 &&
        typeof obj.last_name === "string" &&
        obj.last_name.trim().length > 0
      ) {
        obj.full_name = `${obj.first_name.trim()} ${obj.last_name.trim()}`;
      }
    }

    return obj;
  },
  z.object({
    identity_token: z
      .string({
        error: "Apple identity token is required",
      })
      .trim()
      .min(1, "Apple identity token cannot be empty"),
    device_name: deviceNameSchema,
    platform: platformEnum,
    email: emailSchema.optional(),
    first_name: z.string().trim().max(100).optional(),
    last_name: z.string().trim().max(100).optional(),
    full_name: z.string().trim().max(200).optional(),
  }),
);
export type AppleAuthInput = z.infer<typeof appleAuthSchema>;

// Aliases for compatibility
export const requestEmailOtpSchema = requestOtpSchema;
export const verifyEmailOtpSchema = verifyOtpSchema;
