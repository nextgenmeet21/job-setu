import mongoose, { Schema } from "mongoose";

const socialAccountSchema = new Schema(
  {
    user_id: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    provider: {
      type: String,
      enum: ["google", "apple"],
      required: true,
    },
    provider_user_id: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    is_private_email: {
      type: Boolean,
      required: false,
    },
    deleted_at: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    collection: "social_accounts",
  },
);

socialAccountSchema.index({ user_id: 1 });
socialAccountSchema.index(
  { provider: 1, provider_user_id: 1 },
  { unique: true, partialFilterExpression: { deleted_at: null } },
);

export const SocialAccount = mongoose.model(
  "SocialAccount",
  socialAccountSchema,
);
