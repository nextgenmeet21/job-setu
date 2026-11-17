import mongoose, { Schema } from "mongoose";

const savedJobSchema = new Schema(
  {
    user_id: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    job_id: {
      type: Schema.Types.ObjectId,
      ref: "Job",
      required: true,
    },
    deleted_at: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    collection: "saved_jobs",
  },
);

savedJobSchema.index(
  { user_id: 1, job_id: 1 },
  { unique: true, partialFilterExpression: { deleted_at: null } },
);

export const SavedJob = mongoose.model("SavedJob", savedJobSchema);
