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
    collection: "candidate_experiences",
  },
);

candidateExperienceSchema.pre("validate", function () {
  if (this.is_current === true && this.to != null) {
    this.invalidate("to", "End date ('to') must be null when job is marked current.");
  }
  if (this.is_current === false && this.to == null) {
    this.invalidate("to", "End date ('to') is required when job is not current.");
  }
  if (this.from && this.to && this.to < this.from) {
    this.invalidate("to", "End date ('to') must be greater than or equal to start date ('from').");
  }
});

candidateExperienceSchema.index({ user_id: 1 });

export const CandidateExperience = mongoose.model(
  "CandidateExperience",
  candidateExperienceSchema,
);
