import mongoose, {
  type ClientSession,
  type HydratedDocument,
  type Types,
} from "mongoose";
import { Session } from "../models/session.model.js";

export type SessionPlatform = "web" | "android" | "ios";

export interface SessionAttributes {
  _id: Types.ObjectId;
  user_id: Types.ObjectId;
  token_hash?: string;
  device_name: string;
  platform: SessionPlatform;
  expires_at: Date;
  revoked_at: Date | null;
  last_used_at: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

/**
 * Ordinary returned session document omits sensitive token_hash.
 */
export type SessionDocument = HydratedDocument<Omit<SessionAttributes, "token_hash">>;

export interface CreateSessionInput {
  user_id: string | Types.ObjectId;
  token_hash: string;
  device_name: string;
  platform: SessionPlatform;
  expires_at: Date;
  last_used_at?: Date;
}

export interface RevokeAllResult {
  revokedCount: number;
}

export class SessionRepository {
  constructor(private readonly model: typeof Session = Session) {}

  /**
   * Creates a new session record using a pre-computed token hash.
   * Never stores or accepts raw bearer tokens.
   * Strips token_hash from the returned document to prevent accidental exposure.
   * Supports optional ClientSession.
   */
  async createSession(
    data: CreateSessionInput,
    options?: { session?: ClientSession },
  ): Promise<SessionDocument> {
    if (!data.token_hash || typeof data.token_hash !== "string" || data.token_hash.trim().length === 0) {
      throw new Error("A valid token_hash is required to create a session.");
    }

    if (!mongoose.isValidObjectId(data.user_id)) {
      throw new Error("A valid candidate user_id is required to create a session.");
    }

    const payload = {
      user_id: data.user_id,
      token_hash: data.token_hash.trim(),
      device_name: data.device_name.trim(),
      platform: data.platform,
      expires_at: data.expires_at,
      last_used_at: data.last_used_at ?? new Date(),
      revoked_at: null,
    };

    let doc;
    if (options?.session) {
      const [created] = await this.model.create([payload], {
        session: options.session,
      });
      doc = created;
    } else {
      doc = await this.model.create(payload);
    }

    const sessionDoc = doc as unknown as SessionDocument;
    if ("token_hash" in sessionDoc) {
      delete (sessionDoc as unknown as Record<string, unknown>).token_hash;
    }
    const internalDoc = sessionDoc as unknown as {
      _doc?: Record<string, unknown>;
    };
    if (internalDoc._doc && "token_hash" in internalDoc._doc) {
      delete internalDoc._doc.token_hash;
    }

    return sessionDoc;
  }

  /**
   * Finds an active (unrevoked and non-expired) session by token hash.
   * Does NOT return token_hash (enforced by schema select: false).
   * Supports optional ClientSession.
   */
  async findActiveByTokenHash(
    tokenHash: string,
    now = new Date(),
    options?: { session?: ClientSession },
  ): Promise<SessionDocument | null> {
    const query = this.model.findOne({
      token_hash: tokenHash.trim(),
      revoked_at: null,
      expires_at: { $gt: now },
    });

    if (options?.session) {
      query.session(options.session);
    }

    const doc = await query.exec();
    return doc as unknown as SessionDocument | null;
  }

  /**
   * Atomically revokes an active session by its session ID.
   * Supports optional ClientSession.
   */
  async revokeById(
    id: string | Types.ObjectId,
    revokedAt = new Date(),
    options?: { session?: ClientSession },
  ): Promise<SessionDocument | null> {
    if (!mongoose.isValidObjectId(id)) {
      return null;
    }

    const doc = await this.model
      .findOneAndUpdate(
        { _id: id, revoked_at: null },
        { $set: { revoked_at: revokedAt } },
        { returnDocument: "after", session: options?.session },
      )
      .exec();

    return doc as unknown as SessionDocument | null;
  }

  /**
   * Atomically revokes an active session by its token hash.
   * Supports optional ClientSession.
   */
  async revokeByTokenHash(
    tokenHash: string,
    revokedAt = new Date(),
    options?: { session?: ClientSession },
  ): Promise<SessionDocument | null> {
    const doc = await this.model
      .findOneAndUpdate(
        { token_hash: tokenHash.trim(), revoked_at: null },
        { $set: { revoked_at: revokedAt } },
        { returnDocument: "after", session: options?.session },
      )
      .exec();

    return doc as unknown as SessionDocument | null;
  }

  /**
   * Atomically revokes all active sessions for a candidate user.
   * Supports optional ClientSession.
   */
  async revokeAllForUser(
    userId: string | Types.ObjectId,
    revokedAt = new Date(),
    options?: { session?: ClientSession },
  ): Promise<RevokeAllResult> {
    if (!mongoose.isValidObjectId(userId)) {
      return { revokedCount: 0 };
    }

    const result = await this.model
      .updateMany(
        { user_id: userId, revoked_at: null },
        { $set: { revoked_at: revokedAt } },
        ...(options?.session ? [{ session: options.session }] : []),
      )
      .exec();

    return { revokedCount: result?.modifiedCount ?? 0 };
  }

  /**
   * Atomically updates last_used_at for an active session.
   * Supports optional ClientSession.
   */
  async touchLastUsed(
    id: string | Types.ObjectId,
    lastUsedAt = new Date(),
    options?: { session?: ClientSession },
  ): Promise<SessionDocument | null> {
    if (!mongoose.isValidObjectId(id)) {
      return null;
    }

    const doc = await this.model
      .findOneAndUpdate(
        { _id: id, revoked_at: null },
        { $set: { last_used_at: lastUsedAt } },
        { returnDocument: "after", session: options?.session },
      )
      .exec();

    return doc as unknown as SessionDocument | null;
  }
}

export const sessionRepository = new SessionRepository();
