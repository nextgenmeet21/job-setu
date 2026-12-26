import mongoose, {
  type ClientSession,
  type HydratedDocument,
  type Types,
} from "mongoose";
import { User } from "../models/user.model.js";
import {
  ActivityLog,
  BlobCleanupTask,
  CandidateCertification,
  CandidateEducation,
  CandidateExperience,
  CandidatePreference,
  CandidateProfile,
  CandidateSkill,
  Device,
  EmailOtp,
  JobAlertSubscription,
  JobMatch,
  Notification,
  NotificationSetting,
  Resume,
  SavedJob,
  Session,
  SocialAccount,
} from "../models/index.js";
import { DuplicateEmailError, isDuplicateKeyError } from "./errors.js";

export interface UserAttributes {
  _id: Types.ObjectId;
  name: string | null;
  email: string;
  email_verified_at: Date | null;
  avatar: string | null;
  onboarding_completed_at: Date | null;
  onboarding_step: number;
  status: "active" | "blocked";
  last_login_at: Date | null;
  deleted_at: Date | null;
  deletion_scheduled_at: Date | null;
  termsAcceptedAt: Date | null;
  termsVersion: string | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export type UserDocument = HydratedDocument<UserAttributes>;

export interface CreateUserInput {
  email: string;
  name?: string | null;
  avatar?: string | null;
  email_verified_at?: Date | null;
  onboarding_step?: number;
  onboarding_completed_at?: Date | null;
  status?: "active" | "blocked";
  last_login_at?: Date | null;
}

export interface SoftDeletionFields {
  deleted_at: Date | null;
  deletion_scheduled_at: Date | null;
}

export interface UserQueryOptions {
  includeDeleted?: boolean;
  session?: ClientSession;
}

export class UserRepository {
  constructor(private readonly model: typeof User = User) {}

  /**
   * Finds a candidate by normalized email address.
   * By default, soft-deleted records (deleted_at !== null) are excluded.
   * Supports optional ClientSession.
   */
  async findByEmail(
    email: string,
    options?: UserQueryOptions,
  ): Promise<UserDocument | null> {
    const normalizedEmail = email.trim().toLowerCase();
    const filter: Record<string, unknown> = { email: normalizedEmail };

    if (!options?.includeDeleted) {
      filter.deleted_at = null;
    }

    const query = this.model.findOne(filter);
    if (options?.session) {
      query.session(options.session);
    }

    const doc = await query.exec();
    return doc as unknown as UserDocument | null;
  }

  /**
   * Finds a candidate by MongoDB ObjectId.
   * By default, soft-deleted records are excluded.
   * Supports optional ClientSession.
   */
  async findById(
    id: string | Types.ObjectId,
    options?: UserQueryOptions,
  ): Promise<UserDocument | null> {
    if (!mongoose.isValidObjectId(id)) {
      return null;
    }

    const filter: Record<string, unknown> = { _id: id };
    if (!options?.includeDeleted) {
      filter.deleted_at = null;
    }

    const query = this.model.findOne(filter);
    if (options?.session) {
      query.session(options.session);
    }

    const doc = await query.exec();
    return doc as unknown as UserDocument | null;
  }

  /**
   * Creates a new candidate user with normalized email.
   * Supports optional ClientSession, using safe array syntax [document], { session }
   * to avoid Mongoose treating options as a second document.
   * Converts MongoDB E11000 duplicate-key error to DuplicateEmailError.
   */
  async create(
    data: CreateUserInput,
    options?: { session?: ClientSession },
  ): Promise<UserDocument> {
    const normalizedEmail = data.email.trim().toLowerCase();
    const payload = {
      ...data,
      email: normalizedEmail,
    };

    try {
      if (options?.session) {
        const [doc] = await this.model.create([payload], {
          session: options.session,
        });
        return doc as unknown as UserDocument;
      }

      const doc = await this.model.create(payload);
      return doc as unknown as UserDocument;
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new DuplicateEmailError(
          `A candidate with email "${normalizedEmail}" already exists.`,
          { cause: error },
        );
      }
      throw error;
    }
  }

