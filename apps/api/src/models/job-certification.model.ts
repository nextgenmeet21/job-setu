import mongoose, { Schema } from "mongoose";

const jobCertificationSchema = new Schema(
  {
    job_id: {
      type: Schema.Types.ObjectId,
      ref: "Job",
      required: true,
    },
    certification_id: {
      type: Schema.Types.ObjectId,
      ref: "Certification",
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
    collection: "job_certification",
  },
);

jobCertificationSchema.index(
  { job_id: 1, certification_id: 1 },
  { unique: true, partialFilterExpression: { deleted_at: null } },
);

export const JobCertification = mongoose.model(
  "JobCertification",
  jobCertificationSchema,
);
