import { Types } from "mongoose";
import {
  BlobCleanupTaskRepository,
  blobCleanupTaskRepository,
} from "../../repositories/blob-cleanup-task.repository.js";
import {
  ResumeRepository,
  resumeRepository,
} from "../../repositories/resume.repository.js";
import {
  UserRepository,
  userRepository,
} from "../../repositories/user.repository.js";
import {
  MailerService,
  mailerService as defaultMailerService,
} from "../email/mailer.service.js";
import { renderBlobCleanupFailureAlertEmail } from "../email/email-template.js";
import type { StorageService, DeleteFileResult } from "./storage.types.js";
import { storageService as defaultStorageService } from "./storage.service.js";
import { logger } from "../../utils/logger.js";
import type { BlobCleanupTaskDocument } from "../../models/blob-cleanup-task.model.js";

export interface BlobCleanupBatchResult {
  processed_count: number;
  succeeded_count: number;
  failed_count: number;
  cancelled_count: number;
  time_budget_exceeded: boolean;
  alerts_dispatched: number;
}

export interface BlobCleanupWorkerDependencies {
  taskRepo?: BlobCleanupTaskRepository;
  storageService?: StorageService;
  userRepo?: UserRepository;
  resumeRepo?: ResumeRepository;
  mailerService?: MailerService;
  adminAlertEmail?: string;
}

export class BlobCleanupWorkerService {
  private readonly taskRepo: BlobCleanupTaskRepository;
  private readonly storage: StorageService;
  private readonly userRepo: UserRepository;
  private readonly resumeRepo: ResumeRepository;
  private readonly mailer: MailerService;
  private readonly adminAlertEmail: string;

  constructor(dependencies: BlobCleanupWorkerDependencies = {}) {
    this.taskRepo = dependencies.taskRepo ?? blobCleanupTaskRepository;
    this.storage = dependencies.storageService ?? defaultStorageService;
    this.userRepo = dependencies.userRepo ?? userRepository;
    this.resumeRepo = dependencies.resumeRepo ?? resumeRepository;
    this.mailer = dependencies.mailerService ?? defaultMailerService;
    this.adminAlertEmail =
      dependencies.adminAlertEmail ??
      process.env.ADMIN_ALERT_EMAIL ??
      process.env.SMTP_FROM ??
      "admin@jobsetu.gov.in";
  }

  /**
   * Calculates the next retry timestamp based on attempt number.
   *
   * Schedule:
   * - Attempt 1: Immediate Day 0
   * - Attempt 2: +15 minutes
   * - Attempt 3: +1 hour (+45m from Attempt 2)
   * - Attempt 4: +4 hours (+3h from Attempt 3)
   * - Attempt 5: +12 hours (+8h from Attempt 4)
   */
  public calculateNextRetryAt(attemptNumber: number, baseDate: Date = new Date()): Date {
    switch (attemptNumber) {
      case 1:
        return new Date(baseDate.getTime() + 15 * 60 * 1000); // +15 min
      case 2:
        return new Date(baseDate.getTime() + 45 * 60 * 1000); // +45 min (T0 + 1h)
      case 3:
        return new Date(baseDate.getTime() + 3 * 60 * 60 * 1000); // +3h (T0 + 4h)
      case 4:
        return new Date(baseDate.getTime() + 8 * 60 * 60 * 1000); // +8h (T0 + 12h)
      default:
        return baseDate;
    }
  }

  /**
   * Dispatches admin alert for exhausted tasks.
   */
  public async dispatchAdminAlert(task: BlobCleanupTaskDocument): Promise<boolean> {
    try {
      const template = renderBlobCleanupFailureAlertEmail({
        taskId: task._id.toString(),
        userId: task.user_id.toString(),
        resumeId: task.resume_id.toString(),
        fileUrl: task.file_url,
        attempts: task.attempts,
        recoveryCycle: task.recovery_cycle,
        errorMessage: task.error_message,
        errorCode: task.error_code,
      });

      const res = await this.mailer.sendEmail({
        to: this.adminAlertEmail,
        subject: template.subject,
        html: template.html,
        text: template.text,
      });

      if (res.success) {
        await this.taskRepo.recordAlertSent(task._id);
        logger.info(
          { context: "BLOB_CLEANUP", taskId: task._id.toString() },
          "Admin alert email dispatched successfully for exhausted blob task",
        );
        return true;
      }

      await this.taskRepo.recordAlertFailed(task._id);
      return false;
    } catch (err: unknown) {
      await this.taskRepo.recordAlertFailed(task._id);
      logger.error(
        {
          context: "BLOB_CLEANUP",
          taskId: task._id.toString(),
          err: err instanceof Error ? err.message : "Mail error",
        },
        "Failed to dispatch admin alert email for exhausted blob task",
      );
      return false;
    }
  }

