import { reserveHourlySendQuota } from "../../middleware/rate-limit.middleware.js";
import { runInTransaction } from "../../database/transaction.js";
import type { Types } from "mongoose";
import {
  blobCleanupTaskRepository,
  candidateProfileRepository,
  emailOtpRepository,
  resumeRepository,
  sessionRepository,
  socialAccountRepository,
  userRepository,
} from "../../repositories/index.js";
import type {
  BlobCleanupTaskRepository,
  CandidateProfileRepository,
  EmailOtpRepository,
  ResumeRepository,
  SessionRepository,
  SocialAccountRepository,
  UserDocument,
  UserRepository,
} from "../../repositories/index.js";
import {
  DuplicateEmailError,
  DuplicateSocialAccountError,
  isDuplicateKeyError,
} from "../../repositories/errors.js";
import { mailerService } from "../email/index.js";
import type { EmailService } from "../email/index.js";
import {
  generateSecureOtp,
  generateSessionToken,
  hashOtp,
  hashSessionToken,
  verifyOtp,
} from "../../utils/auth-crypto.js";
import { logger } from "../../utils/logger.js";
import {
  appleAuthSchema,
  googleAuthSchema,
  requestOtpSchema,
  verifyOtpSchema,
} from "../../validators/auth.validator.js";
import { storageService } from "../storage/index.js";
import type { DeleteFileResult, StorageService } from "../storage/index.js";
import {
  AccountBlockedError,
  AccountRestorationExpiredError,
  AccountSoftDeletedError,
  AppleEmailRequiredError,
  AuthError,
  InvalidOtpError,
  MaxHourlySendsExceededError,
  MaxOtpAttemptsExceededError,
  OtpCooldownActiveError,
  UnverifiedAppleEmailError,
} from "./auth.types.js";
import type {
  AppleAuthResult,
  AppleLoginOptions,
  AuthServiceDependencies,
  AuthUser,
  DeleteAccountResult,
  GoogleAuthResult,
  GoogleLoginOptions,
  LogoutAllResult,
  LogoutResult,
  PurgeExpiredAccountsResult,
  RequestOtpResult,
  VerifyOtpOptions,
  VerifyOtpResult,
} from "./auth.types.js";
import { hasAcceptedCurrentTerms } from "../../config/terms.js";
import { googleAuthVerifier, GoogleAuthVerifier } from "./google-auth.verifier.js";
import { appleAuthVerifier, AppleAuthVerifier } from "./apple-auth.verifier.js";

/**
 * Maps a User Mongoose document into a sanitized public AuthUser payload.
 * Never exposes MongoDB version keys (__v), deletion fields, or internal metadata.
 */
function toAuthUser(doc: UserDocument): AuthUser {
  return {
    id: doc._id.toString(),
    email: doc.email,
    name: doc.name ?? null,
    avatar: doc.avatar ?? null,
    email_verified_at: doc.email_verified_at ?? null,
    onboarding_step: doc.onboarding_step ?? 0,
    onboarding_completed_at: doc.onboarding_completed_at ?? null,
    status: doc.status,
    last_login_at: doc.last_login_at ?? null,
    terms_accepted_at: doc.termsAcceptedAt ?? null,
    terms_version: doc.termsVersion ?? null,
    terms_accepted: hasAcceptedCurrentTerms(doc),
  };
}

/**
 * Core Authentication Service for JOB SETU.
 * Implements passwordless candidate authentication via email OTP.
 */
export class AuthService {
  private readonly userRepo: UserRepository;
  private readonly sessionRepo: SessionRepository;
  private readonly candidateProfileRepo: CandidateProfileRepository;
  private readonly socialAccountRepo: SocialAccountRepository;
  private readonly emailOtpRepo: EmailOtpRepository;
  private readonly blobCleanupTaskRepo: BlobCleanupTaskRepository;
  private readonly resumeRepo: ResumeRepository;
  private readonly mailer: EmailService;
  private readonly storage: StorageService;
  private readonly reserveQuota: typeof reserveHourlySendQuota;
  private readonly googleVerifier: GoogleAuthVerifier;
  private readonly appleVerifier: AppleAuthVerifier;

  constructor(dependencies: AuthServiceDependencies = {}) {
    this.userRepo = dependencies.userRepo ?? userRepository;
    this.sessionRepo = dependencies.sessionRepo ?? sessionRepository;
    this.candidateProfileRepo =
      dependencies.candidateProfileRepo ?? candidateProfileRepository;
    this.socialAccountRepo =
      dependencies.socialAccountRepo ?? socialAccountRepository;
    this.emailOtpRepo = dependencies.emailOtpRepo ?? emailOtpRepository;
    this.blobCleanupTaskRepo =
      dependencies.blobCleanupTaskRepo ?? blobCleanupTaskRepository;
    this.resumeRepo = dependencies.resumeRepo ?? resumeRepository;
    this.mailer = dependencies.mailer ?? mailerService;
    this.storage = dependencies.storageService ?? storageService;
    this.reserveQuota = dependencies.reserveQuota ?? reserveHourlySendQuota;
    this.googleVerifier = dependencies.googleVerifier ?? googleAuthVerifier;
    this.appleVerifier = dependencies.appleVerifier ?? appleAuthVerifier;
  }

