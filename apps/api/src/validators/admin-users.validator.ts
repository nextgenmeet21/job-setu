import { z } from "zod";

const OBJECT_ID_REGEX = /^[a-f\d]{24}$/i;

/**
 * Roles an admin account can hold.
 * - super_admin: full access, including admin user management and deletes.
 * - editor: content creation/editing scoped by permitted_modules.
 * - moderator: review/moderation scoped by permitted_modules.
 */
export const ADMIN_ROLES = ["super_admin", "editor", "moderator"] as const;
export type AdminRole = (typeof ADMIN_ROLES)[number];

export const ADMIN_MODULES = [
  "overview",
  "jobs",
  "organisations",
  "csv_import",
  "candidates",
  "master_data",
  "notifications",
  "settings",
  "ads",
  "activity_logs",
] as const;
export type AdminModuleKey = (typeof ADMIN_MODULES)[number];

const emptyToUndefined = (val: unknown) =>
  typeof val === "string" && val.trim() === "" ? undefined : val;

const pagedNumber = (fallback: number, min: number, max: number) =>
  z.preprocess(
    (val) => (val === undefined || val === "" ? fallback : Number(val)),
    z.number().int().min(min).max(max),
  );

const nameSchema = z
  .string({ error: "Name is required." })
  .trim()
  .min(1, "Name cannot be empty.")
  .max(100, "Name cannot exceed 100 characters.");

const emailSchema = z
  .string({ error: "Email is required." })
  .trim()
  .toLowerCase()
  .email("Invalid email address format.")
  .max(254, "Email cannot exceed 254 characters.");

const passwordSchema = z
  .string({ error: "Password is required." })
  .min(12, "Password must be at least 12 characters long.")
  .max(128, "Password cannot exceed 128 characters.");

const roleSchema = z.enum(ADMIN_ROLES, {
  error: "Role must be super_admin, editor, or moderator.",
});

const permittedModulesSchema = z
  .array(z.enum(ADMIN_MODULES))
  .max(ADMIN_MODULES.length)
  .transform((mods) => Array.from(new Set(mods)));

export const adminUserIdParamSchema = z.object({
  id: z.string().trim().regex(OBJECT_ID_REGEX, "Invalid identifier format."),
});

export const adminUserListQuerySchema = z.object({
  page: pagedNumber(1, 1, 100000),
  per_page: pagedNumber(20, 1, 100),
  search: z.preprocess(emptyToUndefined, z.string().trim().max(100).optional()),
  role: z.preprocess(emptyToUndefined, roleSchema.optional()),
});

export const adminUserCreateSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
  role: roleSchema.default("editor"),
  permitted_modules: permittedModulesSchema.optional(),
});

export const adminUserUpdateSchema = z
  .object({
    name: nameSchema.optional(),
    email: emailSchema.optional(),
    role: roleSchema.optional(),
    permitted_modules: permittedModulesSchema.optional(),
  })
  .refine(
    (data) =>
      data.name !== undefined ||
      data.email !== undefined ||
      data.role !== undefined ||
      data.permitted_modules !== undefined,
    { message: "Provide at least one field to update." },
  );

export const adminUserResetPasswordSchema = z.object({
  new_password: passwordSchema,
});

export type AdminUserListQuery = z.infer<typeof adminUserListQuerySchema>;
export type AdminUserCreateInput = z.infer<typeof adminUserCreateSchema>;
export type AdminUserUpdateInput = z.infer<typeof adminUserUpdateSchema>;
