import mongoose, {
  type ClientSession,
  type HydratedDocument,
  type Types,
} from "mongoose";
import { CandidateProfile } from "../models/candidate-profile.model.js";
import { DuplicateProfileError, isDuplicateKeyError } from "./errors.js";

export type ProfileGender = "male" | "female" | "other";

export interface CandidateProfileAttributes {
  _id: Types.ObjectId;
  user_id: Types.ObjectId;
  dob: Date | null;
  gender: ProfileGender | null;
  mobile: string | null;
  domicile_state_id: Types.ObjectId | null;
  city_id: Types.ObjectId | null;
  category_id: Types.ObjectId | null;
  is_pwbd: boolean | null;
  pwbd_type: string | null;
  is_ex_serviceman: boolean | null;
  total_experience_months: number | null;
  open_to_all_india: boolean | null;
  typing_speed_en: number | null;
  typing_speed_hi: number | null;
  completion_percent: number;
  deleted_at: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export type CandidateProfileDocument = HydratedDocument<CandidateProfileAttributes>;

export interface CreateCandidateProfileInput {
  user_id: string | Types.ObjectId;
  dob?: Date | null;
  gender?: ProfileGender | null;
  mobile?: string | null;
  domicile_state_id?: string | Types.ObjectId | null;
  city_id?: string | Types.ObjectId | null;
  category_id?: string | Types.ObjectId | null;
  is_pwbd?: boolean | null;
  pwbd_type?: string | null;
  is_ex_serviceman?: boolean | null;
  total_experience_months?: number | null;
  open_to_all_india?: boolean | null;
  typing_speed_en?: number | null;
  typing_speed_hi?: number | null;
  completion_percent?: number;
}

export interface CandidateProfileQueryOptions {
  includeDeleted?: boolean;
  session?: ClientSession;
}

export class CandidateProfileRepository {
  constructor(private readonly model: typeof CandidateProfile = CandidateProfile) {}

  /**
   * Finds a candidate profile by the user's ObjectId.
   * By default, soft-deleted profiles are excluded.
   * Supports optional ClientSession.
   */
  async findByUserId(
    userId: string | Types.ObjectId,
    options?: CandidateProfileQueryOptions,
  ): Promise<CandidateProfileDocument | null> {
    if (!mongoose.isValidObjectId(userId)) {
      return null;
    }

    const filter: Record<string, unknown> = { user_id: userId };
    if (!options?.includeDeleted) {
      filter.deleted_at = null;
    }

    const query = this.model.findOne(filter);
    if (options?.session) {
      query.session(options.session);
    }

    const doc = await query.exec();
    return doc as unknown as CandidateProfileDocument | null;
  }

  /**
   * Creates a candidate profile.
   * Uses safe [payload], { session } syntax to prevent Mongoose options interpretation bugs.
   * Converts MongoDB E11000 duplicate-key error to DuplicateProfileError.
   */
  async create(
    data: CreateCandidateProfileInput,
    options?: { session?: ClientSession },
  ): Promise<CandidateProfileDocument> {
    if (!mongoose.isValidObjectId(data.user_id)) {
      throw new Error("A valid candidate user_id is required to create a profile.");
    }

    const payload = {
      ...data,
      user_id: data.user_id,
      completion_percent: data.completion_percent ?? 0,
      deleted_at: null,
    };

    try {
      if (options?.session) {
        const [doc] = await this.model.create([payload], {
          session: options.session,
        });
        return doc as unknown as CandidateProfileDocument;
      }

      const doc = await this.model.create(payload);
      return doc as unknown as CandidateProfileDocument;
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new DuplicateProfileError(
          `A profile already exists for candidate user ID "${data.user_id.toString()}".`,
          { cause: error },
        );
      }
      throw error;
    }
  }

  /**
   * Idempotent recovery and profile resolution helper.
   *
   * Guarantees that:
   * 1. If a profile already exists for this candidate, it is returned immediately.
   * 2. If no profile exists, a default profile is created.
   * 3. If a race occurs and another request creates the profile concurrently,
   *    the duplicate-key error is caught safely, and the winning profile is returned.
   */
  async getOrCreate(
    userId: string | Types.ObjectId,
    initialData?: Partial<CreateCandidateProfileInput>,
    options?: { session?: ClientSession },
  ): Promise<CandidateProfileDocument> {
    if (!mongoose.isValidObjectId(userId)) {
      throw new Error("A valid candidate user_id is required for getOrCreate profile.");
    }

    // Step 1: Check if profile already exists
    const existing = await this.findByUserId(userId, {
      session: options?.session,
    });
    if (existing) {
      return existing;
    }

    // Step 2: Attempt creation with race-condition handling
    try {
      return await this.create(
        {
          user_id: userId,
          ...initialData,
        },
        options,
      );
    } catch (error) {
      // In MongoDB, when a write operation inside an active multi-document transaction
      // throws a duplicate-key error (E11000), MongoDB automatically marks the transaction
      // as aborted. Continuing to query or write on that aborted ClientSession will fail.
      // Therefore, if options.session is inside an active transaction, the error must be
      // re-thrown immediately so the transaction runner can abort cleanly.
      // Idempotent recovery (reading the existing profile) must occur outside the transaction.
      const isInsideActiveTransaction = Boolean(
        options?.session &&
          typeof options.session.inTransaction === "function" &&
          options.session.inTransaction(),
      );

      if (isInsideActiveTransaction) {
        throw error;
      }

      if (isDuplicateKeyError(error) || error instanceof DuplicateProfileError) {
        const winner = await this.findByUserId(userId, {
          session: options?.session,
        });
        if (winner) {
          return winner;
        }
      }
      throw error;
    }
  }
}

export const candidateProfileRepository = new CandidateProfileRepository();