  /**
   * Requests a 6-digit numeric OTP for candidate sign-in or registration.
   *
   * Security & Concurrency Design:
   * 1. Validates and normalizes candidate email address.
   * 2. Inspects active 60-second resend cooldown via EmailOtpRepository.
   * 3. Atomically reserves an OTP send slot to guard against concurrent competing requests.
   * 4. Atomically reserves capacity in the authoritative hourly send quota (max 5 successful sends/hr).
   * 5. Generates a cryptographically secure 6-digit OTP code.
   * 6. Computes HMAC-SHA256 with dedicated OTP_HMAC_SECRET bound to the email context.
   * 7. Dispatches the OTP email via the SMTP Mailer service.
   * 8. Releases quota and cooldown reservations on definitive SMTP failure.
   * 9. Finalizes the active record in MongoDB only after successful dispatch.
   *    If finalization fails post-SMTP, quota reservation is NOT released (safe conservative accounting).
   * 10. Returns a uniform generic response preventing email enumeration.
   * 11. Never logs OTP values or secrets.
   *
   * @param email - Target candidate email address.
   * @param ip - Client IP address.
   * @returns Generic confirmation message.
   */
  public async requestOtp(email: string, ip: string = "127.0.0.1"): Promise<RequestOtpResult> {
    // 1. Input normalization and validation
    const parsed = requestOtpSchema.safeParse({ email });
    if (!parsed.success) {
      throw new AuthError("Invalid email format.");
    }
    const normalizedEmail = parsed.data.email;
    const clientIp = typeof ip === "string" && ip.trim().length > 0 ? ip.trim() : "127.0.0.1";

    // 2. Cooldown and hourly inspection via repository
    const status = await this.emailOtpRepo.getOtpStatus(normalizedEmail, {
      hourlySendLimit: 5,
      cooldownSeconds: 60,
    });

    if (status.isHourlyLimitExceeded) {
      throw new MaxHourlySendsExceededError(
        "Maximum 5 OTP dispatches per email per hour exceeded.",
      );
    }

    if (status.isCooldownActive) {
      throw new OtpCooldownActiveError(
        "Please wait before requesting another OTP.",
        status.cooldownSecondsRemaining,
      );
    }

    // 3. Atomically reserve send slot to guard against concurrent competing requests
    const reservation = await this.emailOtpRepo.reserveSendSlot(
      normalizedEmail,
      clientIp,
      60,
    );

    if (!reservation.reserved) {
      throw new OtpCooldownActiveError(
        "Please wait before requesting another OTP.",
        reservation.cooldownRemaining ?? 60,
      );
    }

    // 4. Atomically reserve hourly send quota capacity (max 5 successful sends per hour)
    const quotaReservation = await this.reserveQuota(normalizedEmail, {
      maxSends: 5,
      windowMs: 60 * 60 * 1000,
    });

    if (!quotaReservation.reserved) {
      // Safe cleanup: release reservation slot in email_otps so last_sent_at is restored
      try {
        await this.emailOtpRepo.releaseReservation(normalizedEmail, {
          isNew: reservation.isNew,
          previousLastSentAt: reservation.previousLastSentAt,
          previousExpiresAt: reservation.previousExpiresAt,
          previousCodeHash: reservation.previousCodeHash,
        });
      } catch (releaseErr) {
        logger.error(
          {
            context: "AUTH",
            err: releaseErr instanceof Error ? releaseErr.message : "Cleanup error",
          },
          "Failed to release reservation after quota rejection",
        );
      }

      throw new MaxHourlySendsExceededError(
        "Maximum 5 OTP dispatches per email per hour exceeded.",
      );
    }

    // 5. Generate cryptographically secure OTP & HMAC hash
    const otp = generateSecureOtp(6);
    const codeHash = hashOtp(otp, undefined, normalizedEmail);

    // 6. Dispatch email via Mailer Service
    try {
      await this.mailer.sendOtpEmail(normalizedEmail, otp);
    } catch (smtpError) {
      // Safe cleanup: release both the hourly quota reservation AND the emailOtpRepo reservation
      try {
        await quotaReservation.release();
      } catch (quotaReleaseErr) {
        logger.error(
          {
            context: "AUTH",
            err: quotaReleaseErr instanceof Error ? quotaReleaseErr.message : "Quota release error",
          },
          "Failed to release quota reservation after SMTP error",
        );
      }

      try {
        await this.emailOtpRepo.releaseReservation(normalizedEmail, {
          isNew: reservation.isNew,
          previousLastSentAt: reservation.previousLastSentAt,
          previousExpiresAt: reservation.previousExpiresAt,
          previousCodeHash: reservation.previousCodeHash,
        });
      } catch (releaseErr) {
        logger.error(
          {
            context: "AUTH",
            err: releaseErr instanceof Error ? releaseErr.message : "Cleanup error",
          },
          "Failed to release reservation after SMTP error",
        );
      }

      logger.error(
        {
          context: "MAIL",
          err: smtpError instanceof Error ? smtpError.message : "SMTP dispatch failure",
        },
        "SMTP dispatch failed during requestOtp",
      );

      throw smtpError;
    }

    // 7. Finalize quota reservation as successfully dispatched (cannot be released thereafter)
    try {
      await quotaReservation.finalize();
    } catch (finalizeErr) {
      logger.error(
        {
          context: "AUTH",
          err: finalizeErr instanceof Error ? finalizeErr.message : "Quota finalization error",
        },
        "Failed to finalize quota reservation after SMTP success",
      );
      // NOTE: Do NOT release! It remains counted because the email was already dispatched to the MTA.
    }

    // 8. Finalize OTP in database with 10-minute validity
    // NOTE: If finalizeOtp fails after SMTP succeeds, quotaReservation is NOT released!
    // The quota remains conservatively consumed because the email was already dispatched to the MTA.
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
    await this.emailOtpRepo.finalizeOtp({
      email: normalizedEmail,
      code_hash: codeHash,
      expires_at: expiresAt,
      ip: clientIp,
      sent_at: new Date(),
    });

    logger.info(
      {
        context: "AUTH",
        clientIp,
      },
      "OTP dispatched successfully to candidate",
    );

    // 9. Generic response prevents email enumeration
    return {
      success: true,
      message: "OTP sent successfully. Please check your email inbox.",
    };
  }

