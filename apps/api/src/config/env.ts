import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),
  PORT: z
    .union([z.string(), z.number()])
    .default("5000")
    .transform((val) => {
      if (typeof val === "number") return val;
      const parsed = Number.parseInt(val, 10);
      return Number.isNaN(parsed) ? 0 : parsed;
    })
    .refine((val) => val > 0 && val <= 65535, {
      message: "PORT must be a valid port number (1-65535)",
    }),
  MONGODB_URI: z
    .string({
      error: "MONGODB_URI is required for database connection",
    })
    .min(1, "MONGODB_URI is required for database connection"),
  RATE_LIMIT_SECRET: z
    .string({
      error: "RATE_LIMIT_SECRET is required (minimum 32 characters)",
    })
    .min(32, "RATE_LIMIT_SECRET must be at least 32 characters long"),
  WEB_ORIGIN: z.string().default("http://localhost:3000"),
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace"])
    .default("info"),
  LOG_FORMAT: z
    .enum(["pretty", "json"])
    .default("pretty"),

  // Authentication & JWT
  JWT_SECRET: z
    .string({
      error: "JWT_SECRET is required for token signing and verification",
    })
    .min(32, "JWT_SECRET must be at least 32 characters long"),
  JWT_EXPIRES_IN: z
    .string()
    .default("7d")
    .transform((val) => (val.trim() === "" ? "7d" : val.trim()))
    .refine(
      (val) => /^(\d+([smhdwy]))+$/i.test(val) || /^\d+$/.test(val),
      {
        message:
          'JWT_EXPIRES_IN must be a valid duration string (e.g., "7d", "24h", "60m") or number of seconds',
      },
    ),
  ADMIN_JWT_SECRET: z
    .string()
    .optional()
    .transform((val) => (val && val.trim().length > 0 ? val.trim() : undefined))
    .refine((val) => val === undefined || val.length >= 32, {
      message: "ADMIN_JWT_SECRET must be at least 32 characters long",
    }),
  OTP_HMAC_SECRET: z
    .string()
    .optional()
    .transform((val) => (val && val.trim().length > 0 ? val.trim() : undefined))
    .refine((val) => val === undefined || val.length >= 32, {
      message: "OTP_HMAC_SECRET must be at least 32 characters long",
    }),

  // Internal Cron & Background Workers
  CRON_SECRET: z
    .string()
    .optional()
    .transform((val) => (val && val.trim().length > 0 ? val.trim() : undefined))
    .refine((val) => val === undefined || val.length >= 32, {
      message: "CRON_SECRET must be at least 32 characters long",
    }),

  // Email Delivery (SMTP)
  SMTP_HOST: z
    .string()
    .default("")
    .transform((val) => val.trim()),
  SMTP_PORT: z
    .union([z.string(), z.number()])
    .default("587")
    .transform((val) => {
      if (typeof val === "number") return val;
      const trimmed = val.trim();
      return trimmed === "" ? 587 : Number.parseInt(trimmed, 10);
    })
    .refine((val) => !Number.isNaN(val) && val > 0 && val <= 65535, {
      message: "SMTP_PORT must be a valid port number (1-65535)",
    }),
  SMTP_USER: z
    .string()
    .default("")
    .transform((val) => val.trim()),
  SMTP_PASS: z.string().default(""),
  SMTP_FROM: z
    .string()
    .default("")
    .transform((val) => val.trim()),

  // Google OAuth Client IDs (Optional in dev/test, validated on demand during Google login)
  GOOGLE_CLIENT_ID_WEB: z
    .string()
    .optional()
    .transform((val) => (val && val.trim().length > 0 ? val.trim() : undefined)),
  GOOGLE_CLIENT_ID_ANDROID: z
    .string()
    .optional()
    .transform((val) => (val && val.trim().length > 0 ? val.trim() : undefined)),
  GOOGLE_CLIENT_ID_IOS: z
    .string()
    .optional()
    .transform((val) => (val && val.trim().length > 0 ? val.trim() : undefined)),

  // Apple OAuth Client IDs (Optional in dev/test, validated on demand during Apple login)
  APPLE_CLIENT_ID_WEB: z
    .string()
    .optional()
    .transform((val) => (val && val.trim().length > 0 ? val.trim() : undefined)),
  APPLE_CLIENT_ID_IOS: z
    .string()
    .optional()
    .transform((val) => (val && val.trim().length > 0 ? val.trim() : undefined)),

  // File Storage (Optional - Private Vercel Blob)
  BLOB_READ_WRITE_TOKEN: z
    .string()
    .optional()
    .transform((val) => (val && val.trim().length > 0 ? val.trim() : undefined)),

  // Storage Cleanup & Administrative Alert Email (Optional, defaults to SMTP_FROM)
  ADMIN_ALERT_EMAIL: z
    .string()
    .optional()
    .transform((val) => (val && val.trim().length > 0 ? val.trim() : undefined)),

  // Database Maintenance Safeguards (Approved non-production host allowlists)
  DB_INDEX_ALLOWED_NON_PROD_HOSTS: z
    .string()
    .optional()
    .transform((val) => (val && val.trim().length > 0 ? val.trim() : undefined)),
  DB_SEED_ALLOWED_NON_PROD_HOSTS: z
    .string()
    .optional()
    .transform((val) => (val && val.trim().length > 0 ? val.trim() : undefined)),

  // Platform Runtime Indicators (Injected by Vercel platform)
  VERCEL: z
    .union([z.string(), z.boolean()])
    .optional(),
  VERCEL_EXECUTION_ID: z
    .string()
    .optional(),
});

