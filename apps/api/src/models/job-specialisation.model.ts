import mongoose, { Schema } from "mongoose";

const jobSpecialisationSchema = new Schema(
  {
    job_id: {
      type: Schema.Types.ObjectId,
      ref: "Job",
      required: true,
    },
    specialisation_id: {
      type: Schema.Types.ObjectId,
      ref: "Specialisation",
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
    collection: "job_specialisation",
  },
);

jobSpecialisationSchema.index(
  { job_id: 1, specialisation_id: 1 },
  { unique: true, partialFilterExpression: { deleted_at: null } },
);

export const JobSpecialisation = mongoose.model(
  "JobSpecialisation",
  jobSpecialisationSchema,
);
