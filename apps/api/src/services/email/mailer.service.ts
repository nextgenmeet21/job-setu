import type { SentMessageInfo, Transporter } from "nodemailer";
import { logger } from "../../utils/logger.js";
import { emailSchema } from "../../validators/auth.validator.js";
import {
  EmailConfigurationError,
  EmailDeliveryError,
  EmailError,
  EmailValidationError,
} from "./email.types.js";
import type {
  EmailService,
  SendEmailOptions,
  SendEmailResult,
  SmtpConfig,
} from "./email.types.js";
import { renderOtpEmail } from "./email-template.js";
import { getTransporter, resolveSmtpConfig } from "./smtp-transport.js";

/**
 * Maps transport or network errors to typed EmailError subclasses.
 * Strictly sanitizes error messages so credentials or OTP values are never exposed.
 */
export function mapTransportError(error: unknown): EmailError {
  if (error instanceof EmailError) {
    return error;
  }

  const err = error as {
    code?: string;
    responseCode?: number;
    message?: string;
  };

  const code = typeof err?.code === "string" ? err.code : undefined;
  const responseCode =
    typeof err?.responseCode === "number" ? err.responseCode : undefined;

  // Authentication failure: EAUTH, response code 535, or invalid auth credentials
  if (code === "EAUTH" || responseCode === 535) {
    return new EmailDeliveryError(
      "SMTP authentication failed: Invalid credentials or rejected by server",
      { code: "EAUTH", responseCode, cause: error },
    );
  }

  // Network / Connection failure: ECONNREFUSED, ETIMEDOUT, ENOTFOUND, ESOCKETTIMEDOUT
  if (
    code === "ECONNREFUSED" ||
    code === "ETIMEDOUT" ||
    code === "ENOTFOUND" ||
    code === "ESOCKETTIMEDOUT" ||
    code === "ECONNRESET"
  ) {
    return new EmailDeliveryError(
      `SMTP connection failed: Unable to connect to mail host (${code})`,
      { code, responseCode, cause: error },
    );
  }

  // Generic transport failure: sanitize message to prevent credential leakage
  const rawMsg = typeof err?.message === "string" ? err.message : "Unknown transport error";
  const sanitizedMsg = rawMsg
    .replace(/password=[^\s&]+/gi, "password=[REDACTED]")
    .replace(/auth:\s*\{[^}]*\}/gi, "auth: [REDACTED]");

  return new EmailDeliveryError(`Email delivery failed: ${sanitizedMsg}`, {
    code,
    responseCode,
    cause: error,
  });
}

/**
 * Reusable SMTP email delivery service for JOB SETU.
 */
export class MailerService implements EmailService {
  private customTransporter?: Transporter;
  private customConfig?: Partial<SmtpConfig>;

  constructor(options?: {
    transporter?: Transporter;
    config?: Partial<SmtpConfig>;
  }) {
    this.customTransporter = options?.transporter;
    this.customConfig = options?.config;
  }

  /**
   * Resolves the active transporter and the sender 'from' address.
   */
  private resolveTransport(): { transporter: Transporter; from: string } {
    if (this.customTransporter) {
      const from = this.customConfig?.from || process.env.SMTP_FROM || "";
      if (!from || from.trim().length === 0) {
        throw new EmailConfigurationError(
          "SMTP configuration is incomplete: missing required field: [SMTP_FROM]",
          ["SMTP_FROM"],
        );
      }
      return { transporter: this.customTransporter, from: from.trim() };
    }

    const config = resolveSmtpConfig(this.customConfig);
    const transporter = getTransporter(this.customConfig);
    return { transporter, from: config.from };
  }

