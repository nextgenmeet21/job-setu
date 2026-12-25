import { processNextBgJob } from "../services/background/bg-worker.js";
import { jobsService } from "../services/jobs/jobs.service.js";
import { notificationsService } from "../services/notifications/notifications.service.js";
import { Router } from "express";
import type { Request, Response, NextFunction, Router as ExpressRouter } from "express";
import { authService, AuthService } from "../services/auth/index.js";
import {
  blobCleanupWorkerService,
  BlobCleanupWorkerService,
} from "../services/storage/index.js";
import { sendError, sendSuccess } from "../utils/api-response.js";
import { constantTimeCompare } from "../utils/auth-crypto.js";
import { logger } from "../utils/logger.js";
import { validate } from "../middleware/validate.middleware.js";
import {
  purgeAccountsQuerySchema,
  blobCleanupQuerySchema,
  blobCleanupRetrySchema,
  type PurgeAccountsQueryInput,
  type BlobCleanupQueryInput,
  type BlobCleanupRetryInput,
} from "../validators/index.js";

export interface InternalRouterDependencies {
  authService?: AuthService;
  blobCleanupWorkerService?: BlobCleanupWorkerService;
  cronSecret?: string;
}

/**
 * Validates the caller against CRON_SECRET using timing-safe comparison.
 */
function verifyCronAuth(
  req: Request,
  configuredSecret?: string,
): { authorized: boolean; configError?: boolean } {
  const secret = configuredSecret ?? process.env.CRON_SECRET;
  if (!secret || secret.trim().length === 0) {
    if (process.env.NODE_ENV === "production") {
      return { authorized: false, configError: true };
    }
  }

  const authHeader = req.headers.authorization;
  const xCronSecret = req.headers["x-cron-secret"];

  let incomingSecret = "";
  if (typeof xCronSecret === "string" && xCronSecret.trim().length > 0) {
    incomingSecret = xCronSecret.trim();
  } else if (typeof authHeader === "string" && authHeader.trim().length > 0) {
    const parts = authHeader.trim().split(/\s+/);
    if (parts.length === 2 && parts[0].toLowerCase() === "bearer") {
      incomingSecret = parts[1];
    }
  }

  const validSecret = secret ?? "dev_cron_secret_test_job_setu";
  const isAuthorized = constantTimeCompare(incomingSecret, validSecret);
  return { authorized: isAuthorized };
}

/**
 * Creates the internal administrative and scheduled task router.
 * Protects endpoints via timing-safe secret validation.
 */
