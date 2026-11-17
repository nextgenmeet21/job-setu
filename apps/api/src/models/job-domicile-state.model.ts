import mongoose, { Schema } from "mongoose";

const jobDomicileStateSchema = new Schema(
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
    collection: "job_domicile_state",
  },
);

jobDomicileStateSchema.index(
  { job_id: 1, state_id: 1 },
  { unique: true, partialFilterExpression: { deleted_at: null } },
);

export const JobDomicileState = mongoose.model(
  "JobDomicileState",
  jobDomicileStateSchema,
);
