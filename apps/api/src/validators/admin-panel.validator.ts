import { z } from "zod";

const OBJECT_ID_REGEX = /^[a-f\d]{24}$/i;
const objectIdSchema = z
  .string()
  .trim()
  .regex(OBJECT_ID_REGEX, "Invalid identifier format.");

const optionalNullableString = (max = 500) =>
  z
    .preprocess((val) => {
      if (typeof val !== "string") return null;
      const trimmed = val.trim();
      return trimmed === "" ? null : trimmed;
    }, z.string().max(max).nullable())
    .optional()
    .transform((v) => v ?? null);

const optionalNullableUrl = z
  .preprocess((val) => {
    if (typeof val !== "string") return null;
    const trimmed = val.trim();
    return trimmed === "" ? null : trimmed;
  }, z.string().url("Please enter a valid http(s) URL.").refine((u) => /^https?:\/\//i.test(u), "URL must start with http:// or https://").nullable())
  .optional()
  .transform((v) => v ?? null);

const optionalNullableObjectId = z
  .preprocess(
    (val) => (val === "" || val === undefined || val === null ? null : val),
    objectIdSchema.nullable(),
  )
  .optional()
  .transform((v) => v ?? null);

const optionalNullableDate = z
  .preprocess((val) => {
    if (val === "" || val === undefined || val === null) return null;
    return val;
  }, z.string().refine((v) => !Number.isNaN(Date.parse(v)), "Invalid date value.").nullable())
  .optional()
  .transform((v) => v ?? null);

const optionalNullableInt = (min: number, max: number) =>
  z
    .preprocess(
      (val) =>
        val === "" || val === undefined || val === null ? null : Number(val),
      z.number().int().min(min).max(max).nullable(),
    )
    .optional()
    .transform((v) => v ?? null);

const optionalNullableNumber = (min: number, max: number) =>
  z
    .preprocess(
      (val) =>
        val === "" || val === undefined || val === null ? null : Number(val),
      z.number().min(min).max(max).nullable(),
    )
    .optional()
    .transform((v) => v ?? null);

export const adminIdParamSchema = z.object({
  id: objectIdSchema,
});

export const adminListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  per_page: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(120).optional().default(""),
});

export const adminOrganisationQuerySchema = adminListQuerySchema.extend({
  organisation_type_id: objectIdSchema.optional(),
  state_id: objectIdSchema.optional(),
});

export const adminOrganisationBodySchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Organisation name must be at least 2 characters.")
      .max(180),
    slug: optionalNullableString(180),
    organisation_type_id: objectIdSchema,
    state_id: optionalNullableObjectId,
    logo: optionalNullableUrl,
    website: optionalNullableUrl,
    is_active: z.boolean().optional(),
  })
  .strict();

export const adminJobPostInputSchema = z.object({
  post_name: z.string().trim().min(1).max(160),
  vacancies: z.coerce.number().int().min(1).max(1000000),
  category_split: z.record(z.string(), z.number().int().min(0)).nullable().optional(),
});

export const adminJobAgeRelaxationInputSchema = z.object({
  category_id: objectIdSchema,
  years: z.coerce.number().int().min(0).max(50),
});

const filterDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD.").optional();

export const adminJobsQuerySchema = adminListQuerySchema.extend({
  status: z.enum(["draft", "published", "expired", "archived"]).optional(),
  organisation_id: objectIdSchema.optional(),
  organisation_type_id: objectIdSchema.optional(),
  last_date_from: filterDate,
  last_date_to: filterDate,
  attention: z
    .enum(["closing_7d", "expired_published", "incomplete"])
    .optional(),
  is_featured: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === "true")),
});

