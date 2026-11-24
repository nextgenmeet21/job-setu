/**
 * JOB SETU — Email Service Types & Error Classes
 */

/**
 * Base error class for all email-related failures.
 */
export class EmailError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "EmailError";
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/**
 * Thrown when required SMTP configuration is missing or malformed.
 * Never exposes passwords or sensitive credentials in error messages or properties.
 */
export class EmailConfigurationError extends EmailError {
  public readonly missingFields: readonly string[];

  constructor(message: string, missingFields: readonly string[] = []) {
    super(message);
    this.name = "EmailConfigurationError";
    this.missingFields = missingFields;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/**
 * Thrown when recipient email or OTP format validation fails.
 * Never includes raw OTP values in error messages.
 */
export class EmailValidationError extends EmailError {
  constructor(message: string) {
    super(message);
    this.name = "EmailValidationError";
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/**
 * Thrown when email transport or delivery fails (e.g. connection refused, auth failure, rejected recipient).
 * Never exposes credentials or OTP values in error details.
 */
export class EmailDeliveryError extends EmailError {
  public readonly code?: string;
  public readonly responseCode?: number;

  constructor(
    message: string,
    options?: { code?: string; responseCode?: number; cause?: unknown },
  ) {
    super(message, options?.cause ? { cause: options.cause } : undefined);
    this.name = "EmailDeliveryError";
    this.code = options?.code;
    this.responseCode = options?.responseCode;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/**
 * Validated SMTP connection configuration.
 */
export interface SmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
  pool?: boolean;
  maxConnections?: number;
  maxMessages?: number;
  connectionTimeout?: number;
  greetingTimeout?: number;
  socketTimeout?: number;
  tls?: {
    minVersion?: string;
    rejectUnauthorized?: boolean;
  };
}

/**
 * Rendered email content for both HTML and plain-text formats.
 */
export interface EmailTemplateResult {
  subject: string;
  html: string;
  text: string;
}

/**
 * Result returned upon successful email dispatch to the mail server.
 */
export interface SendEmailResult {
  success: boolean;
  messageId: string;
  accepted: string[];
  rejected: string[];
}

/**
 * Options for sending general transactional emails.
 */
export interface SendEmailOptions {
  to: string;
  subject: string;
  html: string;
  text: string;
  from?: string;
  headers?: Record<string, string>;
}

/**
 * Public interface for email delivery service.
 */
export interface EmailService {
  sendOtpEmail(email: string, otp: string): Promise<SendEmailResult>;
  sendEmail(options: SendEmailOptions): Promise<SendEmailResult>;
}