  /**
   * Verifies an OTP code and completes candidate registration or login.
   *
   * Security & Transactional Guarantees:
   * 1. Validates all inputs using Zod schemas.
   * 2. Retrieves valid OTP record and performs constant-time cryptographic verification.
   * 3. On mismatch, increments attempts atomically; invalidates after 5 failed attempts.
   * 4. For blocked candidates: permanently consumes OTP outside any transaction and rejects immediately.
   * 5. Inside ACID transaction: atomically consumes verified OTP, finds or creates User,
   *    and creates default CandidateProfile if new candidate.
   * 6. Strictly post-transaction: generates high-entropy session token, hashes it with SHA-256,
   *    and persists Session.
   * 7. Returns raw token and user details to client; never logs or persists raw token.
   *
   * @param options - VerifyOtpOptions containing email, otp, device_name, platform.
   * @returns VerifyOtpResult containing raw session token, user details, and flags.
   */
  public async verifyOtp(options: VerifyOtpOptions): Promise<VerifyOtpResult> {
    // 1. Input normalization and validation
    const parsed = verifyOtpSchema.safeParse(options);
    if (!parsed.success) {
      throw new AuthError("Invalid verification request parameters.");
    }
    const { email: normalizedEmail, otp: cleanOtp, device_name, platform } = parsed.data;

    // 2. Retrieve valid, unexpired OTP record
    const otpDoc = await this.emailOtpRepo.findValidOtpForVerification(normalizedEmail);
    if (!otpDoc || !otpDoc.code_hash) {
      throw new InvalidOtpError("Invalid or expired verification code.");
    }

    // 3. Constant-time cryptographic verification
    const isValid = verifyOtp(cleanOtp, otpDoc.code_hash, undefined, normalizedEmail);

    if (!isValid) {
      const updated = await this.emailOtpRepo.incrementAttempts(normalizedEmail);
      const currentAttempts = updated?.attempts ?? (otpDoc.attempts + 1);

      if (currentAttempts >= 5) {
        await this.emailOtpRepo.invalidateByEmail(normalizedEmail);

        throw new MaxOtpAttemptsExceededError(
          "Maximum verification attempts exceeded. Code has been invalidated.",
        );
      }

      const remaining = Math.max(0, 5 - currentAttempts);
      throw new InvalidOtpError("Invalid verification code.", remaining);
    }


    // 4. Blocked candidate check: permanently consume OTP outside transaction to prevent replay
    const existingUser = await this.userRepo.findByEmail(normalizedEmail);
    if (existingUser && existingUser.status === "blocked") {
      await this.emailOtpRepo.consumeOtp(normalizedEmail, {
        expectedCodeHash: otpDoc.code_hash,
        expectedOtpId: otpDoc._id,
      });

      throw new AccountBlockedError(
        "Your account has been deactivated. Please contact support.",
      );
    }

    // 5. Core registration/login executed inside multi-document transaction
    const { user, isNewUser } = await runInTransaction(async (session) => {
      // A. Atomically consume verified OTP inside transaction
      const consumed = await this.emailOtpRepo.consumeOtp(normalizedEmail, {
        expectedCodeHash: otpDoc.code_hash,
        expectedOtpId: otpDoc._id,
        session,
      });

      if (!consumed) {
        throw new InvalidOtpError("Verification code was already used or replaced.");
      }

      // B. Find or create candidate user (with Account Restoration support - Option A)
      let candidate = await this.userRepo.findByEmail(normalizedEmail, { session });
      let isNew = false;

      if (candidate) {
        // Existing active user: mark verified if necessary and update last_login_at
        if (!candidate.email_verified_at) {
          await this.userRepo.markEmailVerified(candidate._id, new Date(), { session });
          candidate.email_verified_at = new Date();
        }

        await this.userRepo.updateLastLogin(candidate._id, new Date(), { session });
        candidate.last_login_at = new Date();
      } else {
        // Check whether a soft-deleted account exists for this email
        const softDeletedCandidate = await this.userRepo.findByEmail(normalizedEmail, {
          includeDeleted: true,
          session,
        });

        if (softDeletedCandidate && softDeletedCandidate.deleted_at !== null) {
          const now = new Date();
          // Check 30-day restoration deadline
          if (
            softDeletedCandidate.deletion_scheduled_at &&
            softDeletedCandidate.deletion_scheduled_at.getTime() <= now.getTime()
          ) {
            throw new AccountRestorationExpiredError(
              "Account restoration window has expired. This account has been scheduled for permanent deletion.",
            );
          }

          // Restore existing user account within 30-day window
          const restored = await this.userRepo.restoreAccount(softDeletedCandidate._id, { session });
          if (!restored) {
            throw new AuthError("Failed to restore soft-deleted candidate account.");
          }

          candidate = restored;
          isNew = false;

          await this.userRepo.markEmailVerified(candidate._id, now, { session });
          await this.userRepo.updateLastLogin(candidate._id, now, { session });
          candidate.email_verified_at = now;
          candidate.last_login_at = now;
          candidate.deleted_at = null;
          candidate.deletion_scheduled_at = null;

          // Cancel any pending or failed blob cleanup tasks for this restored candidate
          await this.blobCleanupTaskRepo.cancelTasksForUser(
            candidate._id,
            "Account restored by candidate via OTP",
          );

          logger.info(
            {
              context: "AUTH",
              userId: candidate._id.toString(),
            },
            "Candidate account successfully restored from soft-deletion",
          );
        } else {
          // Brand new candidate registration: atomic User and CandidateProfile creation
          isNew = true;
          candidate = await this.userRepo.create(
            {
              email: normalizedEmail,
              email_verified_at: new Date(),
              last_login_at: new Date(),
              status: "active",
            },
            { session },
          );

          await this.candidateProfileRepo.create(
            {
              user_id: candidate._id,
            },
            { session },
          );
        }
      }

      return { user: candidate, isNewUser: isNew };
    });

    // 6. Post-Commit Session Creation: generate raw token, hash it, and persist session
    const rawSessionToken = generateSessionToken(32);
    const tokenHash = hashSessionToken(rawSessionToken);
    const sessionExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    await this.sessionRepo.createSession({
      user_id: user._id,
      token_hash: tokenHash,
      device_name,
      platform,
      expires_at: sessionExpiresAt,
    });

    // Redacted logging: record login success without tokens or PII
    logger.info(
      {
        context: "AUTH",
        userId: user._id.toString(),
        isNewUser,
        platform,
      },
      "Candidate authentication successful",
    );

    // 7. Return raw token and user details to client
    return {
      token: rawSessionToken,
      user: toAuthUser(user),
      is_new_user: isNewUser,
      onboarding_completed: Boolean(user.onboarding_completed_at),
    };
  }

