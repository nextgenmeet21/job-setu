import { Types, Model } from "mongoose";
import {
  BlobCleanupTask,
  BlobCleanupTaskDocument,
  BlobCleanupTaskStatus,
  BlobCleanupAttemptState,
} from "../models/blob-cleanup-task.model.js";

export interface CreateBlobCleanupTaskParams {
  user_id: Types.ObjectId | string;
  resume_id: Types.ObjectId | string;
  file_url: string;
  attempts?: number;
  status?: BlobCleanupTaskStatus;
  attempt_state?: BlobCleanupAttemptState;
  next_retry_at?: Date;
  error_message?: string;
  error_code?: string;
}

export class BlobCleanupTaskRepository {
  private readonly model: Model<BlobCleanupTaskDocument>;

  constructor(model: Model<BlobCleanupTaskDocument> = BlobCleanupTask) {
    this.model = model;
  }

  /**
   * Enqueues or returns an existing active task for the candidate and file URL.
   */
  public async createTask(
    params: CreateBlobCleanupTaskParams,
  ): Promise<BlobCleanupTaskDocument> {
    const userId =
      params.user_id instanceof Types.ObjectId
        ? params.user_id
        : new Types.ObjectId(params.user_id);
    const resumeId =
      params.resume_id instanceof Types.ObjectId
        ? params.resume_id
        : new Types.ObjectId(params.resume_id);

    try {
      const task = await this.model.create({
        user_id: userId,
        resume_id: resumeId,
        file_url: params.file_url.trim(),
        attempts: params.attempts ?? 1,
        max_attempts: 5,
        status: params.status ?? "pending",
        attempt_state: params.attempt_state ?? "reserved",
        next_retry_at: params.next_retry_at ?? new Date(),
        error_message: params.error_message?.substring(0, 500) ?? null,
        error_code: params.error_code?.substring(0, 100) ?? null,
        alert_status: "none",
      });
      return task;
    } catch (err: unknown) {
      // If partial unique index conflict occurs (active task already exists for this user and URL)
      if ((err as { code?: number })?.code === 11000) {
        const existing = await this.model.findOne({
          user_id: userId,
          file_url: params.file_url.trim(),
          status: { $in: ["pending", "processing"] },
        });
        if (existing) {
          return existing;
        }
      }
      throw err;
    }
  }

  /**
   * Finds an active task by ID.
   */
  public async findById(
    id: Types.ObjectId | string,
  ): Promise<BlobCleanupTaskDocument | null> {
    if (!Types.ObjectId.isValid(id)) return null;
    return this.model.findById(id);
  }

  /**
   * Atomically leases the next due task.
   */
  public async claimNextDueTask(
    workerId: string,
    now: Date = new Date(),
    leaseDurationMs: number = 5 * 60 * 1000,
  ): Promise<BlobCleanupTaskDocument | null> {
    const staleThreshold = new Date(now.getTime() - leaseDurationMs);

    return this.model.findOneAndUpdate(
      {
        $or: [
          { status: "pending", next_retry_at: { $lte: now } },
          { status: "processing", leased_at: { $lt: staleThreshold } },
        ],
      },
      {
        $set: {
          status: "processing",
          leased_at: now,
          leased_by: workerId,
        },
      },
      {
        sort: { next_retry_at: 1 },
        returnDocument: "after",
      },
    );
  }

  /**
   * Durably reserves the next attempt before external dispatch.
   */
  public async reserveAttempt(
    taskId: Types.ObjectId | string,
    workerId: string,
    now: Date = new Date(),
  ): Promise<BlobCleanupTaskDocument | null> {
    return this.model.findOneAndUpdate(
      {
        _id: new Types.ObjectId(taskId),
        status: "processing",
        leased_by: workerId,
      },
      {
        $inc: { attempts: 1 },
        $set: {
          attempt_state: "dispatched",
          last_attempt_at: now,
        },
      },
      { returnDocument: "after" },
    );
  }

  /**
   * Records confirmed external deletion success.
   */
  public async recordSuccess(
    taskId: Types.ObjectId | string,
  ): Promise<BlobCleanupTaskDocument | null> {
    return this.model.findByIdAndUpdate(
      taskId,
      {
        $set: {
          status: "completed",
          attempt_state: "confirmed_success",
          leased_at: null,
          leased_by: null,
          error_message: null,
          error_code: null,
        },
      },
      { returnDocument: "after" },
    );
  }

