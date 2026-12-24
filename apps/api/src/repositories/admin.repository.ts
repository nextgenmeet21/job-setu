import mongoose, {
  type ClientSession,
  type HydratedDocument,
  type Types,
} from "mongoose";
import { Admin } from "../models/admin.model.js";
import { DuplicateEmailError, isDuplicateKeyError } from "./errors.js";

export interface AdminAttributes {
  _id: Types.ObjectId;
  name: string;
  email: string;
  password_hash?: string;
  role: string;
  permitted_modules?: string[];
  two_factor_secret?: string | null;
  two_factor_enabled: boolean;
  last_login_at: Date | null;
  deleted_at: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export type AdminDocument = HydratedDocument<AdminAttributes>;

export interface CreateAdminInput {
  name: string;
  email: string;
  password_hash: string;
  role?: string;
  permitted_modules?: string[];
  two_factor_secret?: string | null;
  two_factor_enabled?: boolean;
}

export interface UpdateAdminProfileInput {
  name?: string;
  email?: string;
}

export class AdminRepository {
  constructor(private readonly model: typeof Admin = Admin) {}

  /**
   * Finds an active (non-deleted) admin by email address.
   * Optionally includes password_hash and two_factor_secret for authentication.
   */
  async findByEmail(
    email: string,
    includeSecrets: boolean = false,
    options?: { session?: ClientSession },
  ): Promise<AdminDocument | null> {
    if (!email || typeof email !== "string" || email.trim().length === 0) {
      return null;
    }

    const query = this.model.findOne({
      email: email.toLowerCase().trim(),
      deleted_at: null,
    });

    if (includeSecrets) {
      query.select("+password_hash +two_factor_secret");
    }

    if (options?.session) {
      query.session(options.session);
    }

    const doc = await query.exec();
    return (doc as unknown as AdminDocument) ?? null;
  }

  /**
   * Finds an active (non-deleted) admin by ID.
   * Optionally includes secrets.
   */
  async findById(
    id: string | Types.ObjectId,
    includeSecrets: boolean = false,
    options?: { session?: ClientSession },
  ): Promise<AdminDocument | null> {
    if (!mongoose.isValidObjectId(id)) {
      return null;
    }

    const query = this.model.findOne({
      _id: id,
      deleted_at: null,
    });

    if (includeSecrets) {
      query.select("+password_hash +two_factor_secret");
    }

    if (options?.session) {
      query.session(options.session);
    }

    const doc = await query.exec();
    return (doc as unknown as AdminDocument) ?? null;
  }

  /**
   * Creates a new admin record.
   */
  async createAdmin(
    data: CreateAdminInput,
    options?: { session?: ClientSession },
  ): Promise<AdminDocument> {
    const payload = {
      name: data.name.trim(),
      email: data.email.toLowerCase().trim(),
      password_hash: data.password_hash,
      role: data.role?.trim() || "super_admin",
      permitted_modules: data.permitted_modules ?? [],
      two_factor_secret: data.two_factor_secret ?? null,
      two_factor_enabled: data.two_factor_enabled ?? false,
      last_login_at: null,
      deleted_at: null,
    };

    try {
      let doc;
      if (options?.session) {
        const [created] = await this.model.create([payload], {
          session: options.session,
        });
        doc = created;
      } else {
        doc = await this.model.create(payload);
      }
      return doc as unknown as AdminDocument;
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new DuplicateEmailError(payload.email);
      }
      throw error;
    }
  }

  /**
   * Updates an admin's password hash.
   */
  async updatePassword(
    id: string | Types.ObjectId,
    newPasswordHash: string,
    options?: { session?: ClientSession },
  ): Promise<boolean> {
    if (!mongoose.isValidObjectId(id)) {
      return false;
    }

    const query = this.model.updateOne(
      { _id: id, deleted_at: null },
      { $set: { password_hash: newPasswordHash } },
    );

    if (options?.session) {
      query.session(options.session);
    }

    const result = await query.exec();
    return result.modifiedCount > 0;
  }

  /**
   * Updates an admin's last_login_at timestamp.
   */
  async updateLastLogin(
    id: string | Types.ObjectId,
    lastLoginAt: Date = new Date(),
    options?: { session?: ClientSession },
  ): Promise<boolean> {
    if (!mongoose.isValidObjectId(id)) {
      return false;
    }

    const query = this.model.updateOne(
      { _id: id, deleted_at: null },
      { $set: { last_login_at: lastLoginAt } },
    );

    if (options?.session) {
      query.session(options.session);
    }

    const result = await query.exec();
    return result.modifiedCount > 0;
  }

  /**
   * Updates two-factor authentication configuration.
   */
  async updateTwoFactor(
    id: string | Types.ObjectId,
    enabled: boolean,
    secret?: string | null,
    options?: { session?: ClientSession },
  ): Promise<boolean> {
    if (!mongoose.isValidObjectId(id)) {
      return false;
    }

    const update: Record<string, unknown> = {
      two_factor_enabled: enabled,
    };
    if (secret !== undefined) {
      update.two_factor_secret = secret;
    }

    const query = this.model.updateOne(
      { _id: id, deleted_at: null },
      { $set: update },
    );

    if (options?.session) {
      query.session(options.session);
    }

    const result = await query.exec();
    return result.modifiedCount > 0;
  }

  /**
   * Updates admin profile fields (name, email).
   */
  async updateProfile(
    id: string | Types.ObjectId,
    data: UpdateAdminProfileInput,
    options?: { session?: ClientSession },
  ): Promise<AdminDocument | null> {
    if (!mongoose.isValidObjectId(id)) {
      return null;
    }

    const update: Record<string, unknown> = {};
    if (data.name !== undefined) {
      update.name = data.name.trim();
    }
    if (data.email !== undefined) {
      update.email = data.email.toLowerCase().trim();
    }

    try {
      const query = this.model.findOneAndUpdate(
        { _id: id, deleted_at: null },
        { $set: update },
        { returnDocument: "after" },
      );

      if (options?.session) {
        query.session(options.session);
      }

      const doc = await query.exec();
      return (doc as unknown as AdminDocument) ?? null;
    } catch (error) {
      if (isDuplicateKeyError(error) && data.email) {
        throw new DuplicateEmailError(data.email);
      }
      throw error;
    }
  }
}

export const adminRepository = new AdminRepository();