  /**
   * Atomically updates candidate soft-deletion timestamps.
   * Enforces deleted_at: null predicate to prevent race conditions or repeated calls.
   * Supports optional ClientSession.
   */
  async updateSoftDeletion(
    id: string | Types.ObjectId,
    fields: SoftDeletionFields,
    options?: { session?: ClientSession },
  ): Promise<UserDocument | null> {
    if (!mongoose.isValidObjectId(id)) {
      return null;
    }

    const doc = await this.model
      .findOneAndUpdate(
        { _id: id, deleted_at: null },
        {
          $set: {
            deleted_at: fields.deleted_at,
            deletion_scheduled_at: fields.deletion_scheduled_at,
          },
        },
        { returnDocument: "after", session: options?.session },
      )
      .exec();

    return doc as unknown as UserDocument | null;
  }

  /**
   * Atomically restores a soft-deleted candidate account.
   * Clears deleted_at and deletion_scheduled_at timestamps.
   * Enforces deleted_at != null predicate to ensure idempotency.
   * Supports optional ClientSession.
   */
  async restoreAccount(
    id: string | Types.ObjectId,
    options?: { session?: ClientSession },
  ): Promise<UserDocument | null> {
    if (!mongoose.isValidObjectId(id)) {
      return null;
    }

    const doc = await this.model
      .findOneAndUpdate(
        { _id: id, deleted_at: { $ne: null } },
        {
          $set: {
            deleted_at: null,
            deletion_scheduled_at: null,
          },
        },
        { returnDocument: "after", session: options?.session },
      )
      .exec();

    return doc as unknown as UserDocument | null;
  }

  /**
   * Finds soft-deleted candidates whose scheduled permanent deletion deadline has arrived.
   * Supports optional ClientSession.
   */
  async findEligibleForPermanentDeletion(
    now: Date = new Date(),
    limit: number = 50,
    options?: { session?: ClientSession },
  ): Promise<UserDocument[]> {
    const filter = {
      deleted_at: { $ne: null },
      deletion_scheduled_at: { $lte: now },
    };

    const query = this.model.find(filter).limit(limit);
    if (options?.session) {
      query.session(options.session);
    }

    const docs = await query.exec();
    return docs as unknown as UserDocument[];
  }

  /**
   * Permanently deletes a candidate user and all user-owned records.
   * Preserves shared master data and system activity logs.
   * Executes sequentially within the session to satisfy ACID transaction guarantees.
   * Supports optional ClientSession.
   */
  async permanentlyDeleteUser(
    userId: string | Types.ObjectId,
    email: string,
    options?: { session?: ClientSession },
  ): Promise<void> {
    const sessionOpt = options?.session ? { session: options.session } : {};
    const normalizedEmail = email.trim().toLowerCase();

    // 1. Purge user-owned interaction & engagement data sequentially
    await ActivityLog.deleteMany({ user_id: userId }, sessionOpt).exec();
    await JobMatch.deleteMany({ user_id: userId }, sessionOpt).exec();
    await SavedJob.deleteMany({ user_id: userId }, sessionOpt).exec();
    await Device.deleteMany({ user_id: userId }, sessionOpt).exec();
    await Notification.deleteMany({ user_id: userId }, sessionOpt).exec();
    await NotificationSetting.deleteMany({ user_id: userId }, sessionOpt).exec();
    await JobAlertSubscription.deleteMany({ email: normalizedEmail }, sessionOpt).exec();

    // 2. Purge candidate profile & onboarding data sequentially
    await CandidateEducation.deleteMany({ user_id: userId }, sessionOpt).exec();
    await CandidateExperience.deleteMany({ user_id: userId }, sessionOpt).exec();
    await CandidateSkill.deleteMany({ user_id: userId }, sessionOpt).exec();
    await CandidateCertification.deleteMany({ user_id: userId }, sessionOpt).exec();
    await CandidatePreference.deleteMany({ user_id: userId }, sessionOpt).exec();
    await CandidateProfile.deleteMany({ user_id: userId }, sessionOpt).exec();

    // 3. Purge sessions, social accounts, resumes, email OTPs, and blob cleanup tasks sequentially
    await Session.deleteMany({ user_id: userId }, sessionOpt).exec();
    await SocialAccount.deleteMany({ user_id: userId }, sessionOpt).exec();
    await Resume.deleteMany({ user_id: userId }, sessionOpt).exec();
    await EmailOtp.deleteMany({ email: normalizedEmail }, sessionOpt).exec();
    await BlobCleanupTask.deleteMany({ user_id: userId }, sessionOpt).exec();

    // 4. Finally delete root user document with condition deleted_at != null to guard against race with restoration
    await this.model
      .deleteOne({ _id: userId, deleted_at: { $ne: null } }, sessionOpt)
      .exec();
  }

