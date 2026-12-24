import { Types } from "mongoose";
import { Admin } from "../../models/admin.model.js";
import {
  activityLogRepository,
  adminSessionRepository,
  isDuplicateKeyError,
  type ActivityLogRepository,
  type AdminSessionRepository,
} from "../../repositories/index.js";
import { hashPassword } from "../../utils/admin-crypto.js";
import type {
  AdminUserCreateInput,
  AdminUserListQuery,
  AdminUserUpdateInput,
} from "../../validators/admin-users.validator.js";
import { AdminPanelError, type AuditContext } from "./admin-panel.service.js";

export interface AdminUserDto {
  id: string;
  name: string;
  email: string;
  role: string;
  permitted_modules: string[];
  two_factor_enabled: boolean;
  last_login_at: string | null;
  created_at: string | null;
}

interface AdminLean {
  _id: Types.ObjectId;
  name: string;
  email: string;
  role: string;
  permitted_modules?: string[];
  two_factor_enabled?: boolean;
  last_login_at?: Date | null;
  createdAt?: Date;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function toDto(doc: AdminLean): AdminUserDto {
  return {
    id: doc._id.toString(),
    name: doc.name,
    email: doc.email,
    role: doc.role,
    permitted_modules: Array.isArray(doc.permitted_modules)
      ? doc.permitted_modules
      : [],
    two_factor_enabled: doc.two_factor_enabled ?? false,
    last_login_at: doc.last_login_at ? new Date(doc.last_login_at).toISOString() : null,
    created_at: doc.createdAt ? new Date(doc.createdAt).toISOString() : null,
  };
}

export interface AdminUsersServiceDependencies {
  model?: typeof Admin;
  sessions?: AdminSessionRepository;
  activity?: ActivityLogRepository;
  hash?: (password: string) => Promise<string>;
}

/**
 * Admin user management (super_admin only at the route layer).
 * Deletes are soft (deleted_at) so the audit trail keeps resolving admin ids.
 * Safety rules: no self delete / self role change / self password reset here,
 * and the last active super_admin can never be demoted or deleted.
 */
export class AdminUsersService {
  private readonly model: typeof Admin;
  private readonly sessions: AdminSessionRepository;
  private readonly activity: ActivityLogRepository;
  private readonly hash: (password: string) => Promise<string>;

  constructor(deps: AdminUsersServiceDependencies = {}) {
    this.model = deps.model ?? Admin;
    this.sessions = deps.sessions ?? adminSessionRepository;
    this.activity = deps.activity ?? activityLogRepository;
    this.hash = deps.hash ?? hashPassword;
  }

  public async list(query: AdminUserListQuery) {
    const filter: Record<string, unknown> = { deleted_at: null };
    if (query.role) {
      filter.role = query.role;
    }
    if (query.search) {
      const rx = new RegExp(escapeRegex(query.search), "i");
      filter.$or = [{ name: rx }, { email: rx }];
    }

    const skip = (query.page - 1) * query.per_page;
    const [total, docs] = await Promise.all([
      this.model.countDocuments(filter),
      this.model
        .find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(query.per_page)
        .lean(),
    ]);

    return {
      items: (docs as unknown as AdminLean[]).map(toDto),
      meta: {
        current_page: query.page,
        last_page: Math.max(1, Math.ceil(total / query.per_page)),
        per_page: query.per_page,
        total,
      },
    };
  }

  public async get(id: string): Promise<AdminUserDto> {
    const doc = await this.findActive(id);
    return toDto(doc);
  }

  public async create(input: AdminUserCreateInput, audit: AuditContext): Promise<AdminUserDto> {
    const password_hash = await this.hash(input.password);

    const permittedModules =
      input.role === "super_admin" ? [] : (input.permitted_modules ?? []);

    let created;
    try {
      created = await this.model.create({
        name: input.name,
        email: input.email,
        password_hash,
        role: input.role,
        permitted_modules: permittedModules,
        two_factor_enabled: false,
        last_login_at: null,
        deleted_at: null,
      });
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new AdminPanelError("An admin with this email already exists.", 409, "email");
      }
      throw error;
    }

    await this.activity.logActivity({
      admin_id: audit.adminId,
      action: "create",
      subject_type: "Admin",
      subject_id: created._id,
      description: `Created admin "${input.name}" (${input.role})`,
      changes: {
        email: input.email,
        role: input.role,
        permitted_modules: permittedModules,
      },
      ip_address: audit.ip ?? null,
      user_agent: audit.userAgent ?? null,
    });

    return toDto(created.toObject() as unknown as AdminLean);
  }

