import mongoose, { Schema } from "mongoose";

const userSchema = new Schema(
  {
    name: {
      type: String,
      trim: true,
      required: false,
      default: null,
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    email_verified_at: {
      type: Date,
      default: null,
    },
    avatar: {
      type: String,
      default: null,
    },
    onboarding_completed_at: {
      type: Date,
      default: null,
    },
    onboarding_step: {
      type: Number,
      default: 0,
    },
    status: {
      type: String,
      required: true,
      enum: ["active", "blocked"],
      default: "active",
    },
    last_login_at: {
      type: Date,
      default: null,
    },
    deleted_at: {
      type: Date,
      default: null,
    },
    deletion_scheduled_at: {
      type: Date,
      default: null,
    },
    termsAcceptedAt: {
      type: Date,
      default: null,
    },
    termsVersion: {
      type: String,
      trim: true,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    collection: "users",
  },
);


userSchema.index({ email: 1 }, { unique: true, partialFilterExpression: { deleted_at: null } });
userSchema.index(
  { deletion_scheduled_at: 1 },
  { partialFilterExpression: { deletion_scheduled_at: { $type: "date" } } },
);

export const User = mongoose.model("User", userSchema);
