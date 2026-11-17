import mongoose, { Schema } from "mongoose";

const jobDegreeSchema = new Schema(
  {
    job_id: {
      type: Schema.Types.ObjectId,
      ref: "Job",
      required: true,
    },
    degree_id: {
      type: Schema.Types.ObjectId,
      ref: "Degree",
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
    collection: "job_degree",
  },
);

jobDegreeSchema.index({ job_id: 1, degree_id: 1 }, { unique: true, partialFilterExpression: { deleted_at: null } });

export const JobDegree = mongoose.model("JobDegree", jobDegreeSchema);
