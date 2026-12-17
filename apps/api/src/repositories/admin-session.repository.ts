import mongoose, {
  type ClientSession,
  type HydratedDocument,
  type Types,
} from "mongoose";
import { AdminSession } from "../models/admin-session.model.js";

export interface AdminSessionAttributes {
  _id: Types.ObjectId;
  admin_id: Types.ObjectId;
  token_hash?: string;
  ip_address: string | null;
  user_agent: string | null;
  device_name: string | null;
  expires_at: Date;
  revoked_at: Date | null;
  last_used_at: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

/**
 * Standard returned admin session document omits sensitive token_hash.
 */
export type AdminSessionDocument = HydratedDocument<
  Omit<AdminSessionAttributes, "token_hash">
>;

export interface CreateAdminSessionInput {
  admin_id: string | Types.ObjectId;
  token_hash: string;
  ip_address?: string | null;
  user_agent?: string | null;
  device_name?: string | null;
  expires_at: Date;
  last_used_at?: Date;
}

export interface RevokeAllAdminSessionsResult {
  revokedCount: number;
}

export class AdminSessionRepository {
  constructor(private readonly model: typeof AdminSession = AdminSession) {}

  /**
   * Creates a new admin session record using a pre-computed token hash.
   * Strips token_hash from the returned document to prevent accidental exposure.
   */
  async createSession(
    data: CreateAdminSessionInput,
    options?: { session?: ClientSession },
  ): Promise<AdminSessionDocument> {
    if (
      !data.token_hash ||
      typeof data.token_hash !== "string" ||
      data.token_hash.trim().length === 0
    ) {
      throw new Error("A valid token_hash is required to create an admin session.");
    }

    if (!mongoose.isValidObjectId(data.admin_id)) {
      throw new Error("A valid admin_id is required to create an admin session.");
    }

    const payload = {
      admin_id: data.admin_id,
      token_hash: data.token_hash.trim(),
      ip_address: data.ip_address ?? null,
      user_agent: data.user_agent ?? null,
      device_name: data.device_name ?? null,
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

    const sessionDoc = doc as unknown as AdminSessionDocument;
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
   * Finds an active (unrevoked and non-expired) admin session by token hash.
   * Does NOT return token_hash (enforced by schema select: false).
   */
  async findActiveByTokenHash(
    tokenHash: string,
    options?: { session?: ClientSession; now?: Date },
  ): Promise<AdminSessionDocument | null> {
    if (!tokenHash || typeof tokenHash !== "string") {
      return null;
    }

    const now = options?.now ?? new Date();
    const query = this.model.findOne({
      token_hash: tokenHash.trim(),
      revoked_at: null,
      expires_at: { $gt: now },
    });

    if (options?.session) {
      query.session(options.session);
    }

    const doc = await query.exec();
    return (doc as unknown as AdminSessionDocument) ?? null;
  }

  /**
   * Atomically revokes an admin session by its token hash.
   */
  async revokeByTokenHash(
    tokenHash: string,
    options?: { session?: ClientSession; revokedAt?: Date },
  ): Promise<boolean> {
    if (!tokenHash || typeof tokenHash !== "string") {
      return false;
    }

    const revokedAt = options?.revokedAt ?? new Date();
    const query = this.model.updateOne(
      {
        token_hash: tokenHash.trim(),
        revoked_at: null,
      },
      {
        $set: { revoked_at: revokedAt },
      },
    );

    if (options?.session) {
      query.session(options.session);
    }

    const result = await query.exec();
    return result.modifiedCount > 0;
  }

  /**
   * Atomically revokes all active sessions for a specific admin.
   */
  async revokeAllForAdmin(
    adminId: string | Types.ObjectId,
    options?: { session?: ClientSession; revokedAt?: Date },
  ): Promise<RevokeAllAdminSessionsResult> {
    if (!mongoose.isValidObjectId(adminId)) {
      throw new Error("A valid admin_id is required to revoke admin sessions.");
    }

    const revokedAt = options?.revokedAt ?? new Date();
    const query = this.model.updateMany(
      {
        admin_id: adminId,
        revoked_at: null,
      },
      {
        $set: { revoked_at: revokedAt },
      },
    );

    if (options?.session) {
      query.session(options.session);
    }

    const result = await query.exec();
    return { revokedCount: result.modifiedCount };
  }

  /**
   * Atomically revokes all active sessions for an admin except the given one.
   */
  async revokeOthersForAdmin(
    adminId: string | Types.ObjectId,
    keepSessionId: string | Types.ObjectId,
  ): Promise<RevokeAllAdminSessionsResult> {
    if (!mongoose.isValidObjectId(adminId) || !mongoose.isValidObjectId(keepSessionId)) {
      throw new Error("Valid admin_id and session id are required to revoke admin sessions.");
    }

    const result = await this.model
      .updateMany(
        { admin_id: adminId, _id: { $ne: keepSessionId }, revoked_at: null },
        { $set: { revoked_at: new Date() } },
      )
      .exec();
    return { revokedCount: result.modifiedCount };
  }

  /**
   * Updates last_used_at timestamp on an admin session.
   */
  async touchLastUsed(
    sessionId: string | Types.ObjectId,
    options?: { session?: ClientSession; now?: Date },
  ): Promise<boolean> {
    if (!mongoose.isValidObjectId(sessionId)) {
      return false;
    }

    const now = options?.now ?? new Date();
    const query = this.model.updateOne(
      {
        _id: sessionId,
        revoked_at: null,
      },
      {
        $set: { last_used_at: now },
      },
    );

    if (options?.session) {
      query.session(options.session);
    }

    const result = await query.exec();
    return result.modifiedCount > 0;
  }
}

export const adminSessionRepository = new AdminSessionRepository();
