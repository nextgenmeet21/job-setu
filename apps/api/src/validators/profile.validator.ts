import { z } from "zod";

const OBJECT_ID_REGEX = /^[a-f\d]{24}$/i;

const objectIdSchema = z
  .string()
  .trim()
  .regex(OBJECT_ID_REGEX, "Invalid identifier format.");

const optionalNullableObjectId = z.preprocess(
  (val) => (val === "" || val === undefined ? null : val),
  objectIdSchema.nullable(),
);

const optionalNullableNumber = (schema: z.ZodNumber) =>
  z.preprocess(
    (val) => (val === "" || val === undefined || val === null ? null : Number(val)),
    schema.nullable(),
  );

export const educationLevelEnum = z.enum([
  "10th",
  "12th",
  "Diploma",
  "Graduation",
  "Post-graduation",
  "PhD",
]);

export const basicProfileSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Full name must be at least 2 characters.")
      .max(100, "Full name cannot exceed 100 characters."),
    dob: z
      .string()
      .trim()
      .refine((val) => !Number.isNaN(Date.parse(val)), {
        message: "Please provide a valid date of birth.",
      })
      .refine((val) => !(Date.parse(val) > Date.now()), {
        message: "Date of birth cannot be in the future.",
      }),
    gender: z.enum(["male", "female", "other"]),
    mobile: z
      .preprocess((val) => {
        if (typeof val !== "string") return null;
        const trimmed = val.trim();
        return trimmed === "" ? null : trimmed;
      }, z.string().regex(/^[6-9]\d{9}$/, "Mobile number must be a valid 10-digit Indian mobile number.").nullable())
      .optional()
      .transform((v) => v ?? null),
    domicile_state_id: objectIdSchema,
    city_id: optionalNullableObjectId.optional().transform((v) => v ?? null),
  })
  .strict();

export const categoryProfileSchema = z
  .object({
    category_id: objectIdSchema,
    is_pwbd: z.boolean(),
    pwbd_type: z
      .preprocess((val) => {
        if (typeof val !== "string") return null;
        const trimmed = val.trim();
        return trimmed === "" ? null : trimmed;
      }, z.string().nullable())
      .optional()
      .transform((v) => v ?? null),
    is_ex_serviceman: z.boolean(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.is_pwbd && !data.pwbd_type) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["pwbd_type"],
        message: "Please specify PwBD benchmark disability type.",
      });
    }
  });

export const educationBodySchema = z
  .object({
    level: educationLevelEnum,
    degree_id: optionalNullableObjectId.optional().transform((v) => v ?? null),
    specialisation_id: optionalNullableObjectId
      .optional()
      .transform((v) => v ?? null),
    institution: z
      .string()
      .trim()
      .min(2, "University or board name is required.")
      .max(160, "Institution name cannot exceed 160 characters."),
    passing_year: z.coerce
      .number()
      .int("Passing year must be a whole number.")
      .min(1965, "Passing year must be 1965 or later.")
      .max(new Date().getFullYear() + 5, "Passing year is too far in the future."),
    status: z.enum(["completed", "final_year"]),
    score_type: z
      .preprocess(
        (val) => (val === "" || val === undefined ? null : val),
        z.enum(["percent", "cgpa"]).nullable(),
      )
      .optional()
      .transform((v) => v ?? null),
    score: optionalNullableNumber(z.number())
      .optional()
      .transform((v) => v ?? null),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.status === "completed") {
      if (!data.score_type) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["score_type"],
          message: "Select Percentage or CGPA for completed education.",
        });
      }
      if (data.score === null || Number.isNaN(data.score)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["score"],
          message: "Enter your percentage or CGPA.",
        });
      } else if (data.score_type === "percent" && (data.score < 0 || data.score > 100)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["score"],
          message: "Percentage must be between 0 and 100.",
        });
      } else if (data.score_type === "cgpa" && (data.score < 0 || data.score > 10)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["score"],
          message: "CGPA must be between 0 and 10.",
        });
      }
    }
  });

export const itemIdParamSchema = z.object({
  id: objectIdSchema,
});

export const skillsProfileSchema = z
  .object({
    skill_ids: z.array(objectIdSchema).max(30, "Select up to 30 skills.").default([]),
    custom_skills: z
      .array(
        z
          .string()
          .trim()
          .min(1)
          .max(60, "Custom skill cannot exceed 60 characters."),
      )
      .max(15, "Add up to 15 custom skills.")
      .default([]),
    certification_ids: z
      .array(objectIdSchema)
      .max(20, "Select up to 20 certifications.")
      .default([]),
    typing_speed_en: optionalNullableNumber(z.number().int().min(0).max(250))
      .optional()
      .transform((v) => v ?? null),
    typing_speed_hi: optionalNullableNumber(z.number().int().min(0).max(250))
      .optional()
      .transform((v) => v ?? null),
  })
  .strict();

export const experienceBodySchema = z
  .object({
    organisation: z
      .string()
      .trim()
      .min(2, "Organisation name is required.")
      .max(140, "Organisation name cannot exceed 140 characters."),
    title: z
      .string()
      .trim()
      .min(2, "Role or job title is required.")
      .max(120, "Job title cannot exceed 120 characters."),
    from: z
      .string()
      .trim()
      .refine((val) => !Number.isNaN(Date.parse(val)), {
        message: "Valid start date is required.",
      }),
    to: z
      .preprocess(
        (val) => (typeof val === "string" && val.trim() !== "" ? val.trim() : null),
        z.string().nullable(),
      )
      .optional()
      .transform((v) => v ?? null),
    is_current: z.boolean().default(false),
  })
  .strict()
  .superRefine((data, ctx) => {
    const fromDate = new Date(data.from);
    if (fromDate > new Date()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["from"],
        message: "Start date cannot be in the future.",
      });
    }
    if (!data.is_current) {
      if (!data.to || Number.isNaN(Date.parse(data.to))) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["to"],
          message: "End date is required unless you currently work here.",
        });
      } else if (new Date(data.to) < fromDate) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["to"],
          message: "End date must be on or after start date.",
        });
      }
    }
  });

export const preferencesProfileSchema = z
  .object({
    open_to_all_india: z.boolean(),
    state_ids: z.array(objectIdSchema).max(36).default([]),
    org_type_ids: z
      .array(objectIdSchema)
      .min(1, "Select at least one preferred organisation type."),
    job_role_ids: z
      .array(objectIdSchema)
      .min(1, "Select at least one preferred IT job role."),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (!data.open_to_all_india && data.state_ids.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["state_ids"],
        message: "Select at least one preferred state or enable All-India posting.",
      });
    }
  });

export const resumeDownloadQuerySchema = z.object({
  token: z.string().trim().min(10, "Download token is required."),
});