export const adminJobBodySchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(3, "Job title must be at least 3 characters.")
      .max(240),
    slug: optionalNullableString(240),
    organisation_id: objectIdSchema,
    department: optionalNullableString(180),
    advt_no: optionalNullableString(120),
    notification_date: optionalNullableDate,
    total_vacancies: optionalNullableInt(1, 1000000),
    pay_scale: optionalNullableString(160),
    salary_min: optionalNullableInt(0, 100000000),
    salary_max: optionalNullableInt(0, 100000000),
    start_date: optionalNullableDate,
    last_date: optionalNullableDate,
    fee_last_date: optionalNullableDate,
    exam_date_text: optionalNullableString(160),
    fee_text: optionalNullableString(500),
    min_age: optionalNullableInt(14, 70),
    max_age: optionalNullableInt(14, 80),
    age_cutoff_date: optionalNullableDate,
    min_percent: optionalNullableNumber(0, 100),
    final_year_allowed: z.boolean().default(false),
    min_experience_months: optionalNullableInt(0, 600),
    eligibility_html: optionalNullableString(20000),
    selection_html: optionalNullableString(20000),
    how_to_apply_html: optionalNullableString(20000),
    notification_url: optionalNullableUrl,
    apply_url: optionalNullableUrl,
    official_website: optionalNullableUrl,
    meta_title: optionalNullableString(180),
    meta_description: optionalNullableString(320),
    status: z.enum(["draft", "published", "expired", "archived"]).default("draft"),
    is_featured: z.boolean().default(false),

    // Relational / eligibility arrays
    degree_ids: z.array(objectIdSchema).max(50).default([]),
    specialisation_ids: z.array(objectIdSchema).max(80).default([]),
    state_ids: z.array(objectIdSchema).max(36).default([]),
    domicile_state_ids: z.array(objectIdSchema).max(36).default([]),
    job_role_ids: z.array(objectIdSchema).max(30).default([]),
    certification_ids: z.array(objectIdSchema).max(30).default([]),
    posts: z.array(adminJobPostInputSchema).max(100).default([]),
    age_relaxations: z.array(adminJobAgeRelaxationInputSchema).max(20).default([]),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (
      data.salary_min !== null &&
      data.salary_max !== null &&
      data.salary_max < data.salary_min
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["salary_max"],
        message: "Maximum salary must be greater than or equal to minimum salary.",
      });
    }
    if (
      data.min_age !== null &&
      data.max_age !== null &&
      data.max_age < data.min_age
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["max_age"],
        message: "Maximum age must be greater than or equal to minimum age.",
      });
    }
    if (
      data.start_date &&
      data.last_date &&
      new Date(data.last_date) < new Date(data.start_date)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["last_date"],
        message: "Last application date must be on or after start date.",
      });
    }
  });

export const adminJobStatusPatchSchema = z
  .object({
    status: z.enum(["draft", "published", "expired", "archived"]).optional(),
    is_featured: z.boolean().optional(),
  })
  .strict()
  .refine(
    (data) => data.status !== undefined || data.is_featured !== undefined,
    { message: "Provide status or is_featured to update." },
  );

export const adminJobBulkSchema = z
  .object({
    ids: z.array(objectIdSchema).min(1).max(100),
    action: z.enum(["publish", "unpublish", "archive", "delete"]),
  })
  .strict();

export const adminCsvImportSchema = z
  .object({
    csv_text: z
      .string()
      .trim()
      .min(10, "CSV content is required.")
      .max(2_000_000, "CSV payload exceeds 2 MB limit."),
    filename: z.string().trim().max(180).default("jobs-import.csv"),
    preview: z.boolean().default(true),
    publish_on_import: z.boolean().default(false),
  })
  .strict();

export const adminCandidatesQuerySchema = adminListQuerySchema.extend({
  state_id: objectIdSchema.optional(),
  degree_id: objectIdSchema.optional(),
  signup_from: filterDate,
  signup_to: filterDate,
  status: z.enum(["active", "blocked"]).optional(),
  onboarding_completed: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === "true")),
});

export const adminCandidateStatusSchema = z
  .object({
    status: z.enum(["active", "blocked"]),
  })
  .strict();

export const adminMasterResourceSchema = z.enum([
  "skills",
  "certifications",
  "job-roles",
  "states",
  "cities",
  "categories",
  "qualification-levels",
  "degrees",
  "specialisations",
  "organisation-types",
]);

export const adminMasterResourceParamSchema = z.object({
  resource: adminMasterResourceSchema,
});

export const adminMasterQuerySchema = adminListQuerySchema.extend({
  per_page: z.coerce.number().int().min(1).max(200).default(100),
  include_inactive: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
});

export const adminMasterIdParamSchema = z.object({
  resource: adminMasterResourceSchema,
  id: objectIdSchema,
});

export const adminMasterBodySchema = z
  .object({
    name: z.string().trim().min(1, "Name is required.").max(180),
    code: optionalNullableString(10),
    issuing_authority: optionalNullableString(180),
    sort_order: optionalNullableInt(0, 9999),
    relaxation_years: optionalNullableInt(0, 50),
    state_id: optionalNullableObjectId,
    degree_id: optionalNullableObjectId,
    qualification_level_id: optionalNullableObjectId,
    is_active: z.boolean().optional(),
  })
  .strict();
