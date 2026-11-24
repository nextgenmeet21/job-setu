import mongoose, { Schema, Document, Types } from "mongoose";

export type BlobCleanupTaskStatus =
  | "pending"
  | "processing"
  | "completed"
  | "failed"
  | "cancelled";

export type BlobCleanupAttemptState =
  | "reserved"
  | "dispatched"
  | "confirmed_success"
  | "confirmed_failure"
  | "uncertain";

export type BlobCleanupAlertStatus = "none" | "pending" | "sending" | "sent" | "failed";

export interface IBlobCleanupTask {
  user_id: Types.ObjectId;
  resume_id: Types.ObjectId;
  file_url: string;
  status: BlobCleanupTaskStatus;
  attempts: number;
  max_attempts: number;
  recovery_cycle: number;
  attempt_state: BlobCleanupAttemptState;
  next_retry_at: Date;
  last_attempt_at: Date | null;
  leased_at: Date | null;
  leased_by: string | null;
  error_message: string | null;
  error_code: string | null;
  alert_status: BlobCleanupAlertStatus;
  alert_sent_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

export interface BlobCleanupTaskDocument extends IBlobCleanupTask, Document {}

export const blobCleanupTaskSchema = new Schema<BlobCleanupTaskDocument>(
  {
    user_id: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    resume_id: {
      type: Schema.Types.ObjectId,
      ref: "Resume",
      required: true,
    },
    file_url: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      enum: ["pending", "processing", "completed", "failed", "cancelled"],
      default: "pending",
      required: true,
    },
    attempts: {
      type: Number,
      required: true,
      default: 1,
      min: 0,
      max: 5,
    },
    max_attempts: {
      type: Number,
      required: true,
      default: 5,
    },
    recovery_cycle: {
      type: Number,
      required: true,
      default: 0,
    },
    attempt_state: {
      type: String,
      enum: [
        "reserved",
        "dispatched",
        "confirmed_success",
        "confirmed_failure",
        "uncertain",
      ],
      default: "reserved",
      required: true,
    },
    next_retry_at: {
      type: Date,
      required: true,
      default: Date.now,
    },
    last_attempt_at: {
      type: Date,
      default: null,
    },
    leased_at: {
      type: Date,
      default: null,
    },
    leased_by: {
      type: String,
      default: null,
      trim: true,
    },
    error_message: {
      type: String,
      default: null,
      maxlength: 500,
    },
    error_code: {
      type: String,
      default: null,
      maxlength: 100,
    },
    alert_status: {
      type: String,
      enum: ["none", "pending", "sending", "sent", "failed"],
      default: "none",
      required: true,
    },
    alert_sent_at: {
      type: Date,
      default: null,
    },
  },
  {
    collection: "blob_cleanup_tasks",
    timestamps: { createdAt: "created_at", updatedAt: "updated_at" },
    versionKey: false,
  },
);

// 1. Partial Unique Index: Active Task Deduplication (Permits historical completed/cancelled)
blobCleanupTaskSchema.index(
  { user_id: 1, file_url: 1 },
  {
    name: "idx_blob_cleanup_tasks_user_file_active_unique",
    unique: true,
    partialFilterExpression: {
      status: { $in: ["pending", "processing"] },
    },
  },
);

// 2. Compound Index: Due-Task Cron Polling
blobCleanupTaskSchema.index(
  { status: 1, next_retry_at: 1 },
  { name: "idx_blob_cleanup_tasks_status_next_retry" },
);

// 3. Compound Index: Purge Gatekeeper Check
blobCleanupTaskSchema.index(
  { user_id: 1, status: 1 },
  { name: "idx_blob_cleanup_tasks_user_status" },
);

// 4. Compound Index: Stale Lease Recovery
blobCleanupTaskSchema.index(
  { status: 1, leased_at: 1 },
  { name: "idx_blob_cleanup_tasks_status_leased" },
);

// 5. Partial Index: Undelivered Admin Alert Sweep
blobCleanupTaskSchema.index(
  { alert_status: 1 },
  {
    name: "idx_blob_cleanup_tasks_alert_pending",
    partialFilterExpression: {
      alert_status: { $in: ["pending", "failed", "sending"] },
    },
  },
);

export const BlobCleanupTask = mongoose.model<BlobCleanupTaskDocument>(
  "BlobCleanupTask",
  blobCleanupTaskSchema,
);
