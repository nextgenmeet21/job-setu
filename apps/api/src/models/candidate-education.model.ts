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
