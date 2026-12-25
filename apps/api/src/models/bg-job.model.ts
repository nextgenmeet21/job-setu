import mongoose, { Schema } from "mongoose";

const bgJobSchema = new Schema(
  {
    type: {
      type: String,
      required: true,
      enum: [
        "csv_import",
        "broadcast_send",
        "deadline_reminders",
        "deferred_push",
        "job_alerts_dispatch",
        "job_match_recompute",
      ],
    },
    payload: { type: Schema.Types.Mixed, default: null },
    status: {
      type: String,
      required: true,
      enum: ["queued", "running", "completed", "failed"],
      default: "queued",
    },
    error: { type: String, default: null },
    locked_at: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false, collection: "bg_jobs" },
);

bgJobSchema.index({ status: 1, createdAt: 1 });

export const BgJob = mongoose.model("BgJob", bgJobSchema);