  /**
   * Processes a batch of due blob cleanup tasks with time-budget protection.
   */
  public async processBlobCleanupBatch(options: {
    maxTasks?: number;
    timeBudgetMs?: number;
    workerId?: string;
  } = {}): Promise<BlobCleanupBatchResult> {
    const maxTasks = options.maxTasks ?? 10;
    const timeBudgetMs = options.timeBudgetMs ?? 40_000;
    const workerId =
      options.workerId ??
      `worker-${process.env.VERCEL_EXECUTION_ID || "local"}-${Date.now()}`;
    const startTime = Date.now();

    let processedCount = 0;
    let succeededCount = 0;
    let failedCount = 0;
    let cancelledCount = 0;
    let timeBudgetExceeded = false;
    let alertsDispatched = 0;

    for (let i = 0; i < maxTasks; i++) {
      if (Date.now() - startTime >= timeBudgetMs) {
        timeBudgetExceeded = true;
        logger.warn(
          { context: "BLOB_CLEANUP", processedCount },
          "Time budget exceeded; yielding remaining tasks to subsequent cron schedule",
        );
        break;
      }

      const task = await this.taskRepo.claimNextDueTask(workerId);
      if (!task) {
        break; // No more due tasks
      }

      processedCount++;

      try {
        // 1. Pre-flight Check: Has the candidate restored their account?
        const candidateUser = await this.userRepo.findById(task.user_id, {
          includeDeleted: true,
        });

        if (!candidateUser || candidateUser.deleted_at === null) {
          await this.taskRepo.cancelTask(
            task._id,
            "Pre-flight check aborted: Account restored by candidate or user missing",
          );
          cancelledCount++;
          continue;
        }

        // 2. Durable Attempt Reservation
        const reservedTask = await this.taskRepo.reserveAttempt(task._id, workerId);
        if (!reservedTask) {
          failedCount++;
          continue;
        }

        // 3. External HTTP call to storage provider
        let deleteResult: DeleteFileResult = { success: false, notFound: false, error: "" };
        try {
          deleteResult = await this.storage.deleteFile(task.file_url);
        } catch (storageErr) {
          deleteResult = {
            success: false,
            notFound: false,
            error: storageErr instanceof Error ? storageErr.message : "Storage error",
          };
        }

        // 4. Post-flight Check: Reconcile with potential concurrent account restoration
        const freshUser = await this.userRepo.findById(task.user_id, {
          includeDeleted: true,
        });

        if (freshUser && freshUser.deleted_at === null) {
          // Candidate restored account while HTTP call was in-flight
          if (deleteResult.success) {
            // Blob was physically destroyed; record completed and clear resume path
            await this.taskRepo.recordSuccess(task._id);
            await this.resumeRepo.clearPath(task.resume_id);
            succeededCount++;
            logger.info(
              { context: "BLOB_CLEANUP", taskId: task._id.toString() },
              "Blob deleted during concurrent restoration; resume path cleared and task completed",
            );
          } else {
            // Deletion failed; candidate is active again, so cancel retry
            await this.taskRepo.cancelTask(
              task._id,
              "External deletion failed while candidate restored; preserving file and cancelling task",
            );
            cancelledCount++;
          }
          continue;
        }

        // 5. Standard Outcome Handling (Candidate remains soft-deleted)
        if (deleteResult.success) {
          await this.taskRepo.recordSuccess(task._id);
          await this.resumeRepo.clearPath(task.resume_id);
          succeededCount++;
        } else {
          const currentAttempts = reservedTask.attempts;
          if (currentAttempts >= 5) {
            const terminalTask = await this.taskRepo.recordFailure(task._id, {
              error_message: deleteResult.error || "Exhausted 5 attempts",
              error_code: "EXHAUSTED",
              terminal: true,
            });
            failedCount++;

            if (terminalTask) {
              const alerted = await this.dispatchAdminAlert(terminalTask);
              if (alerted) alertsDispatched++;
            }
          } else {
            const nextRetry = this.calculateNextRetryAt(currentAttempts, new Date());
            await this.taskRepo.recordFailure(task._id, {
              error_message: deleteResult.error || "Transient storage failure",
              error_code: "RETRY_SCHEDULED",
              next_retry_at: nextRetry,
              terminal: false,
            });
            failedCount++;
          }
        }
      } catch (loopErr) {
        failedCount++;
        logger.error(
          {
            context: "BLOB_CLEANUP",
            taskId: task._id.toString(),
            err: loopErr instanceof Error ? loopErr.message : "Loop error",
          },
          "Unexpected error during blob cleanup task processing",
        );
      }
    }

    // 6. Admin alert retry sweep using atomic claim for pending/failed alerts
    try {
      for (let a = 0; a < 5; a++) {
        const alertTask = await this.taskRepo.claimNextPendingAlert(workerId);
        if (!alertTask) break;
        const sent = await this.dispatchAdminAlert(alertTask);
        if (sent) alertsDispatched++;
      }
    } catch (alertSweepErr) {
      logger.warn(
        {
          context: "BLOB_CLEANUP",
          err: alertSweepErr instanceof Error ? alertSweepErr.message : "Alert error",
        },
        "Error during pending alert reconciliation sweep",
      );
    }

    return {
      processed_count: processedCount,
      succeeded_count: succeededCount,
      failed_count: failedCount,
      cancelled_count: cancelledCount,
      time_budget_exceeded: timeBudgetExceeded,
      alerts_dispatched: alertsDispatched,
    };
  }

  /**
   * Initiates manual recovery for a failed task.
   */
  public async manualRetry(taskId: string): Promise<{
    success: boolean;
    task?: BlobCleanupTaskDocument;
    error?: string;
  }> {
    if (!Types.ObjectId.isValid(taskId)) {
      return { success: false, error: "Invalid taskId format" };
    }

    const task = await this.taskRepo.manualRetryTask(taskId);
    if (!task) {
      return {
        success: false,
        error: "Task not found or not in failed status",
      };
    }

    logger.info(
      {
        context: "BLOB_CLEANUP",
        taskId: task._id.toString(),
        userId: task.user_id.toString(),
        recoveryCycle: task.recovery_cycle,
      },
      "Blob cleanup task manually reset for retry",
    );

    return { success: true, task };
  }
}

export const blobCleanupWorkerService = new BlobCleanupWorkerService();
