
import mongoose, { Schema } from "mongoose";

const candidateProfileSchema = new Schema(
  {
    user_id: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    dob: {
      type: Date,
      default: null,
    },

    gender: {
      type: String,
      enum: ["male", "female", "other"],
      default: null,
    },

    mobile: {
      type: String,
      default: null,
    },

    domicile_state_id: {
      type: Schema.Types.ObjectId,
      ref: "State",
      default: null,
    },

    city_id: {
      type: Schema.Types.ObjectId,
      ref: "City",
      default: null,
    },

    category_id: {
      type: Schema.Types.ObjectId,
      ref: "Category",
      default: null,
    },

    is_pwbd: {
      type: Boolean,
      default: null,
    },

    pwbd_type: {
      type: String,
      default: null,
      trim: true,
      validate: {
        validator: function (this: { is_pwbd?: boolean | null }, value: string | null): boolean {
          if (this.is_pwbd === true) {
            return typeof value === "string" && value.trim().length > 0;
          }
          return true;
        },
        message: "pwbd_type is required when is_pwbd is true.",
      },
    },

    is_ex_serviceman: {
      type: Boolean,
      default: null,
    },

    total_experience_months: {
      type: Number,
      default: null,
    },

    open_to_all_india: {
      type: Boolean,
      default: null,
    },

    typing_speed_en: {
      type: Number,
      default: null,
    },

    typing_speed_hi: {
      type: Number,
      default: null,
    },

    completion_percent: {
      type: Number,
      default: 0,
      min: [0, "completion_percent cannot be less than 0."],
      max: [100, "completion_percent cannot exceed 100."],
      validate: {
        validator: Number.isInteger,
        message: "completion_percent must be an integer between 0 and 100.",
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
    collection: "candidate_profiles",
  },
);

candidateProfileSchema.index({ user_id: 1 }, { unique: true, partialFilterExpression: { deleted_at: null } });

export const CandidateProfile = mongoose.model(
  "CandidateProfile",
  candidateProfileSchema,
);