  /**
   * Records failure outcome, scheduling backoff or transitioning to terminal failed.
   */
  public async recordFailure(
    taskId: Types.ObjectId | string,
    params: {
      error_message?: string;
      error_code?: string;
      next_retry_at?: Date;
      terminal: boolean;
    },
  ): Promise<BlobCleanupTaskDocument | null> {
    const updateSet: Record<string, unknown> = {
      attempt_state: "confirmed_failure",
      leased_at: null,
      leased_by: null,
      error_message: params.error_message?.substring(0, 500) ?? null,
      error_code: params.error_code?.substring(0, 100) ?? null,
    };

    if (params.terminal) {
      updateSet.status = "failed";
      updateSet.alert_status = "pending";
    } else {
      updateSet.status = "pending";
      updateSet.next_retry_at = params.next_retry_at ?? new Date();
    }

    return this.model.findByIdAndUpdate(
      taskId,
      { $set: updateSet },
      { returnDocument: "after" },
    );
  }

  /**
   * Sets task state to cancelled.
   */
  public async cancelTask(
    taskId: Types.ObjectId | string,
    reason?: string,
  ): Promise<BlobCleanupTaskDocument | null> {
    return this.model.findByIdAndUpdate(
      taskId,
      {
        $set: {
          status: "cancelled",
          leased_at: null,
          leased_by: null,
          error_message: reason?.substring(0, 500) ?? "Cancelled",
        },
      },
      { returnDocument: "after" },
    );
  }

  /**
   * Cancels all non-completed tasks for a candidate upon account restoration.
   */
  public async cancelTasksForUser(
    userId: Types.ObjectId | string,
    reason = "Account restored by candidate",
  ): Promise<number> {
    const userObjectId =
      userId instanceof Types.ObjectId ? userId : new Types.ObjectId(userId);
    const result = await this.model.updateMany(
      {
        user_id: userObjectId,
        status: { $in: ["pending", "failed"] },
      },
      {
        $set: {
          status: "cancelled",
          leased_at: null,
          leased_by: null,
          error_message: reason.substring(0, 500),
        },
      },
    );
    return result.modifiedCount;
  }

  /**
   * Finds any task that blocks account permanent purge.
   */
  public async findBlockingTaskForUser(
    userId: Types.ObjectId | string,
  ): Promise<BlobCleanupTaskDocument | null> {
    const userObjectId =
      userId instanceof Types.ObjectId ? userId : new Types.ObjectId(userId);
    return this.model.findOne({
      user_id: userObjectId,
      status: { $in: ["pending", "processing", "failed"] },
    });
  }

  /**
   * Atomically claims the next pending/failed alert for dispatch.
   * Prevents concurrent workers from dispatching the same alert simultaneously.
   */
  public async claimNextPendingAlert(
    workerId: string,
    now: Date = new Date(),
    leaseDurationMs = 5 * 60 * 1000,
  ): Promise<BlobCleanupTaskDocument | null> {
    const staleThreshold = new Date(now.getTime() - leaseDurationMs);
    return this.model.findOneAndUpdate(
      {
        status: "failed",
        $or: [
          { alert_status: "pending" },
          { alert_status: "failed" },
          { alert_status: "sending", leased_at: { $lt: staleThreshold } },
        ],
      },
      {
        $set: {
          alert_status: "sending",
          leased_at: now,
          leased_by: workerId,
        },
      },
      {
        sort: { updated_at: 1 },
        returnDocument: "after",
      },
    );
  }

  /**
   * Records confirmed admin alert email delivery.
   */
  public async recordAlertSent(
    taskId: Types.ObjectId | string,
    now: Date = new Date(),
  ): Promise<BlobCleanupTaskDocument | null> {
    return this.model.findByIdAndUpdate(
      taskId,
      {
        $set: {
          alert_status: "sent",
          alert_sent_at: now,
          leased_at: null,
          leased_by: null,
        },
      },
      { returnDocument: "after" },
    );
  }

  /**
   * Records failed admin alert email delivery for subsequent retry.
   */
  public async recordAlertFailed(
    taskId: Types.ObjectId | string,
  ): Promise<BlobCleanupTaskDocument | null> {
    return this.model.findByIdAndUpdate(
      taskId,
      {
        $set: {
          alert_status: "failed",
          leased_at: null,
          leased_by: null,
        },
      },
      { returnDocument: "after" },
    );
  }

  /**
   * Resets a failed task for manual recovery.
   */
  public async manualRetryTask(
    taskId: Types.ObjectId | string,
    now: Date = new Date(),
  ): Promise<BlobCleanupTaskDocument | null> {
    if (!Types.ObjectId.isValid(taskId)) return null;

    return this.model.findOneAndUpdate(
      {
        _id: new Types.ObjectId(taskId),
        status: "failed",
      },
      {
        $set: {
          status: "pending",
          attempts: 0,
          attempt_state: "reserved",
          next_retry_at: now,
          alert_status: "none",
          error_message: null,
          error_code: null,
          leased_at: null,
          leased_by: null,
        },
        $inc: { recovery_cycle: 1 },
      },
      { returnDocument: "after" },
    );
  }
}

export const blobCleanupTaskRepository = new BlobCleanupTaskRepository();
