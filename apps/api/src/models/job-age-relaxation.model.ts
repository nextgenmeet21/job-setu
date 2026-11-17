import mongoose, { Schema } from "mongoose";

const jobAgeRelaxationSchema = new Schema(
  {
    job_id: {
      type: Schema.Types.ObjectId,
      ref: "Job",
      required: true,
    },
    category_id: {
      type: Schema.Types.ObjectId,
      ref: "Category",
      required: true,
    },
    years: {
      type: Number,
      required: true,
      min: [0, "Relaxation years cannot be negative."],
      validate: {
        validator: Number.isInteger,
        message: "Relaxation years must be a non-negative integer.",
      },
    },
    deleted_at: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    collection: "job_age_relaxations",
  },
);

jobAgeRelaxationSchema.index(
  { job_id: 1, category_id: 1 },
  { unique: true, partialFilterExpression: { deleted_at: null } },
);

export const JobAgeRelaxation = mongoose.model(
  "JobAgeRelaxation",
  jobAgeRelaxationSchema,
);
