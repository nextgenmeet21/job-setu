import mongoose, { Schema } from "mongoose";

const candidateProfileSchema = new Schema(
  {
    user_id: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    dob: {
      type: Date,
      default: null,
    },
    gender: {
      type: String,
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

export const CandidateProfile = mongoose.model(
  "CandidateProfile",
  candidateProfileSchema,
);
