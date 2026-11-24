import nodemailer from "nodemailer";
import type { Transporter, TransportOptions } from "nodemailer";
import { EmailConfigurationError } from "./email.types.js";
import type { SmtpConfig } from "./email.types.js";

/**
 * Resolves and validates SMTP configuration from environment variables or custom overrides.
 *
 * Requirements:
 * - Uses SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, and SMTP_FROM.
 * - Resolves secure (TLS): port 465 is implicit TLS (secure: true); other ports use STARTTLS (secure: false).
 * - Never logs or exposes password/credentials.
 * - Missing or invalid required fields throw EmailConfigurationError.
 *
 * @param customConfig - Optional configuration overrides.
 * @returns Fully validated SmtpConfig.
 */
export function resolveSmtpConfig(customConfig?: Partial<SmtpConfig>): SmtpConfig {
  const host = (customConfig?.host ?? process.env.SMTP_HOST ?? "").trim();
  const rawPort = customConfig?.port ?? process.env.SMTP_PORT ?? "587";
  const port =
    typeof rawPort === "number" ? rawPort : Number.parseInt(String(rawPort).trim(), 10);
  const user = (customConfig?.user ?? process.env.SMTP_USER ?? "").trim();
  const pass = customConfig?.pass ?? process.env.SMTP_PASS ?? "";
  const from = (customConfig?.from ?? process.env.SMTP_FROM ?? "").trim();

  const missingFields: string[] = [];
  if (!host) missingFields.push("SMTP_HOST");
  if (Number.isNaN(port) || port <= 0 || port > 65535) missingFields.push("SMTP_PORT");
  if (!user) missingFields.push("SMTP_USER");
  if (!pass || pass.trim().length === 0) missingFields.push("SMTP_PASS");
  if (!from) missingFields.push("SMTP_FROM");

  if (missingFields.length > 0) {
    throw new EmailConfigurationError(
      `SMTP configuration is incomplete: missing or invalid required fields: [${missingFields.join(", ")}]`,
      missingFields,
    );
  }

  // Port 465 uses SSL/TLS. Ports 587, 2525, etc. use STARTTLS (secure: false).
  const secure = customConfig?.secure !== undefined ? customConfig.secure : port === 465;

  return {
    host,
    port,
    secure,
    user,
    pass,
    from,
    pool: customConfig?.pool ?? true,
    maxConnections: customConfig?.maxConnections ?? 5,
    maxMessages: customConfig?.maxMessages ?? 100,
    connectionTimeout: customConfig?.connectionTimeout ?? 10000,
    greetingTimeout: customConfig?.greetingTimeout ?? 10000,
    socketTimeout: customConfig?.socketTimeout ?? 15000,
    tls: {
      minVersion: "TLSv1.2",
      ...(customConfig?.tls ?? {}),
    },
  };
}

/**
 * Creates a configured Nodemailer Transporter instance with pooled SMTP connection reuse.
 *
 * @param config - Validated SmtpConfig.
 * @returns Configured Transporter instance.
 */
export function createSmtpTransporter(config: SmtpConfig): Transporter {
  const transportOptions = {
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: {
      user: config.user,
      pass: config.pass,
    },
    pool: config.pool ?? true,
    maxConnections: config.maxConnections ?? 5,
    maxMessages: config.maxMessages ?? 100,
    connectionTimeout: config.connectionTimeout ?? 10000,
    greetingTimeout: config.greetingTimeout ?? 10000,
    socketTimeout: config.socketTimeout ?? 15000,
    tls: config.tls ?? { minVersion: "TLSv1.2" },
  };

  return nodemailer.createTransport(transportOptions as unknown as TransportOptions);
}

/**
 * Cached transporter singleton to avoid creating a new SMTP connection pool for each email.
 */
let cachedTransporter: Transporter | null = null;

/**
 * Retrieves the reusable SMTP transporter.
 * If customConfig is provided, creates and returns a dedicated transporter without polluting the cache.
 * Otherwise, returns the cached singleton transporter (creating lazily if not yet initialized).
 */
export function getTransporter(customConfig?: Partial<SmtpConfig>): Transporter {
  if (customConfig) {
    const validated = resolveSmtpConfig(customConfig);
    return createSmtpTransporter(validated);
  }

  if (!cachedTransporter) {
    const config = resolveSmtpConfig();
    cachedTransporter = createSmtpTransporter(config);
  }

  return cachedTransporter;
}

/**
 * Injects or resets the cached transporter (for testing or custom lifecycle management).
 */
export function setTransporter(transporter: Transporter | null): void {
  cachedTransporter = transporter;
}

/**
 * Closes the active transporter connection pool and cleans up resources.
 */
export async function closeTransporter(): Promise<void> {
  if (cachedTransporter) {
    if (typeof cachedTransporter.close === "function") {
      cachedTransporter.close();
    }
    cachedTransporter = null;
  }
}
