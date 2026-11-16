import mongoose, { Schema } from "mongoose";

const candidateEducationSchema = new Schema(
  {
    user_id: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    level: {
      type: String,
      enum: ["10th", "12th", "Diploma", "Graduation", "Post-graduation", "PhD"],
      required: true,
    },
    degree_id: {
      type: Schema.Types.ObjectId,
      ref: "Degree",
      default: null,
    },
    specialisation_id: {
      type: Schema.Types.ObjectId,
      ref: "Specialisation",
      default: null,
    },
    institution: {
      type: String,
      required: true,
      trim: true,
    },
    passing_year: {
      type: Number,
      required: true,
    },
    score: {
      type: Number,
      required: true,
    },
    score_type: {
      type: String,
      enum: ["percent", "cgpa"],
      required: true,
    },
    status: {
      type: String,
      enum: ["completed", "final_year"],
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
  },
);

candidateEducationSchema.index({ user_id: 1 });

export const CandidateEducation = mongoose.model(
  "CandidateEducation",
  candidateEducationSchema,
);
