import { z } from "zod";

/**
 * Schema for GET & POST /internal/cron/purge-expired-accounts query parameters.
 */
export const purgeAccountsQuerySchema = z.object({
  batchSize: z.coerce
    .number({ error: "Batch size must be a valid number." })
    .int("Batch size must be an integer.")
    .min(1, "Batch size must be at least 1.")
    .max(500, "Batch size cannot exceed 500.")
    .default(50),
});

export type PurgeAccountsQueryInput = z.infer<typeof purgeAccountsQuerySchema>;

/**
 * Schema for GET & POST /internal/cron/process-blob-cleanup query parameters.
 */
export const blobCleanupQuerySchema = z.object({
  maxTasks: z.coerce
    .number({ error: "Max tasks must be a valid number." })
    .int("Max tasks must be an integer.")
    .min(1, "Max tasks must be at least 1.")
    .default(10),
  timeBudgetMs: z.coerce
    .number({ error: "Time budget must be a valid number." })
    .int("Time budget must be an integer.")
    .min(1000, "Time budget must be at least 1000ms.")
    .max(55000, "Time budget cannot exceed 55000ms.")
    .default(40000),
});

export type BlobCleanupQueryInput = z.infer<typeof blobCleanupQuerySchema>;

/**
 * Schema for POST /internal/cron/retry-blob-cleanup request body.
 */
export const blobCleanupRetrySchema = z.object({
  taskId: z
    .string({ error: "Task ID is required." })
    .trim()
    .regex(
      /^[0-9a-fA-F]{24}$/,
      "Invalid taskId format. Must be a 24-character hexadecimal ObjectId.",
    ),
});

export type BlobCleanupRetryInput = z.infer<typeof blobCleanupRetrySchema>;