  /**
   * Sends a 6-digit numeric OTP verification email to the specified candidate address.
   *
   * Security & Design Requirements:
   * - Recipient email normalized and validated against RFC 5322 rules.
   * - OTP format strictly validated; never echoed or leaked in error messages.
   * - OTP is never stored in plaintext or passed to application logs.
   * - Responsive HTML email template + accessible plain-text alternative.
   * - Explicit 10-minute validity notice and delivery disclaimer included.
   * - Reusable pooled SMTP connection.
   *
   * @param email - Target candidate email address.
   * @param otp - Exactly 6 numeric digits.
   * @returns SendEmailResult upon successful mail transfer agent dispatch.
   */
  public async sendOtpEmail(email: string, otp: string): Promise<SendEmailResult> {
    // 1. Validate recipient email format
    const emailResult = emailSchema.safeParse(email);
    if (!emailResult.success) {
      throw new EmailValidationError(
        "Invalid email recipient: format must be a valid email address",
      );
    }
    const normalizedEmail = emailResult.data;

    // 2. Render templates and validate OTP (renderOtpEmail enforces 6-digit numeric pattern)
    const { subject, html, text } = renderOtpEmail(otp);

    // 3. Resolve transporter and sender address
    const { transporter, from } = this.resolveTransport();

    // 4. Dispatch email via SMTP transport
    try {
      const info: SentMessageInfo = await transporter.sendMail({
        from,
        to: normalizedEmail,
        subject,
        html,
        text,
        headers: {
          "X-Entity-Ref-ID": `otp-${Date.now()}`,
          "X-Priority": "1",
        },
      });

      // Verify recipient acceptance
      const rejected: string[] = Array.isArray(info?.rejected) ? info.rejected : [];
      if (rejected.length > 0) {
        const isTargetRejected = rejected.some(
          (addr) =>
            typeof addr === "string" &&
            addr.toLowerCase().includes(normalizedEmail.toLowerCase()),
        );
        if (isTargetRejected) {
          throw new EmailDeliveryError(
            "Recipient email address was rejected by the mail server",
            { code: "RECIPIENT_REJECTED" },
          );
        }
      }

      const messageId =
        typeof info?.messageId === "string" ? info.messageId : `msg-${Date.now()}`;
      const accepted: string[] = Array.isArray(info?.accepted)
        ? info.accepted
        : [normalizedEmail];

      // Redacted logging: record messageId and acceptance, never the OTP or secrets
      logger.info(
        {
          context: "MAIL",
          messageId,
          acceptedCount: accepted.length,
        },
        "OTP email dispatched successfully to mail transfer agent",
      );

      return {
        success: true,
        messageId,
        accepted,
        rejected,
      };
    } catch (error) {
      const mappedError = mapTransportError(error);

      // Safe error logging: never log OTP, credentials, or recipient PII
      logger.error(
        {
          context: "MAIL",
          errorName: mappedError.name,
          errorCode: (mappedError as EmailDeliveryError).code,
          errorMessage: mappedError.message,
        },
        "Failed to deliver OTP email",
      );

      throw mappedError;
    }
  }

  /**
   * Sends general transactional emails (e.g. alerts, notifications).
   *
   * @param options - SendEmailOptions with to, subject, html, text.
   * @returns SendEmailResult upon successful dispatch.
   */
  public async sendEmail(options: SendEmailOptions): Promise<SendEmailResult> {
    const emailResult = emailSchema.safeParse(options.to);
    if (!emailResult.success) {
      throw new EmailValidationError(
        "Invalid email recipient: format must be a valid email address",
      );
    }
    const normalizedEmail = emailResult.data;

    const { transporter, from } = this.resolveTransport();
    const effectiveFrom = options.from || from;

    try {
      const info: SentMessageInfo = await transporter.sendMail({
        from: effectiveFrom,
        to: normalizedEmail,
        subject: options.subject,
        html: options.html,
        text: options.text,
        headers: options.headers,
      });

      const rejected: string[] = Array.isArray(info?.rejected) ? info.rejected : [];
      if (
        rejected.length > 0 &&
        rejected.some(
          (addr) =>
            typeof addr === "string" &&
            addr.toLowerCase().includes(normalizedEmail.toLowerCase()),
        )
      ) {
        throw new EmailDeliveryError(
          "Recipient email address was rejected by the mail server",
          { code: "RECIPIENT_REJECTED" },
        );
      }

      const messageId =
        typeof info?.messageId === "string" ? info.messageId : `msg-${Date.now()}`;
      const accepted: string[] = Array.isArray(info?.accepted)
        ? info.accepted
        : [normalizedEmail];

      return {
        success: true,
        messageId,
        accepted,
        rejected,
      };
    } catch (error) {
      const mapped = mapTransportError(error);
      logger.error(
        {
          context: "MAIL",
          errorName: mapped.name,
          errorCode: (mapped as EmailDeliveryError).code,
          errorMessage: mapped.message,
        },
        "Email delivery failure",
      );
      throw mapped;
    }
  }
}

/**
 * Singleton MailerService instance for application-wide email dispatch.
 */
export const mailerService = new MailerService();
