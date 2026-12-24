import mongoose, {
  type ClientSession,
  type HydratedDocument,
  type Types,
} from "mongoose";
import { EmailOtp } from "../models/email-otp.model.js";
import { isDuplicateKeyError } from "./errors.js";

export const PENDING_CODE_HASH = "PENDING_RESERVATION";
export const PENDING_RESERVATION_TTL_MS = 5 * 60 * 1000;

export interface EmailOtpAttributes {
  _id: Types.ObjectId;
  email: string;
  code_hash?: string;
  expires_at: Date;
  attempts: number;
  sent_count: number;
  last_sent_at: Date;
  ip: string;
  createdAt?: Date;
  updatedAt?: Date;
}

/**
 * Ordinary returned OTP document omits sensitive code_hash.
 */
export type EmailOtpDocument = HydratedDocument<Omit<EmailOtpAttributes, "code_hash">>;

/**
 * Explicit OTP document with code_hash selected only for cryptographic verification.
 */
export type EmailOtpDocumentWithHash = HydratedDocument<EmailOtpAttributes>;

export interface CreateOrReplaceOtpInput {
  email: string;
  code_hash: string;
  expires_at: Date;
  ip: string;
  sent_at?: Date;
  sent_count?: number;
}

export interface OtpValidationOptions {
  now?: Date;
  maxAttempts?: number;
  session?: ClientSession;
}

export interface OtpStatusOptions extends OtpValidationOptions {
  cooldownSeconds?: number;
  hourlySendLimit?: number;
}

export interface ConsumeOtpOptions {
  expectedCodeHash?: string;
  expectedOtpId?: string | Types.ObjectId;
  now?: Date;
  maxAttempts?: number;
  session?: ClientSession;
}

export interface ReserveSendSlotResult {
  reserved: boolean;
  cooldownRemaining?: number;
  previousLastSentAt?: Date | null;
  previousExpiresAt?: Date | null;
  previousCodeHash?: string | null;
  isNew?: boolean;
}

export interface ReleaseReservationOptions {
  previousLastSentAt?: Date | null;
  previousExpiresAt?: Date | null;
  previousCodeHash?: string | null;
  isNew?: boolean;
  session?: ClientSession;
}

export interface FinalizeOtpInput {
  email: string;
  code_hash: string;
  expires_at: Date;
  ip: string;
  sent_at?: Date;
}

export interface OtpStatusResult {
  exists: boolean;
  isExpired: boolean;
  isMaxAttemptsExceeded: boolean;
  isCooldownActive: boolean;
  cooldownSecondsRemaining: number;
  isHourlyLimitExceeded: boolean;
  attempts: number;
  sentCount: number;
  lastSentAt: Date | null;
  expiresAt: Date | null;
}

export class EmailOtpRepository {
  constructor(private readonly model: typeof EmailOtp = EmailOtp) { }

  /**
   * Creates or replaces an OTP record by normalized email.
   * Atomically resets attempts to 0 and updates last_sent_at to the actual send time.
   * Does NOT expose code_hash in the returned document.
   * Supports optional ClientSession.
   */
  async createOrReplace(
    input: CreateOrReplaceOtpInput,
    options?: { session?: ClientSession },
  ): Promise<EmailOtpDocument> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const sentAt = input.sent_at ?? new Date();

    const updateSet: Record<string, unknown> = {
      code_hash: input.code_hash,
      expires_at: input.expires_at,
      ip: input.ip,
      attempts: 0,
      last_sent_at: sentAt,
    };

    if (typeof input.sent_count === "number") {
      updateSet.sent_count = input.sent_count;
    }

    const update: Record<string, unknown> = {
      $set: updateSet,
    };

    if (typeof input.sent_count !== "number") {
      update.$inc = { sent_count: 1 };
    }

    const doc = await this.model
      .findOneAndUpdate(
        { email: normalizedEmail },
        update,
        {
          upsert: true,
          returnDocument: "after",
          setDefaultsOnInsert: true,
          session: options?.session,
        },
      )
      .exec();

    const otpDoc = doc as unknown as EmailOtpDocument;
    if ("code_hash" in otpDoc) {
      delete (otpDoc as unknown as Record<string, unknown>).code_hash;
    }
    const internalDoc = otpDoc as unknown as {
      _doc?: Record<string, unknown>;
    };
    if (internalDoc._doc && "code_hash" in internalDoc._doc) {
      delete internalDoc._doc.code_hash;
    }