  /**
   * Authenticates or registers a candidate via Google Identity Services ID token.
   *
   * Flow & Security Architecture (PRD Section 4 & Google Auth Specification):
   * 1. Cryptographically verifies Google ID token signature, issuer, audience, and expiry.
   * 2. Extracts verified claims: sub, email, name, picture. Requires email_verified === true.
   * 3. Case A (Existing Social Account):
   *    - Looks up SocialAccount by provider 'google' and verified sub.
   *    - Resolves linked candidate User.
   *    - Rejects blocked candidates with AccountBlockedError (403).
   *    - Rejects soft-deleted candidates with AccountSoftDeletedError (403). Does NOT auto-restore.
   *    - Updates last_login_at and any missing profile fields.
   *    - Issues session token and returns candidate payload.
   * 4. Case B (Existing Candidate Account Link):
   *    - If no social account exists by sub, looks up candidate by verified Google email.
   *    - Rejects soft-deleted candidate with AccountSoftDeletedError (403). Does NOT auto-restore.
   *    - Rejects blocked candidate with AccountBlockedError (403).
   *    - Prevents duplicate linking if already linked to another Google account.
   *    - Inside transaction: creates SocialAccount linkage and updates user.
   *    - Issues session token and returns candidate payload.
   * 5. Case C (New Candidate Registration):
   *    - Inside transaction: creates User, CandidateProfile, and SocialAccount atomically.
   *    - Handles MongoDB duplicate-key race conditions (E11000) safely.
   *    - Issues session token and returns candidate payload with is_new_user = true.
   */
  public async loginWithGoogle(
    options: GoogleLoginOptions,
  ): Promise<GoogleAuthResult> {
    // 1. Input normalization and validation
    const parsed = googleAuthSchema.safeParse(options);
    if (!parsed.success) {
      throw new AuthError("Invalid Google authentication request parameters.");
    }
    const { id_token, device_name, platform } = parsed.data;

    // 2. Cryptographic token verification & claims extraction via GoogleAuthVerifier
    const claims = await this.googleVerifier.verifyIdToken(id_token);
    const normalizedEmail = claims.email.toLowerCase().trim();

    // 3. Case A: Check for existing Google SocialAccount by provider "google" and verified sub
    const existingSocial = await this.socialAccountRepo.findByProvider(
      "google",
      claims.sub,
    );

    if (existingSocial) {
      const candidate = await this.userRepo.findById(existingSocial.user_id);

      if (!candidate) {
        const softDeleted = await this.userRepo.findById(existingSocial.user_id, {
          includeDeleted: true,
        });
        if (softDeleted && Boolean(softDeleted.deleted_at)) {
          throw new AccountSoftDeletedError(
            "Your account has been deactivated or scheduled for deletion. Please contact support.",
          );
        }
        throw new AuthError("Linked candidate account was not found.");
      }

      if (candidate.status === "blocked") {
        throw new AccountBlockedError(
          "Your account has been deactivated. Please contact support.",
        );
      }

      // Populate empty profile metadata from verified Google claims
      const updatesNeeded: { name?: string; avatar?: string } = {};
      if (!candidate.name && claims.name) {
        updatesNeeded.name = claims.name;
        candidate.name = claims.name;
      }
      if (!candidate.avatar && claims.picture) {
        updatesNeeded.avatar = claims.picture;
        candidate.avatar = claims.picture;
      }
      if (Object.keys(updatesNeeded).length > 0) {
        await this.userRepo.updateProfileFields(candidate._id, updatesNeeded);
      }

      const now = new Date();
      if (!candidate.email_verified_at) {
        await this.userRepo.markEmailVerified(candidate._id, now);
        candidate.email_verified_at = now;
      }
      await this.userRepo.updateLastLogin(candidate._id, now);
      candidate.last_login_at = now;

      // Create session
      const rawSessionToken = generateSessionToken(32);
      const tokenHash = hashSessionToken(rawSessionToken);
      const sessionExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

      await this.sessionRepo.createSession({
        user_id: candidate._id,
        token_hash: tokenHash,
        device_name,
        platform,
        expires_at: sessionExpiresAt,
      });

      logger.info(
        {
          context: "AUTH",
          userId: candidate._id.toString(),
          provider: "google",
          platform,
        },
        "Candidate authenticated successfully via existing Google social account",
      );

      return {
        token: rawSessionToken,
        user: toAuthUser(candidate),
        is_new_user: false,
        onboarding_completed: Boolean(candidate.onboarding_completed_at),
      };
    }

    // 4. Case B: No social account found for this Google sub.
    // Check if a soft-deleted account exists for this email (strict no-auto-restoration rule)
    const softDeletedByEmail = await this.userRepo.findByEmail(normalizedEmail, {
      includeDeleted: true,
    });
    if (softDeletedByEmail && Boolean(softDeletedByEmail.deleted_at)) {
      throw new AccountSoftDeletedError(
        "Your account has been deactivated or scheduled for deletion. Please contact support.",
      );
    }

    // Check if active candidate exists with this email
    const existingUser = await this.userRepo.findByEmail(normalizedEmail);

    if (existingUser) {
      if (existingUser.status === "blocked") {
        throw new AccountBlockedError(
          "Your account has been deactivated. Please contact support.",
        );
      }

      // Check if candidate already has a different Google account linked
      const userGoogle = await this.socialAccountRepo.findByUserAndProvider(
        existingUser._id,
        "google",
      );
      if (userGoogle) {
        if (userGoogle.provider_user_id !== claims.sub) {
          throw new DuplicateSocialAccountError(
            "Candidate account is already linked to another Google account.",
          );
        }
      } else {
        // Link Google account in transaction
        try {
          await runInTransaction(async (session) => {
            const recheckSocial = await this.socialAccountRepo.findByProvider(
              "google",
              claims.sub,
              { session },
            );
            if (!recheckSocial) {
              await this.socialAccountRepo.create(
                {
                  user_id: existingUser._id,
                  provider: "google",
                  provider_user_id: claims.sub,
                  email: normalizedEmail,
                },
                { session },
              );
            }

            const now = new Date();
            if (!existingUser.email_verified_at) {
              await this.userRepo.markEmailVerified(existingUser._id, now, { session });
              existingUser.email_verified_at = now;
            }

            const updates: { name?: string; avatar?: string } = {};
            if (!existingUser.name && claims.name) {
              updates.name = claims.name;
              existingUser.name = claims.name;
            }
            if (!existingUser.avatar && claims.picture) {
              updates.avatar = claims.picture;
              existingUser.avatar = claims.picture;
            }
            if (Object.keys(updates).length > 0) {
              await this.userRepo.updateProfileFields(existingUser._id, updates, { session });
            }

            await this.userRepo.updateLastLogin(existingUser._id, now, { session });
            existingUser.last_login_at = now;
          });
        } catch (linkError) {
          if (!isDuplicateKeyError(linkError) && !(linkError instanceof DuplicateSocialAccountError)) {
            throw linkError;
          }
          // Concurrent linking settled; verify linkage exists
          const verifiedSocial = await this.socialAccountRepo.findByProvider("google", claims.sub);
          if (!verifiedSocial || String(verifiedSocial.user_id) !== String(existingUser._id)) {
            throw new DuplicateSocialAccountError(
              "This Google account was linked to another user concurrently.",
            );
          }
        }
      }

      // Create session
      const rawSessionToken = generateSessionToken(32);
      const tokenHash = hashSessionToken(rawSessionToken);
      const sessionExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

      await this.sessionRepo.createSession({
        user_id: existingUser._id,
        token_hash: tokenHash,
        device_name,
        platform,
        expires_at: sessionExpiresAt,
      });

      logger.info(
        {
          context: "AUTH",
          userId: existingUser._id.toString(),
          provider: "google",
          platform,
        },
        "Existing candidate account linked to Google and authenticated successfully",
      );

      return {
        token: rawSessionToken,
        user: toAuthUser(existingUser),
        is_new_user: false,
        onboarding_completed: Boolean(existingUser.onboarding_completed_at),
      };
    }

    // 5. Case C: Brand new candidate registration
    let createdCandidate: UserDocument;
    let isNewUser = true;

    try {
      const result = await runInTransaction(async (session) => {
        const now = new Date();
        const candidateDoc = await this.userRepo.create(
          {
            email: normalizedEmail,
            name: claims.name ?? null,
            avatar: claims.picture ?? null,
            email_verified_at: now,
            last_login_at: now,
            status: "active",
          },
          { session },
        );

        await this.candidateProfileRepo.create(
          {
            user_id: candidateDoc._id,
          },
          { session },
        );

        await this.socialAccountRepo.create(
          {
            user_id: candidateDoc._id,
            provider: "google",
            provider_user_id: claims.sub,
            email: normalizedEmail,
          },
          { session },
        );

        return { user: candidateDoc };
      });

      createdCandidate = result.user;
    } catch (regError) {
      // Concurrency race: handle duplicate user or duplicate social account (11000)
      if (
        isDuplicateKeyError(regError) ||
        regError instanceof DuplicateEmailError ||
        regError instanceof DuplicateSocialAccountError
      ) {
        logger.info(
          { context: "AUTH", email: normalizedEmail },
          "Concurrent registration detected during Google auth; resolving existing account",
        );

        // Check if social account was created by concurrent request
        const concurrentSocial = await this.socialAccountRepo.findByProvider("google", claims.sub);
        if (concurrentSocial) {
          const user = await this.userRepo.findById(concurrentSocial.user_id);
          if (user && user.status === "active") {
            createdCandidate = user;
            isNewUser = false;
          } else {
            throw regError;
          }
        } else {
          // Check if candidate user was created by email concurrently
          const user = await this.userRepo.findByEmail(normalizedEmail);
          if (user && user.status === "active") {
            // Link Google account to this user
            await this.socialAccountRepo.create({
              user_id: user._id,
              provider: "google",
              provider_user_id: claims.sub,
              email: normalizedEmail,
            });
            createdCandidate = user;
            isNewUser = false;
          } else {
            throw regError;
          }
        }
      } else {
        throw regError;
      }
    }

    // Post-Commit Session Creation
    const rawSessionToken = generateSessionToken(32);
    const tokenHash = hashSessionToken(rawSessionToken);
    const sessionExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await this.sessionRepo.createSession({
      user_id: createdCandidate._id,
      token_hash: tokenHash,
      device_name,
      platform,
      expires_at: sessionExpiresAt,
    });

    logger.info(
      {
        context: "AUTH",
        userId: createdCandidate._id.toString(),
        isNewUser,
        provider: "google",
        platform,
      },
      "Candidate authentication via Google completed successfully",
    );

    return {
      token: rawSessionToken,
      user: toAuthUser(createdCandidate),
      is_new_user: isNewUser,
      onboarding_completed: Boolean(createdCandidate.onboarding_completed_at),
    };
  }