  public async update(
    id: string,
    input: AdminUserUpdateInput,
    audit: AuditContext,
  ): Promise<AdminUserDto> {
    const existing = await this.findActive(id);
    const isSelf = String(audit.adminId) === id;

    if (input.role !== undefined && input.role !== existing.role) {
      if (isSelf) {
        throw new AdminPanelError("You cannot change your own role.", 403, "role");
      }
      if (existing.role === "super_admin") {
        await this.assertAnotherSuperAdminExists(id, "demote");
      }
    }

    const set: Record<string, unknown> = {};
    const before: Record<string, unknown> = {};
    const after: Record<string, unknown> = {};
    for (const key of ["name", "email", "role"] as const) {
      const next = input[key];
      if (next !== undefined && next !== existing[key]) {
        set[key] = next;
        before[key] = existing[key];
        after[key] = next;
      }
    }
    const effectiveRole = (input.role ?? existing.role) as string;
    if (effectiveRole === "super_admin") {
      if ((existing.permitted_modules?.length ?? 0) > 0) {
        set.permitted_modules = [];
        before.permitted_modules = existing.permitted_modules ?? [];
        after.permitted_modules = [];
      }
    } else if (input.permitted_modules !== undefined) {
      const existingMods = Array.isArray(existing.permitted_modules)
        ? existing.permitted_modules
        : [];
      const sameMods =
        existingMods.length === input.permitted_modules.length &&
        existingMods.every((m, idx) => m === input.permitted_modules?.[idx]);
      if (!sameMods) {
        set.permitted_modules = input.permitted_modules;
        before.permitted_modules = existingMods;
        after.permitted_modules = input.permitted_modules;
      }
    }

    if (Object.keys(set).length === 0) {
      return toDto(existing);
    }

    let updated;
    try {
      updated = await this.model
        .findOneAndUpdate(
          { _id: new Types.ObjectId(id), deleted_at: null },
          { $set: set },
          { returnDocument: "after" },
        )
        .lean();
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new AdminPanelError("An admin with this email already exists.", 409, "email");
      }
      throw error;
    }
    if (!updated) {
      throw new AdminPanelError("Admin user not found.", 404);
    }

    await this.activity.logActivity({
      admin_id: audit.adminId,
      action: "update",
      subject_type: "Admin",
      subject_id: id,
      description: `Updated admin "${existing.name}"`,
      changes: { before, after },
      ip_address: audit.ip ?? null,
      user_agent: audit.userAgent ?? null,
    });

    return toDto(updated as unknown as AdminLean);
  }

  public async remove(id: string, audit: AuditContext) {
    if (String(audit.adminId) === id) {
      throw new AdminPanelError("You cannot delete your own account.", 403);
    }
    const existing = await this.findActive(id);
    if (existing.role === "super_admin") {
      await this.assertAnotherSuperAdminExists(id, "delete");
    }

    const result = await this.model.updateOne(
      { _id: new Types.ObjectId(id), deleted_at: null },
      { $set: { deleted_at: new Date() } },
    );
    if (result.modifiedCount === 0) {
      throw new AdminPanelError("Admin user not found.", 404);
    }

    // A removed admin must not keep any live session.
    await this.sessions.revokeAllForAdmin(id);

    await this.activity.logActivity({
      admin_id: audit.adminId,
      action: "delete",
      subject_type: "Admin",
      subject_id: id,
      description: `Deleted admin "${existing.name}" (${existing.email})`,
      ip_address: audit.ip ?? null,
      user_agent: audit.userAgent ?? null,
    });

    return { deleted: true, id };
  }

  public async resetPassword(id: string, newPassword: string, audit: AuditContext) {
    if (String(audit.adminId) === id) {
      throw new AdminPanelError(
        "Use Change Password in your profile to update your own password.",
        403,
      );
    }
    const existing = await this.findActive(id);
    const password_hash = await this.hash(newPassword);

    const result = await this.model.updateOne(
      { _id: new Types.ObjectId(id), deleted_at: null },
      { $set: { password_hash } },
    );
    if (result.modifiedCount === 0) {
      throw new AdminPanelError("Admin user not found.", 404);
    }

    // Force re-login everywhere after a password reset.
    const { revokedCount } = await this.sessions.revokeAllForAdmin(id);

    await this.activity.logActivity({
      admin_id: audit.adminId,
      action: "update",
      subject_type: "Admin",
      subject_id: id,
      description: `Reset password for admin "${existing.name}"`,
      changes: { password_reset: true, sessions_revoked: revokedCount },
      ip_address: audit.ip ?? null,
      user_agent: audit.userAgent ?? null,
    });

    return { reset: true, id, sessions_revoked: revokedCount };
  }

  private async findActive(id: string): Promise<AdminLean> {
    const doc = await this.model
      .findOne({ _id: new Types.ObjectId(id), deleted_at: null })
      .lean();
    if (!doc) {
      throw new AdminPanelError("Admin user not found.", 404);
    }
    return doc as unknown as AdminLean;
  }

  private async assertAnotherSuperAdminExists(id: string, action: "demote" | "delete") {
    const others = await this.model.countDocuments({
      role: "super_admin",
      deleted_at: null,
      _id: { $ne: new Types.ObjectId(id) },
    });
    if (others === 0) {
      throw new AdminPanelError(
        `Cannot ${action} the last active super admin.`,
        409,
      );
    }
  }
}

export const adminUsersService = new AdminUsersService();
