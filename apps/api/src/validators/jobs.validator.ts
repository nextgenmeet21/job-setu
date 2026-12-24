import { z } from "zod";

const OBJECT_ID_REGEX = /^[a-f\d]{24}$/i;

export const publicJobsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  per_page: z.coerce.number().int().min(1).max(60).default(12),
  search: z.string().trim().max(120).optional().default(""),
  organization: z.string().trim().max(120).optional().default(""),
  organisation: z.string().trim().max(160).optional().default(""),
  organisation_type: z.string().trim().max(160).optional().default(""),
  location: z.string().trim().max(120).optional().default(""),
  qualification: z.string().trim().max(120).optional().default(""),
  category: z.string().trim().max(120).optional().default(""),
  employmentType: z.string().trim().max(80).optional().default(""),
  last_date_from: z.iso.date().optional(),
  last_date_to: z.iso.date().optional(),
  job_status: z.enum(["open", "expired"]).optional(),
  only_eligible: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
  sort: z
    .enum(["newest", "closing_soon", "most_vacancies"])
    .optional()
    .default("newest"),
});

export const jobSlugParamSchema = z.object({
  slug: z.string().trim().min(1).max(240),
});

export const jobObjectIdParamSchema = z.object({
  id: z.string().trim().regex(OBJECT_ID_REGEX, "Invalid job identifier."),
});

export const candidateJobsPaginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  per_page: z.coerce.number().int().min(1).max(50).default(20),
});
