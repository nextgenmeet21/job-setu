import mongoose, { Schema } from "mongoose";

const emailOtpSchema = new Schema(
  {
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    code_hash: {
      type: String,
      required: true,
      select: false,
    },
    expires_at: {
      type: Date,
      required: true,
    },
    attempts: {
      type: Number,
      required: true,
      default: 0,
    },
    sent_count: {
      type: Number,
      required: true,
      default: 0,
    },
    last_sent_at: {
      type: Date,
      required: true,
      default: Date.now,
    },
    ip: {
      type: String,
      required: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    collection: "email_otps",
  },
);

emailOtpSchema.index({ email: 1 }, { unique: true });
emailOtpSchema.index({ expires_at: 1 }, { expireAfterSeconds: 0 });

export const EmailOtp = mongoose.model("EmailOtp", emailOtpSchema);
