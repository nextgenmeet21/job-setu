import mongoose, {
  type ClientSession,
  type HydratedDocument,
  type Types,
} from "mongoose";
import { SocialAccount } from "../models/social-account.model.js";
import { DuplicateSocialAccountError, isDuplicateKeyError } from "./errors.js";

export type SocialProvider = "google" | "apple";

export interface SocialAccountAttributes {
  _id: Types.ObjectId;
  user_id: Types.ObjectId;
  provider: SocialProvider;
  provider_user_id: string;
  email: string;
  is_private_email?: boolean;
  deleted_at: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export type SocialAccountDocument = HydratedDocument<SocialAccountAttributes>;

export interface CreateSocialAccountInput {
  user_id: string | Types.ObjectId;
  provider: SocialProvider;
  provider_user_id: string;
  email: string;
  is_private_email?: boolean;
}

export interface SocialQueryOptions {
  includeDeleted?: boolean;
  session?: ClientSession;
}

export class SocialAccountRepository {
  constructor(private readonly model: typeof SocialAccount = SocialAccount) {}

  /**
   * Finds a linked social account by provider and provider user ID.
   * By default, soft-deleted linkages are excluded.
   * Supports optional ClientSession.
   */
  async findByProvider(
    provider: SocialProvider,
    providerUserId: string,
    options?: SocialQueryOptions,
  ): Promise<SocialAccountDocument | null> {
    const trimmedId = providerUserId.trim();
    const filter: Record<string, unknown> = {
      provider,
      provider_user_id: trimmedId,
    };

    if (!options?.includeDeleted) {
      filter.deleted_at = null;
    }

    const query = this.model.findOne(filter);
    if (options?.session) {
      query.session(options.session);
    }

    const doc = await query.exec();
    return doc as unknown as SocialAccountDocument | null;
  }

  /**
   * Finds a linked social account for a candidate user by provider.
   * By default, soft-deleted linkages are excluded.
   * Supports optional ClientSession.
   */
  async findByUserAndProvider(
    userId: string | Types.ObjectId,
    provider: SocialProvider,
    options?: SocialQueryOptions,
  ): Promise<SocialAccountDocument | null> {
    if (!mongoose.isValidObjectId(userId)) {
      return null;
    }

    const filter: Record<string, unknown> = {
      user_id: userId,
      provider,
    };

    if (!options?.includeDeleted) {
      filter.deleted_at = null;
    }

    const query = this.model.findOne(filter);
    if (options?.session) {
      query.session(options.session);
    }

    const doc = await query.exec();
    return doc as unknown as SocialAccountDocument | null;
  }

  /**
   * Creates a provider account linkage for a candidate.
   * Supports optional ClientSession with safe [payload], { session } syntax.
   * Handles duplicate provider identity safely without masking other errors.
   */
  async create(
    data: CreateSocialAccountInput,
    options?: { session?: ClientSession },
  ): Promise<SocialAccountDocument> {
    const normalizedEmail = data.email.trim().toLowerCase();
    const trimmedProviderUserId = data.provider_user_id.trim();
    const payload: Record<string, unknown> = {
      user_id: data.user_id,
      provider: data.provider,
      provider_user_id: trimmedProviderUserId,
      email: normalizedEmail,
    };

    if (typeof data.is_private_email === "boolean") {
      payload.is_private_email = data.is_private_email;
    }

    try {
      if (options?.session) {
        const [doc] = await this.model.create([payload], {
          session: options.session,
        });
        return doc as unknown as SocialAccountDocument;
      }

      const doc = await this.model.create(payload);
      return doc as unknown as SocialAccountDocument;
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new DuplicateSocialAccountError(
          `Social account for provider "${data.provider}" and user ID "${trimmedProviderUserId}" is already linked.`,
          { cause: error },
        );
      }
      throw error;
    }
  }

  /**
   * Sets is_private_email flag to true if not already true.
   * Preserves existing flag and never overwrites true with false or null.
   */
  async setPrivateEmailFlag(
    id: Types.ObjectId | string,
    isPrivateEmail: boolean,
    options?: { session?: ClientSession },
  ): Promise<void> {
    if (!mongoose.isValidObjectId(id) || isPrivateEmail !== true) {
      return;
    }
    await this.model
      .updateOne(
        { _id: id, is_private_email: { $ne: true } },
        { $set: { is_private_email: true } },
        { session: options?.session },
      )
      .exec();
  }

  /**
   * Lists all linked providers for a candidate user.
   * By default, soft-deleted linkages are excluded.
   * Supports optional ClientSession.
   */
  async listByUserId(
    userId: string | Types.ObjectId,
    options?: SocialQueryOptions,
  ): Promise<SocialAccountDocument[]> {
    if (!mongoose.isValidObjectId(userId)) {
      return [];
    }

    const filter: Record<string, unknown> = { user_id: userId };
    if (!options?.includeDeleted) {
      filter.deleted_at = null;
    }

    const query = this.model.find(filter).sort({ createdAt: 1 });
    if (options?.session) {
      query.session(options.session);
    }

    const docs = await query.exec();
    return docs as unknown as SocialAccountDocument[];
  }

  /**
   * Soft-deletes a linked provider account for a user.
   * Supports optional ClientSession.
   */
  async softDelete(
    userId: string | Types.ObjectId,
    provider: SocialProvider,
    deletedAt = new Date(),
    options?: { session?: ClientSession },
  ): Promise<SocialAccountDocument | null> {
    if (!mongoose.isValidObjectId(userId)) {
      return null;
    }

    const doc = await this.model
      .findOneAndUpdate(
        { user_id: userId, provider, deleted_at: null },
        { $set: { deleted_at: deletedAt } },
        { returnDocument: "after", session: options?.session },
      )
      .exec();

    return doc as unknown as SocialAccountDocument | null;
  }
}

export const socialAccountRepository = new SocialAccountRepository();
