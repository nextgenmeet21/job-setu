import mongoose, { Schema } from "mongoose";

const jobRoleSchema = new Schema(
  {
    job_id: {
      type: Schema.Types.ObjectId,
      ref: "Job",
      required: true,
    },
    job_role_id: {
      type: Schema.Types.ObjectId,
      ref: "JobRoleMaster",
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
    collection: "job_role",
  },
);

jobRoleSchema.index({ job_id: 1, job_role_id: 1 }, { unique: true, partialFilterExpression: { deleted_at: null } });

export const JobRoleLink = mongoose.model("JobRoleLink", jobRoleSchema);
