import type { PlatformType } from "../../validators/auth.validator.js";
import type { UserRepository } from "../../repositories/user.repository.js";
import type { SessionRepository } from "../../repositories/session.repository.js";
import type { CandidateProfileRepository } from "../../repositories/candidate-profile.repository.js";
import type { SocialAccountRepository } from "../../repositories/social-account.repository.js";
import type { EmailOtpRepository } from "../../repositories/email-otp.repository.js";
import type { BlobCleanupTaskRepository } from "../../repositories/blob-cleanup-task.repository.js";
import type { ResumeRepository } from "../../repositories/resume.repository.js";
import type { EmailService } from "../email/email.types.js";
import type { StorageService } from "../storage/storage.types.js";
import type { GoogleAuthVerifier } from "./google-auth.verifier.js";
import type { AppleAuthVerifier } from "./apple-auth.verifier.js";

/**
 * Base domain error class for authentication operations.
 */
export class AuthError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "AuthError";
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/**
 * Thrown when an invalid or expired verification code is entered.
 * May include the number of remaining verification attempts.
 */
export class InvalidOtpError extends AuthError {
  public readonly attemptsRemaining?: number;

  constructor(message: string, attemptsRemaining?: number) {
    super(message);
    this.name = "InvalidOtpError";
    this.attemptsRemaining = attemptsRemaining;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/**
 * Thrown when an OTP request is rejected due to active 60-second cooldown.
 */
export class OtpCooldownActiveError extends AuthError {
  public readonly cooldownSecondsRemaining: number;

  constructor(message: string, cooldownSecondsRemaining: number) {
    super(message);
    this.name = "OtpCooldownActiveError";
    this.cooldownSecondsRemaining = cooldownSecondsRemaining;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/**
 * Thrown when the maximum 5 verification attempts are exceeded.
 */
export class MaxOtpAttemptsExceededError extends AuthError {
  constructor(message: string = "Maximum verification attempts exceeded. Code has been invalidated.") {
    super(message);
    this.name = "MaxOtpAttemptsExceededError";
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/**
 * Thrown when the maximum 5 sends per email per hour quota is exceeded.
 */
export class MaxHourlySendsExceededError extends AuthError {
  constructor(message: string = "Maximum 5 OTP dispatches per email per hour exceeded.") {
    super(message);
    this.name = "MaxHourlySendsExceededError";
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/**
 * Thrown when a candidate attempts to restore an account whose 30-day deletion window has expired.
 */
export class AccountRestorationExpiredError extends AuthError {
  public readonly statusCode: number = 403;

  constructor(
    message: string = "Account restoration window has expired. This account has been scheduled for permanent deletion.",
  ) {
    super(message);
    this.name = "AccountRestorationExpiredError";
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/**
 * Thrown when a blocked candidate attempts to authenticate.
 */
export class AccountBlockedError extends AuthError {
  constructor(message: string = "Your account has been deactivated. Please contact support.") {
    super(message);
    this.name = "AccountBlockedError";
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/**
 * Thrown when a soft-deleted candidate attempts to authenticate via social login.
 */
export class AccountSoftDeletedError extends AuthError {
  constructor(
    message: string = "Your account has been deactivated or scheduled for deletion. Please contact support.",
  ) {
    super(message);
    this.name = "AccountSoftDeletedError";
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/**
 * Thrown when Google OAuth client configuration is missing or invalid on the server.
 */
export class GoogleAuthConfigurationError extends AuthError {
  constructor(
    message: string = "Google authentication is not properly configured on this server.",
  ) {
    super(message);
    this.name = "GoogleAuthConfigurationError";
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/**
 * Thrown when a Google ID token is invalid, forged, expired, or has an audience/issuer mismatch.
 */
export class InvalidGoogleTokenError extends AuthError {
  constructor(message: string = "Invalid or expired Google ID token.") {
    super(message);
    this.name = "InvalidGoogleTokenError";
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/**
 * Thrown when Google account email is unverified (email_verified !== true).
 */
export class UnverifiedGoogleEmailError extends AuthError {
  constructor(message: string = "Google account email is not verified.") {
    super(message);
    this.name = "UnverifiedGoogleEmailError";
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/**
 * Thrown when Apple OAuth client configuration is missing or invalid on the server.
 */
export class AppleAuthConfigurationError extends AuthError {
  constructor(
    message: string = "Apple authentication is not properly configured on this server.",
  ) {
    super(message);
    this.name = "AppleAuthConfigurationError";
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/**
 * Thrown when an Apple identity token is invalid, forged, expired, or has an audience/issuer mismatch.
 */
export class InvalidAppleTokenError extends AuthError {
  constructor(message: string = "Invalid or expired Apple identity token.") {
    super(message);
    this.name = "InvalidAppleTokenError";
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/**
 * Thrown when Apple account email is unverified.
 */
export class UnverifiedAppleEmailError extends AuthError {
  constructor(message: string = "Apple account email is not verified.") {
    super(message);
    this.name = "UnverifiedAppleEmailError";
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/**
 * Thrown when Apple identity token lacks email claim during initial registration or account linking.
 */
export class AppleEmailRequiredError extends AuthError {
  constructor(
    message: string = "Email is required for initial Apple account registration.",
  ) {
    super(message);
    this.name = "AppleEmailRequiredError";
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/**
 * Input parameters for Apple authentication.
 */
export interface AppleLoginOptions {
  identity_token: string;
  device_name: string;
  platform: PlatformType;
  email?: string;
  first_name?: string;
  last_name?: string;
  full_name?: string;
}

/**
 * Result returned upon successful candidate Apple authentication and session issuance.
 */
export interface AppleAuthResult {
  token: string;
  user: AuthUser;
  is_new_user: boolean;
  onboarding_completed: boolean;
}

/**
 * Input parameters for Google authentication.
 */
export interface GoogleLoginOptions {
  id_token: string;
  device_name: string;
  platform: PlatformType;
}

/**
 * Result returned upon successful candidate Google authentication and session issuance.
 */
export interface GoogleAuthResult {
  token: string;
  user: AuthUser;
  is_new_user: boolean;
  onboarding_completed: boolean;
}

/**
 * Result returned upon successful OTP request dispatch.
 */
export interface RequestOtpResult {
  success: boolean;
  message: string;
}

/**
 * Sanitized candidate profile payload returned in authentication responses.
 */
export interface AuthUser {
  id: string;
  email: string;
  name: string | null;
  avatar: string | null;
  email_verified_at: Date | null;
  onboarding_step: number;
  onboarding_completed_at: Date | null;
  status: "active" | "blocked";
  last_login_at: Date | null;
  terms_accepted_at: Date | null;
  terms_version: string | null;
  terms_accepted: boolean;
}

/**
 * Result returned upon successful candidate OTP verification and session issuance.
 */
export interface VerifyOtpResult {
  token: string;
  user: AuthUser;
  is_new_user: boolean;
  onboarding_completed: boolean;
}

/**
 * Input parameters for verifying an OTP.
 */
export interface VerifyOtpOptions {
  email: string;
  otp: string;
  device_name: string;
  platform: PlatformType;
}

/**
 * Configurable dependencies for AuthService (supports dependency injection in unit tests).
 */
export interface AuthServiceDependencies {
  userRepo?: UserRepository;
  sessionRepo?: SessionRepository;
  candidateProfileRepo?: CandidateProfileRepository;
  socialAccountRepo?: SocialAccountRepository;
  googleVerifier?: GoogleAuthVerifier;
  appleVerifier?: AppleAuthVerifier;
  emailOtpRepo?: EmailOtpRepository;
  blobCleanupTaskRepo?: BlobCleanupTaskRepository;
  resumeRepo?: ResumeRepository;
  mailer?: EmailService;
  storageService?: StorageService;
  reserveQuota?: (
    email: string,
    options?: { maxSends?: number; windowMs?: number; now?: Date },
  ) => Promise<{
    reserved: boolean;
    reservationId?: string;
    release: () => Promise<void>;
    finalize: () => Promise<void>;
  }>;
}

/**
 * Result returned upon successful single session logout.
 */
export interface LogoutResult {
  success: boolean;
  message: string;
}

/**
 * Result returned upon successful logout from all devices.
 */
export interface LogoutAllResult {
  success: boolean;
  revoked_count: number;
  message: string;
}

/**
 * Result returned upon successful account soft-deletion.
 */
export interface DeleteAccountResult {
  success: boolean;
  deleted: boolean;
  deletion_scheduled_at: Date;
  message: string;
}

/**
 * Result returned upon scheduled permanent account purge execution.
 */
export interface PurgeExpiredAccountsResult {
  purged_count: number;
  failed_count: number;
  message: string;
}