export interface AppleClientConfig {
  web?: string;
  ios?: string;
}

export function getAppleClientConfig(
  source: Record<string, unknown> = process.env,
): AppleClientConfig {
  return {
    web:
      typeof source.APPLE_CLIENT_ID_WEB === "string" &&
      source.APPLE_CLIENT_ID_WEB.trim().length > 0
        ? source.APPLE_CLIENT_ID_WEB.trim()
        : undefined,
    ios:
      typeof source.APPLE_CLIENT_ID_IOS === "string" &&
      source.APPLE_CLIENT_ID_IOS.trim().length > 0
        ? source.APPLE_CLIENT_ID_IOS.trim()
        : undefined,
  };
}

export interface GoogleClientConfig {
  web?: string;
  android?: string;
  ios?: string;
}

export function getGoogleClientConfig(
  source: Record<string, unknown> = process.env,
): GoogleClientConfig {
  return {
    web:
      typeof source.GOOGLE_CLIENT_ID_WEB === "string" &&
      source.GOOGLE_CLIENT_ID_WEB.trim().length > 0
        ? source.GOOGLE_CLIENT_ID_WEB.trim()
        : undefined,
    android:
      typeof source.GOOGLE_CLIENT_ID_ANDROID === "string" &&
      source.GOOGLE_CLIENT_ID_ANDROID.trim().length > 0
        ? source.GOOGLE_CLIENT_ID_ANDROID.trim()
        : undefined,
    ios:
      typeof source.GOOGLE_CLIENT_ID_IOS === "string" &&
      source.GOOGLE_CLIENT_ID_IOS.trim().length > 0
        ? source.GOOGLE_CLIENT_ID_IOS.trim()
        : undefined,
  };
}

export type EnvConfig = z.infer<typeof envSchema>;

export function validateEnv(customEnv?: Record<string, unknown>): EnvConfig {
  const source = customEnv ?? process.env;
  const result = envSchema.safeParse(source);

  if (!result.success) {
    const issues = result.error.issues ?? [];
    const errorDetails = issues
      .map((err) => `  - ${err.path.join(".")}: ${err.message}`)
      .join("\n");
    throw new Error(
      `[CRITICAL] Environment variable validation failed:\n${errorDetails}`,
    );
  }

  const data = result.data;

  // Cryptographic isolation check: candidate, admin, OTP, rate-limit, and cron secrets must never be identical
  const secretEntries: [string, string | undefined][] = [
    ["JWT_SECRET", data.JWT_SECRET],
    ["ADMIN_JWT_SECRET", data.ADMIN_JWT_SECRET],
    ["OTP_HMAC_SECRET", data.OTP_HMAC_SECRET],
    ["RATE_LIMIT_SECRET", data.RATE_LIMIT_SECRET],
    ["CRON_SECRET", data.CRON_SECRET],
  ];

  for (let i = 0; i < secretEntries.length; i++) {
    for (let j = i + 1; j < secretEntries.length; j++) {
      const [nameA, valA] = secretEntries[i];
      const [nameB, valB] = secretEntries[j];
      if (valA && valB && valA === valB) {
        throw new Error(
          `[CRITICAL] ${nameA} and ${nameB} must be distinct to ensure cryptographic isolation`,
        );
      }
    }
  }

  // Enforce production security and service requirements
  if (data.NODE_ENV === "production") {
    const prodErrors: string[] = [];

    if (data.RATE_LIMIT_SECRET.length < 32) {
      prodErrors.push(
        "RATE_LIMIT_SECRET must be at least 32 characters in production",
      );
    }

    if (data.JWT_SECRET.length < 32) {
      prodErrors.push(
        "JWT_SECRET must be at least 32 characters in production",
      );
    }

    if (!data.ADMIN_JWT_SECRET || data.ADMIN_JWT_SECRET.length < 32) {
      prodErrors.push(
        "ADMIN_JWT_SECRET is required and must be at least 32 characters in production",
      );
    }

    if (!data.OTP_HMAC_SECRET || data.OTP_HMAC_SECRET.length < 32) {
      prodErrors.push(
        "OTP_HMAC_SECRET is required and must be at least 32 characters in production",
      );
    }

    if (!data.CRON_SECRET || data.CRON_SECRET.length < 32) {
      prodErrors.push(
        "CRON_SECRET is required and must be at least 32 characters in production",
      );
    }

    if (!data.SMTP_HOST) {
      prodErrors.push("SMTP_HOST is required in production");
    }

    if (!data.SMTP_USER) {
      prodErrors.push("SMTP_USER is required in production");
    }

    if (!data.SMTP_PASS || data.SMTP_PASS.trim().length === 0) {
      prodErrors.push("SMTP_PASS is required in production");
    }

    if (!data.SMTP_FROM) {
      prodErrors.push("SMTP_FROM is required in production");
    }

    if (prodErrors.length > 0) {
      const details = prodErrors.map((err) => `  - ${err}`).join("\n");
      throw new Error(
        `[CRITICAL] Production environment configuration failed:\n${details}`,
      );
    }
  }

  return data;
}