export function createInternalRouter(
  dependencies: InternalRouterDependencies = {},
): ExpressRouter {
  const router: ExpressRouter = Router();
  const auth = dependencies.authService ?? authService;
  const cleanupWorker =
    dependencies.blobCleanupWorkerService ?? blobCleanupWorkerService;

  const cronAuth = (req: Request, res: Response, next: NextFunction): void => {
    const authResult = verifyCronAuth(req, dependencies.cronSecret);
    if (authResult.configError) {
      logger.error(
        { context: "CRON" },
        "CRON_SECRET is not configured in production environment",
      );
      sendError(res, "Internal server configuration error.", [], 500);
      return;
    }
    if (!authResult.authorized) {
      logger.warn(
        { context: "CRON", path: req.path },
        "Unauthorized internal cron invocation rejected",
      );
      sendError(
        res,
        "Unauthorized: invalid or missing cron authentication credentials.",
        [],
        401,
      );
      return;
    }
    next();
  };

  // Handler for scheduled account purge (supports GET for Vercel Cron and POST for API clients)
  const purgeHandler = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { batchSize } = req.query as unknown as PurgeAccountsQueryInput;
      const result = await auth.purgeExpiredAccounts(batchSize);

      sendSuccess(
        res,
        {
          data: {
            purged_count: result.purged_count,
            failed_count: result.failed_count,
          },
          message: result.message,
        },
        200,
      );
    } catch (error) {
      next(error);
    }
  };

  router.get(
    "/internal/cron/purge-expired-accounts",
    cronAuth,
    validate({ query: purgeAccountsQuerySchema }),
    purgeHandler,
  );
  router.post(
    "/internal/cron/purge-expired-accounts",
    cronAuth,
    validate({ query: purgeAccountsQuerySchema }),
    purgeHandler,
  );

  // Handler for scheduled blob cleanup worker (supports GET for Vercel Cron and POST for API clients)
  const blobCleanupHandler = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { maxTasks, timeBudgetMs } = req.query as unknown as BlobCleanupQueryInput;
      const result = await cleanupWorker.processBlobCleanupBatch({
        maxTasks,
        timeBudgetMs,
      });

      sendSuccess(
        res,
        {
          data: result,
          message: `Blob cleanup processed: ${result.processed_count} tasks (${result.succeeded_count} succeeded, ${result.failed_count} failed, ${result.cancelled_count} cancelled).`,
        },
        200,
      );
    } catch (error) {
      next(error);
    }
  };

  router.get(
    "/internal/cron/process-blob-cleanup",
    cronAuth,
    validate({ query: blobCleanupQuerySchema }),
    blobCleanupHandler,
  );
  router.post(
    "/internal/cron/process-blob-cleanup",
    cronAuth,
    validate({ query: blobCleanupQuerySchema }),
    blobCleanupHandler,
  );

  // For serverless deployments: drain queued background jobs, expire stale postings, and run daily digest/nudges
  const bgJobsHandler = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const expiry = await jobsService.expirePastDeadlineJobs();
      let processedCount = 0;
      while (processedCount < 10 && (await processNextBgJob())) {
        processedCount++;
      }
      const daily = await notificationsService.runDailyDigestAndProfileNudges();
      sendSuccess(
        res,
        {
          data: {
            processed: processedCount > 0,
            processed_count: processedCount,
            expired_jobs: expiry.expired_count,
            ...daily,
          },
          message: "Background queue checked.",
        },
        200,
      );
    } catch (error) {
      next(error);
    }
  };
  router.get("/internal/cron/process-bg-jobs", cronAuth, bgJobsHandler);
  router.post("/internal/cron/process-bg-jobs", cronAuth, bgJobsHandler);

  // Saved-job closing deadline reminders (3 days & 1 day before last_date) + job auto-expiry
  const deadlineRemindersHandler = async (
    _req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      await jobsService.expirePastDeadlineJobs();
      const result = await notificationsService.runDeadlineReminders();
      sendSuccess(
        res,
        {
          data: result,
          message: `Deadline reminders checked: ${result.reminders_sent} sent, ${result.reminders_failed} failed.`,
        },
        200,
      );
    } catch (error) {
      next(error);
    }
  };
  router.get("/internal/cron/deadline-reminders", cronAuth, deadlineRemindersHandler);
  router.post("/internal/cron/deadline-reminders", cronAuth, deadlineRemindersHandler);

  // Machine-to-machine manual recovery endpoint
  router.post(
    "/internal/cron/retry-blob-cleanup",
    cronAuth,
    validate({ body: blobCleanupRetrySchema }),
    async (req: Request, res: Response, next: NextFunction): Promise<void> => {
      try {
        const { taskId } = req.body as BlobCleanupRetryInput;
        const retryResult = await cleanupWorker.manualRetry(taskId);
        if (!retryResult.success) {
          sendError(
            res,
            retryResult.error || "Task not found or not in failed status.",
            [],
            409,
          );
          return;
        }

        sendSuccess(
          res,
          {
            data: {
              task_id: retryResult.task?._id.toString(),
              status: retryResult.task?.status,
              recovery_cycle: retryResult.task?.recovery_cycle,
              next_retry_at: retryResult.task?.next_retry_at,
            },
            message: "Blob cleanup task successfully reset for immediate retry.",
          },
          200,
        );
      } catch (error) {
        next(error);
      }
    },
  );

  return router;
}

export const internalRouter: ExpressRouter = createInternalRouter();