  /**
   * Authenticates or registers a candidate via Sign in with Apple Identity Token.
   *
   * Flow & Security Architecture (PRD Section 4 & Apple Auth Specification):
   * 1. Cryptographically verifies Apple ID token RS256 signature, issuer, audience, and expiry.
   * 2. Extracts verified claims: sub, email, email_verified, is_private_email.
   * 3. Case A (Existing Social Account):
   *    - Looks up SocialAccount by provider 'apple' and verified sub.
   *    - Resolves linked candidate User.
   *    - Rejects blocked candidates with AccountBlockedError (403).
   *    - Rejects soft-deleted candidates with AccountSoftDeletedError (403). Does NOT auto-restore.
   *    - Populates candidate name from options only if candidate currently has no name.
   *    - Updates last_login_at and issues session token.
   * 4. Case B (Existing Candidate Account Link):
   *    - If no social account exists by sub, requires verified email claim.
   *    - Rejects soft-deleted candidate with AccountSoftDeletedError (403). Does NOT auto-restore.
   *    - Rejects blocked candidate with AccountBlockedError (403).
   *    - Prevents duplicate linking if already linked to another Apple account.
   *    - Inside transaction: creates SocialAccount linkage and updates user name if missing.
   *    - Issues session token and returns candidate payload.
   * 5. Case C (New Candidate Registration):
   *    - Requires verified email claim.
   *    - Inside transaction: creates User, CandidateProfile, and SocialAccount atomically.
   *    - Handles MongoDB duplicate-key race conditions (E11000) safely.
   *    - Issues session token and returns candidate payload with is_new_user = true.
   */
  public async loginWithApple(
    options: AppleLoginOptions,
  ): Promise<AppleAuthResult> {
    // 1. Input normalization and validation
    const parsed = appleAuthSchema.safeParse(options);
    if (!parsed.success) {
      throw new AuthError("Invalid Apple authentication request parameters.");
    }
    const { identity_token, device_name, platform, full_name } = parsed.data;

    // 2. Cryptographic token verification & claims extraction via AppleAuthVerifier
    const claims = await this.appleVerifier.verifyIdToken(identity_token);

    // Client-provided candidate name (only applied if candidate currently has no name)
    const candidateName = full_name?.trim() || null;

    // 3. Case A: Check for existing Apple SocialAccount by provider "apple" and verified sub
    const existingSocial = await this.socialAccountRepo.findByProvider(
      "apple",
      claims.sub,
    );

    if (existingSocial) {
      const candidate = await this.userRepo.findById(existingSocial.user_id);

      if (!candidate) {
        const softDeleted = await this.userRepo.findById(existingSocial.user_id, {
          includeDeleted: true,
        });
        if (softDeleted && Boolean(softDeleted.deleted_at)) {
          throw new AccountSoftDeletedError(
            "Your account has been deactivated or scheduled for deletion. Please contact support.",
          );
        }
        throw new AuthError("Linked candidate account was not found.");
      }

      if (candidate.status === "blocked") {
        throw new AccountBlockedError(
          "Your account has been deactivated. Please contact support.",
        );
      }

      // Populate candidate name only if candidate currently has no name
      if (!candidate.name && candidateName) {
        await this.userRepo.updateProfileFields(candidate._id, {
          name: candidateName,
        });
        candidate.name = candidateName;
      }

      const now = new Date();
      if (!candidate.email_verified_at && claims.email && claims.email_verified) {
        await this.userRepo.markEmailVerified(candidate._id, now);
        candidate.email_verified_at = now;
      }

      // Preserve is_private_email flag; update to true if Apple provides it as true and not yet set.
      // Never overwrite an existing true value when claim is omitted or false.
      if (claims.is_private_email === true && !existingSocial.is_private_email) {
        await this.socialAccountRepo.setPrivateEmailFlag(existingSocial._id, true);
        existingSocial.is_private_email = true;
      }

      await this.userRepo.updateLastLogin(candidate._id, now);
      candidate.last_login_at = now;

      // Create session
      const rawSessionToken = generateSessionToken(32);
      const tokenHash = hashSessionToken(rawSessionToken);
      const sessionExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

      await this.sessionRepo.createSession({
        user_id: candidate._id,
        token_hash: tokenHash,
        device_name,
        platform,
        expires_at: sessionExpiresAt,
      });

      logger.info(
        {
          context: "AUTH",
          userId: candidate._id.toString(),
          provider: "apple",
          platform,
        },
        "Candidate authenticated successfully via existing Apple social account",
      );

      return {
        token: rawSessionToken,
        user: toAuthUser(candidate),
        is_new_user: false,
        onboarding_completed: Boolean(candidate.onboarding_completed_at),
      };
    }

    // 4. Case B & C: No existing social account found for claims.sub.
    // For initial account linking or new registration, Apple ID token MUST provide verified email.
    if (!claims.email) {
      logger.warn(
        { context: "AUTH", sub: claims.sub },
        "Apple authentication rejected: email claim missing on initial registration/linking",
      );
      throw new AppleEmailRequiredError(
        "Email is required for initial Apple account registration.",
      );
    }

    if (!claims.email_verified) {
      logger.warn(
        { context: "AUTH", email: claims.email },
        "Apple authentication rejected: unverified email",
      );
      throw new UnverifiedAppleEmailError("Apple account email is not verified.");
    }

    const normalizedEmail = claims.email.toLowerCase().trim();

    // Check if soft-deleted account exists for this email (strict no-auto-restoration rule)
    const softDeletedByEmail = await this.userRepo.findByEmail(normalizedEmail, {
      includeDeleted: true,
    });
    if (softDeletedByEmail && Boolean(softDeletedByEmail.deleted_at)) {
      throw new AccountSoftDeletedError(
        "Your account has been deactivated or scheduled for deletion. Please contact support.",
      );
    }

    // Check if active candidate exists with this email (Case B: Account Linking)
    const existingUser = await this.userRepo.findByEmail(normalizedEmail);

    if (existingUser) {
      if (existingUser.status === "blocked") {
        throw new AccountBlockedError(
          "Your account has been deactivated. Please contact support.",
        );
      }

      // Check if candidate already has a different Apple account linked
      const userApple = await this.socialAccountRepo.findByUserAndProvider(
        existingUser._id,
        "apple",
      );
      if (userApple) {
        if (userApple.provider_user_id !== claims.sub) {
          throw new DuplicateSocialAccountError(
            "Candidate account is already linked to another Apple account.",
          );
        }
      } else {
        // Link Apple account in transaction
        try {
          await runInTransaction(async (session) => {
            const recheckSocial = await this.socialAccountRepo.findByProvider(
              "apple",
              claims.sub,
              { session },
            );
            if (!recheckSocial) {
              await this.socialAccountRepo.create(
                {
                  user_id: existingUser._id,
                  provider: "apple",
                  provider_user_id: claims.sub,
                  email: normalizedEmail,
                  ...(typeof claims.is_private_email === "boolean"
                    ? { is_private_email: claims.is_private_email }
                    : {}),
                },
                { session },
              );
            }

            const now = new Date();
            if (!existingUser.email_verified_at) {
              await this.userRepo.markEmailVerified(existingUser._id, now, { session });
              existingUser.email_verified_at = now;
            }

            if (!existingUser.name && candidateName) {
              await this.userRepo.updateProfileFields(
                existingUser._id,
                { name: candidateName },
                { session },
              );
              existingUser.name = candidateName;
            }

            await this.userRepo.updateLastLogin(existingUser._id, now, { session });
            existingUser.last_login_at = now;
          });
        } catch (linkError) {
          if (!isDuplicateKeyError(linkError) && !(linkError instanceof DuplicateSocialAccountError)) {
            throw linkError;
          }
          // Concurrent linking settled; verify linkage exists
          const verifiedSocial = await this.socialAccountRepo.findByProvider("apple", claims.sub);
          if (!verifiedSocial || String(verifiedSocial.user_id) !== String(existingUser._id)) {
            throw new DuplicateSocialAccountError(
              "This Apple account was linked to another user concurrently.",
            );
          }
        }
      }

      // Create session
      const rawSessionToken = generateSessionToken(32);
      const tokenHash = hashSessionToken(rawSessionToken);
      const sessionExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

      await this.sessionRepo.createSession({
        user_id: existingUser._id,
        token_hash: tokenHash,
        device_name,
        platform,
        expires_at: sessionExpiresAt,
      });

      logger.info(
        {
          context: "AUTH",
          userId: existingUser._id.toString(),
          provider: "apple",
          platform,
        },
        "Existing candidate account linked to Apple and authenticated successfully",
      );

      return {
        token: rawSessionToken,
        user: toAuthUser(existingUser),
        is_new_user: false,
        onboarding_completed: Boolean(existingUser.onboarding_completed_at),
      };
    }

    // 5. Case C: Brand new candidate registration
    let createdCandidate: UserDocument;
    let isNewUser = true;

    try {
      const result = await runInTransaction(async (session) => {
        const now = new Date();
        const candidateDoc = await this.userRepo.create(
          {
            email: normalizedEmail,
            name: candidateName,
            email_verified_at: now,
            last_login_at: now,
            status: "active",
          },
          { session },
        );

        await this.candidateProfileRepo.create(
          {
            user_id: candidateDoc._id,
          },
          { session },
        );

        await this.socialAccountRepo.create(
          {
            user_id: candidateDoc._id,
            provider: "apple",
            provider_user_id: claims.sub,
            email: normalizedEmail,
            ...(typeof claims.is_private_email === "boolean"
              ? { is_private_email: claims.is_private_email }
              : {}),
          },
          { session },
        );

        return { user: candidateDoc };
      });

      createdCandidate = result.user;
    } catch (regError) {
      // Concurrency race: handle duplicate user or duplicate social account (11000)
      if (
        isDuplicateKeyError(regError) ||
        regError instanceof DuplicateEmailError ||
        regError instanceof DuplicateSocialAccountError
      ) {
        logger.info(
          { context: "AUTH", email: normalizedEmail },
          "Concurrent registration detected during Apple auth; resolving existing account",
        );

        // Check if social account was created by concurrent request
        const concurrentSocial = await this.socialAccountRepo.findByProvider("apple", claims.sub);
        if (concurrentSocial) {
          const user = await this.userRepo.findById(concurrentSocial.user_id);
          if (user && user.status === "active") {
            createdCandidate = user;
            isNewUser = false;
          } else {
            throw regError;
          }
        } else {
          // Check if candidate user was created by email concurrently
          const user = await this.userRepo.findByEmail(normalizedEmail);
          if (user && user.status === "active") {
            // Link Apple account to this user
            await this.socialAccountRepo.create({
              user_id: user._id,
              provider: "apple",
              provider_user_id: claims.sub,
              email: normalizedEmail,
              ...(typeof claims.is_private_email === "boolean"
                ? { is_private_email: claims.is_private_email }
                : {}),
            });
            createdCandidate = user;
            isNewUser = false;
          } else {
            throw regError;
          }
        }
      } else {
        throw regError;
      }
    }

    // Post-Commit Session Creation
    const rawSessionToken = generateSessionToken(32);
    const tokenHash = hashSessionToken(rawSessionToken);
    const sessionExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await this.sessionRepo.createSession({
      user_id: createdCandidate._id,
      token_hash: tokenHash,
      device_name,
      platform,
      expires_at: sessionExpiresAt,
    });

    logger.info(
      {
        context: "AUTH",
        userId: createdCandidate._id.toString(),
        isNewUser,
        provider: "apple",
        platform,
      },
      "Candidate authentication via Apple completed successfully",
    );

    return {
      token: rawSessionToken,
      user: toAuthUser(createdCandidate),
      is_new_user: isNewUser,
      onboarding_completed: Boolean(createdCandidate.onboarding_completed_at),
    };
  }