    return otpDoc;
  }

  /**
   * Finds the latest OTP record by email without selecting code_hash.
   * Supports optional ClientSession.
   */
  async findByEmail(
    email: string,
    options?: { session?: ClientSession },
  ): Promise<EmailOtpDocument | null> {
    const normalizedEmail = email.trim().toLowerCase();
    const query = this.model.findOne({ email: normalizedEmail });
    if (options?.session) {
      query.session(options.session);
    }
    const doc = await query.exec();
    return doc as unknown as EmailOtpDocument | null;
  }

  /**
   * Atomically increments attempts on an OTP without modifying last_sent_at.
   * Supports optional ClientSession.
   */
  async incrementAttempts(
    email: string,
    options?: { session?: ClientSession },
  ): Promise<EmailOtpDocument | null> {
    const normalizedEmail = email.trim().toLowerCase();

    const doc = await this.model
      .findOneAndUpdate(
        {
          email: normalizedEmail,
          attempts: { $lt: 5 },
        },
        { $inc: { attempts: 1 } },
        { returnDocument: "after", session: options?.session },
      )
      .exec();


    return doc as unknown as EmailOtpDocument | null;
  }

  /**
   * Updates last_sent_at and increments sent_count only when an OTP is actually resent.
   * Supports optional ClientSession.
   */
  async recordResend(
    email: string,
    sentAt = new Date(),
    options?: { session?: ClientSession },
  ): Promise<EmailOtpDocument | null> {
    const normalizedEmail = email.trim().toLowerCase();
    const doc = await this.model
      .findOneAndUpdate(
        { email: normalizedEmail },
        { $set: { last_sent_at: sentAt }, $inc: { sent_count: 1 } },
        { returnDocument: "after", session: options?.session },
      )
      .exec();

    return doc as unknown as EmailOtpDocument | null;
  }

  /**
   * Enforces expiry and invalidation checks at the repository boundary.
   * Returns active, unexpired OTP only if attempts are below maxAttempts (default 5).
   * Excludes any pending reservation state.
   * Does NOT select or expose code_hash.
   * Supports optional ClientSession.
   */
  async findValidOtp(
    email: string,
    options?: OtpValidationOptions,
  ): Promise<EmailOtpDocument | null> {
    const normalizedEmail = email.trim().toLowerCase();
    const now = options?.now ?? new Date();
    const maxAttempts = options?.maxAttempts ?? 5;

    const query = this.model.findOne({
      email: normalizedEmail,
      code_hash: { $ne: PENDING_CODE_HASH },
      expires_at: { $gt: now },
      attempts: { $lt: maxAttempts },
    });

    if (options?.session) {
      query.session(options.session);
    }

    const doc = await query.exec();
    return doc as unknown as EmailOtpDocument | null;
  }

  /**
   * Enforces boundary checks and explicitly selects code_hash for cryptographic verification.
   * Uses an explicit inclusive projection to guarantee code_hash inclusion across Mongoose versions.
   * Excludes any pending reservation state.
   * Supports optional ClientSession.
   */
  async findValidOtpForVerification(
    email: string,
    options?: OtpValidationOptions,
  ): Promise<EmailOtpDocumentWithHash | null> {
    const normalizedEmail = email.trim().toLowerCase();
    const now = options?.now ?? new Date();
    const maxAttempts = options?.maxAttempts ?? 5;

    const query = this.model
      .findOne({
        email: normalizedEmail,
        code_hash: { $ne: PENDING_CODE_HASH },
        expires_at: { $gt: now },
        attempts: { $lt: maxAttempts },
      })
      .select({
        _id: 1,
        email: 1,
        code_hash: 1,
        expires_at: 1,
        attempts: 1,
        sent_count: 1,
        last_sent_at: 1,
        ip: 1,
        createdAt: 1,
        updatedAt: 1,
      });

    if (options?.session) {
      query.session(options.session);
    }

    const doc = await query.exec();
    return doc as unknown as EmailOtpDocumentWithHash | null;
  }

  /**
   * Atomically consumes a verified OTP in a single operation.
   *
   * Security & Anti-Stale Guarantees:
   * 1. Requires expectedCodeHash or expectedOtpId from the cryptographic verification step.
   * 2. Matches the exact verified record. If a newer OTP has replaced it, returns null.
   * 3. Matches only unexpired records (expires_at > now).
   * 4. Matches only records where attempts < maxAttempts.
   * 5. Uses atomic findOneAndDelete to prevent concurrent requests from consuming
   *    the same OTP twice.
   * 6. Does not leak code_hash in the returned object.
   * 7. Supports optional ClientSession for inclusion in multi-document transactions.
   */
  async consumeOtp(
    email: string,
    options: ConsumeOtpOptions,
  ): Promise<EmailOtpDocument | null> {
    if (!options?.expectedCodeHash && !options?.expectedOtpId) {
      throw new Error(
        "consumeOtp requires expectedCodeHash or expectedOtpId to prevent stale OTP consumption.",
      );
    }

    const normalizedEmail = email.trim().toLowerCase();
    const now = options.now ?? new Date();
    const maxAttempts = options.maxAttempts ?? 5;

    const filter: Record<string, unknown> = {
      email: normalizedEmail,
      expires_at: { $gt: now },
      attempts: { $lt: maxAttempts },
    };

    if (options.expectedOtpId) {
      if (!mongoose.isValidObjectId(options.expectedOtpId)) {
        return null;
      }
      filter._id = options.expectedOtpId;
    }

    if (options.expectedCodeHash) {
      filter.code_hash = options.expectedCodeHash.trim().toLowerCase();
    }

    const doc = await this.model
      .findOneAndDelete(
        filter,
        options.session ? { session: options.session } : {},
      )
      .exec();

    if (!doc) {
      return null;
    }

    const otpDoc = doc as unknown as EmailOtpDocument;
    if ("code_hash" in otpDoc) {
      delete (otpDoc as unknown as Record<string, unknown>).code_hash;
    }
    const internalDoc = otpDoc as unknown as {
      _doc?: Record<string, unknown>;
    };
    if (internalDoc._doc && "code_hash" in internalDoc._doc) {
      delete internalDoc._doc.code_hash;
    }

    return otpDoc;
  }

  /**
   * Inspects boundary state (cooldown, expiry, attempts, hourly send limit)
   * for an email address without exposing sensitive secrets.
   */
  async getOtpStatus(
    email: string,
    options?: OtpStatusOptions,
  ): Promise<OtpStatusResult> {
    const normalizedEmail = email.trim().toLowerCase();
    const now = options?.now ?? new Date();
    const maxAttempts = options?.maxAttempts ?? 5;
    const cooldownSeconds = options?.cooldownSeconds ?? 60;
    const hourlySendLimit = options?.hourlySendLimit ?? 5;

    const query = this.model
      .findOne({ email: normalizedEmail })
      .select({
        _id: 1,
        email: 1,
        code_hash: 1,
        expires_at: 1,
        attempts: 1,
        sent_count: 1,
        last_sent_at: 1,
      });

    if (options?.session) {
      query.session(options.session);
    }
    const record = await query.exec();
    if (!record) {
      return {
        exists: false,
        isExpired: true,
        isMaxAttemptsExceeded: false,
        isCooldownActive: false,
        cooldownSecondsRemaining: 0,
        isHourlyLimitExceeded: false,
        attempts: 0,
        sentCount: 0,
        lastSentAt: null,
        expiresAt: null,
      };
    }

    const lastSentMs = record.last_sent_at
      ? new Date(record.last_sent_at).getTime()
      : 0;
    const elapsedSeconds = Math.max(
      0,
      Math.floor((now.getTime() - lastSentMs) / 1000),
    );
    const cooldownRemaining = Math.max(0, cooldownSeconds - elapsedSeconds);
    const isCooldownActive = cooldownRemaining > 0;
    const isPending = record.code_hash === PENDING_CODE_HASH;
    const isExpired = isPending || new Date(record.expires_at).getTime() <= now.getTime();
    const isMaxAttemptsExceeded = (record.attempts ?? 0) >= maxAttempts;
    const isHourlyLimitExceeded = (record.sent_count ?? 0) >= hourlySendLimit;

    return {
      exists: true,
      isExpired,
      isMaxAttemptsExceeded,
      isCooldownActive,
      cooldownSecondsRemaining: cooldownRemaining,
      isHourlyLimitExceeded,
      attempts: record.attempts ?? 0,
      sentCount: record.sent_count ?? 0,
      lastSentAt: record.last_sent_at ? new Date(record.last_sent_at) : null,
      expiresAt: record.expires_at ? new Date(record.expires_at) : null,
    };
  }

  /**
   * Deletes an OTP record after successful verification.
   * Supports optional ClientSession.
   */
  async deleteByEmail(
    email: string,
    options?: { session?: ClientSession },
  ): Promise<boolean> {
    const normalizedEmail = email.trim().toLowerCase();
    const result = await this.model
      .deleteOne(
        { email: normalizedEmail },
        ...(options?.session ? [{ session: options.session }] : []),
      )
      .exec();
    return (result?.deletedCount ?? 0) > 0;
  }

  /**
   * Atomically invalidates an OTP by setting its expiration to the Unix epoch.
   * Supports optional ClientSession.
   */
  async invalidateByEmail(
    email: string,
    options?: { session?: ClientSession },
  ): Promise<EmailOtpDocument | null> {
    const normalizedEmail = email.trim().toLowerCase();
    const doc = await this.model
      .findOneAndUpdate(
        { email: normalizedEmail },
        { $set: { expires_at: new Date(0) } },
        { returnDocument: "after", session: options?.session },
      )
      .exec();

    return doc as unknown as EmailOtpDocument | null;
  }

  /**
   * Atomically reserves a send slot for an OTP request to prevent concurrent competing dispatches.
   *
   * Concurrency & Anti-Stale Guarantees:
   * 1. If no record exists, attempts atomic insert with a pending state protected by a safe TTL
   *    window (PENDING_RESERVATION_TTL_MS = 5 minutes). This prevents MongoDB's TTL index thread
   *    from purging the record during SMTP delivery while guaranteeing eventual garbage collection.
   *    If a concurrent request inserts simultaneously, MongoDB's unique email index catches
   *    the race (E11000) and safely denies the duplicate reservation.
   * 2. If a record exists and cooldown has expired (last_sent_at <= cutoff), atomically
   *    updates last_sent_at and pending code_hash in a single findOneAndUpdate. Only one concurrent request can match.
   * 3. During the reservation (before SMTP succeeds and finalizeOtp is called), code_hash is set
   *    to PENDING_CODE_HASH, ensuring verification queries strictly exclude pending records.
   */
  async reserveSendSlot(
    email: string,
    ip: string,
    cooldownSeconds = 60,
    now = new Date(),
  ): Promise<ReserveSendSlotResult> {
    const normalizedEmail = email.trim().toLowerCase();
    const cutoff = new Date(now.getTime() - cooldownSeconds * 1000);
    const pendingExpiresAt = new Date(now.getTime() + PENDING_RESERVATION_TTL_MS);

    // 1. Inspect existing document state
    const existing = await this.model
      .findOne({ email: normalizedEmail })
      .select({
        _id: 1,
        email: 1,
        code_hash: 1,
        expires_at: 1,
        attempts: 1,
        sent_count: 1,
        last_sent_at: 1,
        ip: 1,
      })
      .exec();

    if (!existing) {
      try {
        await this.model.create({
          email: normalizedEmail,
          code_hash: PENDING_CODE_HASH,
          expires_at: pendingExpiresAt, // Safe TTL survives SMTP delivery, automatically cleaned up if abandoned
          attempts: 0,
          sent_count: 0,
          last_sent_at: now,
          ip,
        });

        return {
          reserved: true,
          previousLastSentAt: null,
          previousExpiresAt: null,
          previousCodeHash: null,
          isNew: true,
        };
      } catch (error) {
        if (isDuplicateKeyError(error)) {
          // Concurrent race: Another request inserted first!
          const rival = await this.model
            .findOne({ email: normalizedEmail })
            .select({
              _id: 1,
              email: 1,
              code_hash: 1,
              expires_at: 1,
              attempts: 1,
              sent_count: 1,
              last_sent_at: 1,
              ip: 1,
            })
            .exec();
          const rivalSentMs = rival?.last_sent_at
            ? new Date(rival.last_sent_at).getTime()
            : now.getTime();
          const elapsed = Math.max(0, Math.floor((now.getTime() - rivalSentMs) / 1000));
          return {
            reserved: false,
            cooldownRemaining: Math.max(0, cooldownSeconds - elapsed),
            previousLastSentAt: rival?.last_sent_at ?? null,
            previousExpiresAt: rival?.expires_at ?? null,
            previousCodeHash: rival?.code_hash ?? null,
            isNew: false,
          };
        }
        throw error;
      }
    }

    // 2. Existing record: check cooldown before attempting atomic update
    const lastSentMs = existing.last_sent_at
      ? new Date(existing.last_sent_at).getTime()
      : 0;
    const elapsed = Math.max(0, Math.floor((now.getTime() - lastSentMs) / 1000));
    if (elapsed < cooldownSeconds) {
      return {
        reserved: false,
        cooldownRemaining: cooldownSeconds - elapsed,
        previousLastSentAt: existing.last_sent_at,
        previousExpiresAt: existing.expires_at,
        previousCodeHash: existing.code_hash,
        isNew: false,
      };
    }

    // 3. Atomically update last_sent_at only if it still matches the cutoff (concurrency guard)
    const updated = await this.model
      .findOneAndUpdate(
        {
          email: normalizedEmail,
          last_sent_at: { $lte: cutoff },
        },
        {
          $set: {
            last_sent_at: now,
            expires_at: pendingExpiresAt,
            code_hash: PENDING_CODE_HASH,
            ip,
          },
        },
        { returnDocument: "before" },
      )
      .select({
        _id: 1,
        email: 1,
        code_hash: 1,
        expires_at: 1,
        attempts: 1,
        sent_count: 1,
        last_sent_at: 1,
        ip: 1,
      })
      .exec();

    if (!updated) {
      // Another concurrent request updated last_sent_at between our check and findOneAndUpdate!
      const current = await this.model
        .findOne({ email: normalizedEmail })
        .select({
          _id: 1,
          email: 1,
          code_hash: 1,
          expires_at: 1,
          attempts: 1,
          sent_count: 1,
          last_sent_at: 1,
          ip: 1,
        })
        .exec();
      const currentSentMs = current?.last_sent_at
        ? new Date(current.last_sent_at).getTime()
        : now.getTime();
      const currentElapsed = Math.max(
        0,
        Math.floor((now.getTime() - currentSentMs) / 1000),
      );
      return {
        reserved: false,
        cooldownRemaining: Math.max(0, cooldownSeconds - currentElapsed),
        previousLastSentAt: current?.last_sent_at ?? null,
        previousExpiresAt: current?.expires_at ?? null,
        previousCodeHash: current?.code_hash ?? null,
        isNew: false,
      };
    }

    return {
      reserved: true,
      previousLastSentAt: updated.last_sent_at,
      previousExpiresAt: updated.expires_at,
      previousCodeHash: updated.code_hash,
      isNew: false,
    };
  }

  /**
   * Releases an acquired reservation when SMTP dispatch fails.
   * Guarantees that:
   * 1. If the reservation created a new inert record, it is deleted.
   * 2. If it updated an existing record, last_sent_at, expires_at, and code_hash are restored
   *    to their previous states, preventing false cooldowns or loss of previous valid OTP.
   */
  async releaseReservation(
    email: string,
    options: ReleaseReservationOptions,
  ): Promise<void> {
    const normalizedEmail = email.trim().toLowerCase();
    if (options.isNew) {
      await this.model
        .deleteOne(
          { email: normalizedEmail, code_hash: PENDING_CODE_HASH },
          ...(options.session ? [{ session: options.session }] : []),
        )
        .exec();
    } else if (options.previousLastSentAt !== undefined) {
      const updateSet: Record<string, unknown> = {
        last_sent_at: options.previousLastSentAt,
      };
      if (options.previousExpiresAt !== undefined) {
        updateSet.expires_at = options.previousExpiresAt;
      }
      if (options.previousCodeHash !== undefined) {
        updateSet.code_hash = options.previousCodeHash;
      }
      await this.model
        .findOneAndUpdate(
          { email: normalizedEmail, code_hash: PENDING_CODE_HASH },
          { $set: updateSet },
          options.session ? { session: options.session } : {},
        )
        .exec();
    }
  }

  /**
   * Finalizes an active OTP after successful SMTP dispatch.
   * Activates the record with the cryptographically verified code_hash,
   * sets the 10-minute expiry, resets attempts to 0, and increments sent_count.
   * Strips code_hash from the returned document.
   */
  async finalizeOtp(
    input: FinalizeOtpInput,
    options?: { session?: ClientSession },
  ): Promise<EmailOtpDocument> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const sentAt = input.sent_at ?? new Date();

    const doc = await this.model
      .findOneAndUpdate(
        { email: normalizedEmail },
        {
          $set: {
            code_hash: input.code_hash,
            expires_at: input.expires_at,
            ip: input.ip,
            attempts: 0,
            last_sent_at: sentAt,
          },
          $inc: { sent_count: 1 },
        },
        {
          returnDocument: "after",
          session: options?.session,
        },
      )
      .exec();

    if (!doc) {
      throw new Error(
        `Failed to finalize OTP: record for "${normalizedEmail}" not found.`,
      );
    }

    const otpDoc = doc as unknown as EmailOtpDocument;
    if ("code_hash" in otpDoc) {
      delete (otpDoc as unknown as Record<string, unknown>).code_hash;
    }
    const internalDoc = otpDoc as unknown as {
      _doc?: Record<string, unknown>;
    };
    if (internalDoc._doc && "code_hash" in internalDoc._doc) {
      delete internalDoc._doc.code_hash;
    }

    return otpDoc;
  }
}

export const emailOtpRepository = new EmailOtpRepository();