  /**
   * Atomically updates candidate last_login_at timestamp.
   * Supports optional ClientSession.
   */
  async updateLastLogin(
    id: string | Types.ObjectId,
    lastLoginAt = new Date(),
    options?: { session?: ClientSession },
  ): Promise<UserDocument | null> {
    if (!mongoose.isValidObjectId(id)) {
      return null;
    }

    const doc = await this.model
      .findOneAndUpdate(
        { _id: id, deleted_at: null },
        { $set: { last_login_at: lastLoginAt } },
        { returnDocument: "after", session: options?.session },
      )
      .exec();

    return doc as unknown as UserDocument | null;
  }

  /**
   * Atomically marks candidate's email as verified and updates email_verified_at timestamp.
   * Excludes soft-deleted candidates by default (deleted_at: null).
   * Supports optional ClientSession for transactional consistency.
   */
  async markEmailVerified(
    id: string | Types.ObjectId,
    verifiedAt = new Date(),
    options?: { session?: ClientSession },
  ): Promise<UserDocument | null> {
    if (!mongoose.isValidObjectId(id)) {
      return null;
    }

    const doc = await this.model
      .findOneAndUpdate(
        { _id: id, deleted_at: null },
        { $set: { email_verified_at: verifiedAt } },
        { returnDocument: "after", session: options?.session },
      )
      .exec();

    return doc as unknown as UserDocument | null;
  }

  /**
   * Atomically updates candidate profile fields (e.g. name, avatar).
   * Supports optional ClientSession.
   */
  async updateProfileFields(
    id: string | Types.ObjectId,
    fields: { name?: string | null; avatar?: string | null },
    options?: { session?: ClientSession },
  ): Promise<UserDocument | null> {
    if (!mongoose.isValidObjectId(id)) {
      return null;
    }

    const updateSet: Record<string, unknown> = {};
    if (fields.name !== undefined) {
      updateSet.name = fields.name;
    }
    if (fields.avatar !== undefined) {
      updateSet.avatar = fields.avatar;
    }

    if (Object.keys(updateSet).length === 0) {
      return this.findById(id, options);
    }

    const doc = await this.model
      .findOneAndUpdate(
        { _id: id, deleted_at: null },
        { $set: updateSet },
        { returnDocument: "after", session: options?.session },
      )
      .exec();

    return doc as unknown as UserDocument | null;
  }

  /**
   * Atomically records candidate acceptance of a Terms/Privacy version.
   */
  async acceptTermsConsent(
    id: string | Types.ObjectId,
    termsVersion: string,
    acceptedAt = new Date(),
  ): Promise<UserDocument | null> {
    if (!mongoose.isValidObjectId(id)) {
      return null;
    }

    const doc = await this.model
      .findOneAndUpdate(
        { _id: id, deleted_at: null },
        {
          $set: {
            termsAcceptedAt: acceptedAt,
            termsVersion: termsVersion.trim(),
          },
        },
        { returnDocument: "after" },
      )
      .exec();

    return doc as unknown as UserDocument | null;
  }
}

export const userRepository = new UserRepository();