  /**
   * Revokes the specified candidate session.
   *
   * @param sessionId - MongoDB ObjectId or string of the active session to revoke.
   * @param revokedAt - Explicit revocation timestamp (defaults to new Date()).
   * @returns LogoutResult indicating success.
   */
  public async logout(
    sessionId: string | Types.ObjectId,
    revokedAt: Date = new Date(),
  ): Promise<LogoutResult> {
    await this.sessionRepo.revokeById(sessionId, revokedAt);

    logger.info(
      {
        context: "AUTH",
        sessionId: String(sessionId),
      },
      "Candidate session revoked successfully",
    );

    return {
      success: true,
      message: "Logged out successfully",
    };
  }

  /**
   * Revokes all active sessions for the candidate user across all devices.
   *
   * @param userId - MongoDB ObjectId or string of the candidate user.
   * @param revokedAt - Explicit revocation timestamp (defaults to new Date()).
   * @returns LogoutAllResult containing count of revoked sessions.
   */
  public async logoutAll(
    userId: string | Types.ObjectId,
    revokedAt: Date = new Date(),
  ): Promise<LogoutAllResult> {
    const result = await this.sessionRepo.revokeAllForUser(userId, revokedAt);

    logger.info(
      {
        context: "AUTH",
        userId: String(userId),
        revokedCount: result.revokedCount,
      },
      "All candidate sessions revoked successfully",
    );

    return {
      success: true,
      revoked_count: result.revokedCount,
      message: "All sessions have been revoked successfully",
    };
  }

