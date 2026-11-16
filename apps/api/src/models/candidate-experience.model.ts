import mongoose, { Schema } from "mongoose";

const candidateExperienceSchema = new Schema(
  {
    user_id: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    organisation: {
      type: String,
      required: true,
      trim: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    from: {
      type: Date,
      required: true,
    },
    to: {
      type: Date,
      default: null,
    },
    is_current: {
      type: Boolean,
      required: true,
      default: false,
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

candidateExperienceSchema.index({ user_id: 1 });

export const CandidateExperience = mongoose.model(
  "CandidateExperience",
  candidateExperienceSchema,
);
