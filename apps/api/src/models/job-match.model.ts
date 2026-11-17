import mongoose, { Schema } from "mongoose";

const jobMatchSchema = new Schema(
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
    score: {
      type: Number,
      required: true,
    },
    matched_at: {
      type: Date,
      required: true,
      default: Date.now,
    },
    deleted_at: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    collection: "job_matches",
  },
);

jobMatchSchema.index(
  { user_id: 1, job_id: 1 },
  { unique: true, partialFilterExpression: { deleted_at: null } },
);

export const JobMatch = mongoose.model("JobMatch", jobMatchSchema);