  /**
   * Soft-deletes a candidate account, schedules permanent deletion in 30 days,
   * revokes all active session tokens immediately, and initiates physical resume deletion.
   *
   * @param userId - MongoDB ObjectId or string of the authenticated user.
   * @param sessionId - Optional session ID of the caller.
   * @param now - Current timestamp (defaults to new Date()).
   * @returns DeleteAccountResult containing deletion confirmation and scheduled timestamp.
   */
  public async deleteAccount(
    userId: string | Types.ObjectId,
    sessionId?: string | Types.ObjectId,
    now: Date = new Date(),
  ): Promise<DeleteAccountResult> {
    const user = await this.userRepo.findById(userId);
    if (!user) {
      throw new AuthError("Candidate account not found or already deleted.");
    }

    const deletionScheduledAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    // Atomically soft-delete candidate with concurrency guard
    const updated = await this.userRepo.updateSoftDeletion(userId, {
      deleted_at: now,
      deletion_scheduled_at: deletionScheduledAt,
    });

    if (!updated) {
      throw new AuthError("Candidate account is already scheduled for deletion.");
    }

    // Immediately revoke all active candidate sessions across all devices
    await this.sessionRepo.revokeAllForUser(userId, now);

    // Attempt physical removal of resume file from storage
    try {
      const resumeDoc = await this.resumeRepo.findActiveByUserId(userId);
      if (resumeDoc) {
        await this.resumeRepo.softDelete(resumeDoc._id, now);
        if (resumeDoc.path) {
          let delRes: DeleteFileResult = { success: false, notFound: false, error: "" };
          try {
            delRes = await this.storage.deleteFile(resumeDoc.path);
          } catch (delErr) {
            delRes = {
              success: false,
              notFound: false,
              error: delErr instanceof Error ? delErr.message : "Storage error",
            };
          }

          if (delRes.success) {
            // Physical deletion succeeded or was 404; clear path
            await this.resumeRepo.clearPath(resumeDoc._id);
          } else {
            // Attempt 1 failed! Durably enqueue cleanup task for cron retry
            await this.blobCleanupTaskRepo.createTask({
              user_id: userId,
              resume_id: resumeDoc._id,
              file_url: resumeDoc.path,
              attempts: 1,
              status: "pending",
              attempt_state: "confirmed_failure",
              next_retry_at: new Date(now.getTime() + 15 * 60 * 1000), // +15 min
              error_message: delRes.error || "Day 0 immediate deletion failed",
              error_code: "DAY_0_FAILED",
            });
          }
        }
      }
    } catch (storageErr) {
      logger.error(
        {
          context: "STORAGE",
          userId: userId.toString(),
          err: storageErr instanceof Error ? storageErr.message : "Storage error",
        },
        "Encountered error while removing candidate resume during account deletion",
      );
    }

    logger.info(
      {
        context: "AUTH",
        userId: userId.toString(),
        deletionScheduledAt,
      },
      "Candidate account successfully soft-deleted and scheduled for 30-day permanent deletion",
    );

    return {
      success: true,
      deleted: true,
      deletion_scheduled_at: deletionScheduledAt,
      message:
        "Account has been scheduled for permanent deletion in 30 days. All active sessions have been revoked.",
    };
  }

