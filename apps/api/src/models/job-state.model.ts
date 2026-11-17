import mongoose, { Schema } from "mongoose";

const jobStateSchema = new Schema(
  {
    job_id: {
      type: Schema.Types.ObjectId,
      ref: "Job",
      required: true,
    },
    state_id: {
      type: Schema.Types.ObjectId,
      ref: "State",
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
    collection: "job_state",
  },
);

jobStateSchema.index({ job_id: 1, state_id: 1 }, { unique: true, partialFilterExpression: { deleted_at: null } });

export const JobState = mongoose.model("JobState", jobStateSchema);
