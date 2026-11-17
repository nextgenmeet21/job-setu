import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),
  PORT: z
    .string()
    .default("5000")
    .transform((val) => Number.parseInt(val, 10))
    .refine((val) => !Number.isNaN(val) && val > 0 && val <= 65535, {
      message: "PORT must be a valid port number (1-65535)",
    }),
  MONGODB_URI: z
    .string()
    .min(1, "MONGODB_URI is required for database connection"),
  RATE_LIMIT_SECRET: z
    .string()
    .min(16, "RATE_LIMIT_SECRET must be at least 16 characters long"),
  WEB_ORIGIN: z.string().default("http://localhost:3000"),
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace"])
    .default("info"),
});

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

  // Enforce 32+ char rate limit secret in production
  if (
    result.data.NODE_ENV === "production" &&
    result.data.RATE_LIMIT_SECRET.length < 32
  ) {
    throw new Error(
      "[CRITICAL] RATE_LIMIT_SECRET must be at least 32 characters in production",
    );
  }

  return result.data;
}