  /**
   * Scans and permanently purges accounts whose 30-day scheduled deletion window has elapsed.
   * Purges all user-owned records in atomic multi-document transactions.
   * Never deletes shared master data or administrative audit logs.
   * Enforces Purge Gatekeeper: unresolved blob tasks strictly block account purge.
   * Reconciles legacy soft-deleted accounts by creating missing cleanup tasks.
   *
   * @param batchSize - Maximum number of eligible accounts to process per invocation (default: 50).
   * @param now - Current reference timestamp (defaults to new Date()).
   * @returns PurgeExpiredAccountsResult containing counts of purged and failed records.
   */
  public async purgeExpiredAccounts(
    batchSize: number = 50,
    now: Date = new Date(),
  ): Promise<PurgeExpiredAccountsResult> {
    const eligibleUsers = await this.userRepo.findEligibleForPermanentDeletion(now, batchSize);

    let purgedCount = 0;
    let failedCount = 0;

    for (const user of eligibleUsers) {
      try {
        // 1. Purge Gatekeeper: check for unresolved blob cleanup tasks
        const blockingTask = await this.blobCleanupTaskRepo.findBlockingTaskForUser(user._id);
        if (blockingTask) {
          logger.warn(
            {
              context: "PURGE_GATEKEEPER",
              userId: user._id.toString(),
              taskStatus: blockingTask.status,
            },
            "Permanent purge blocked/deferred: unresolved blob cleanup task exists",
          );
          failedCount++;
          continue;
        }

        // 2. Legacy Account Reconciliation: Check if any uncleaned resume file exists
        const userResumes = await this.resumeRepo.findByUserId(user._id);
        let legacyTaskCreated = false;
        for (const r of userResumes) {
          if (r.path) {
            // Auto-enqueue missing cleanup task and defer purge
            await this.blobCleanupTaskRepo.createTask({
              user_id: user._id,
              resume_id: r._id,
              file_url: r.path,
              attempts: 1,
              status: "pending",
              attempt_state: "confirmed_failure",
              next_retry_at: now,
              error_message: "Legacy soft-deleted account reconciliation",
              error_code: "LEGACY_RECONCILED",
            });
            legacyTaskCreated = true;
          }
        }

        if (legacyTaskCreated) {
          logger.info(
            { context: "PURGE_GATEKEEPER", userId: user._id.toString() },
            "Legacy soft-deleted account reconciled: enqueued cleanup task and deferred purge",
          );
          failedCount++;
          continue;
        }

        // 3. Atomically purge all user-owned records across collections sequentially
        await runInTransaction(async (session) => {
          await this.userRepo.permanentlyDeleteUser(user._id, user.email, { session });
        });

        purgedCount++;
        logger.info(
          { context: "AUTH", userId: user._id.toString() },
          "Successfully permanently purged expired candidate account and all associated records",
        );
      } catch (purgeErr) {
        failedCount++;
        logger.error(
          {
            context: "AUTH",
            userId: user._id.toString(),
            err: purgeErr instanceof Error ? purgeErr.message : "Database purge error",
          },
          "Failed to permanently purge candidate account",
        );
      }
    }

    return {
      purged_count: purgedCount,
      failed_count: failedCount,
      message: `Purge completed: ${purgedCount} accounts permanently deleted, ${failedCount} failures.`,
    };
  }
}

/**
 * Singleton AuthService instance for application-wide authentication.
 */
export const authService = new AuthService();
