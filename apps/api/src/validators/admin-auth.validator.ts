import mongoose from "mongoose";
import { z } from "zod";

/**
 * Super Admin Login validation schema.
 * Email + password + optional 2FA TOTP code per PRD Section 2.
 */
export const adminLoginSchema = z.object({
  email: z
    .string({
      error: "Email is required.",
    })
    .trim()
    .toLowerCase()
    .email("Invalid email address format."),
  password: z
    .string({
      error: "Password is required.",
    })
    .min(1, "Password cannot be empty."),
  totp_code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Two-factor authentication code must be exactly 6 numeric digits.")
    .optional(),
});

export type AdminLoginInput = z.infer<typeof adminLoginSchema>;

/**
 * Super Admin Change Password validation schema.
 */
export const adminChangePasswordSchema = z
  .object({
    current_password: z
      .string({
        error: "Current password is required.",
      })
      .min(1, "Current password cannot be empty."),
    new_password: z
      .string({
        error: "New password is required.",
      })
      .min(12, "New password must be at least 12 characters long.")
      .max(128, "New password cannot exceed 128 characters."),
    confirm_new_password: z.string().optional(),
  })
  .refine(
    (data) =>
      data.confirm_new_password === undefined ||
      data.new_password === data.confirm_new_password,
    {
      message: "Passwords do not match.",
      path: ["confirm_new_password"],
    },
  );

export type AdminChangePasswordInput = z.infer<typeof adminChangePasswordSchema>;

/**
 * Super Admin Update Profile validation schema.
 */
export const adminUpdateProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Name cannot be empty.")
    .max(100, "Name cannot exceed 100 characters.")
    .optional(),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Invalid email address format.")
    .optional(),
});

export type AdminUpdateProfileInput = z.infer<typeof adminUpdateProfileSchema>;

/**
 * Super Admin Verify TOTP validation schema (for activating 2FA).
 */
export const adminTotpVerifySchema = z.object({
  totp_code: z
    .string({
      error: "Two-factor authentication code is required.",
    })
    .trim()
    .regex(/^\d{6}$/, "Two-factor authentication code must be exactly 6 numeric digits."),
});

export type AdminTotpVerifyInput = z.infer<typeof adminTotpVerifySchema>;

/**
 * Super Admin Disable TOTP validation schema (requires password confirmation).
 */
export const adminTotpDisableSchema = z.object({
  password: z
    .string({
      error: "Password confirmation is required to disable two-factor authentication.",
    })
    .min(1, "Password cannot be empty."),
});

export type AdminTotpDisableInput = z.infer<typeof adminTotpDisableSchema>;

/**
 * Super Admin Activity Logs Query validation schema.
 */
export const activityLogQuerySchema = z.object({
  type: z.enum(["admin", "user"]).optional(),
  user_id: z
    .string()
    .trim()
    .refine((v) => mongoose.isValidObjectId(v), "Invalid user_id.")
    .optional(),
  page: z.coerce
    .number({ error: "Page must be a valid number." })
    .int("Page must be an integer.")
    .positive("Page must be at least 1.")
    .default(1),
  limit: z.coerce
    .number({ error: "Limit must be a valid number." })
    .int("Limit must be an integer.")
    .min(1, "Limit must be at least 1.")
    .max(100, "Limit cannot exceed 100.")
    .default(20),
});

export type ActivityLogQueryInput = z.infer<typeof activityLogQuerySchema>;
