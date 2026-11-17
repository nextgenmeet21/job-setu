import mongoose, { Schema } from "mongoose";

export interface IRateLimit {
  key: string;
  points: number;
  reset_at: Date;
  expires_at: Date;
}

const rateLimitSchema = new Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
    },
    points: {
      type: Number,
      required: true,
      default: 1,
    },
    reset_at: {
      type: Date,
      required: true,
    },
    expires_at: {
      type: Date,
      required: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    collection: "ratelimits",
  },
);

rateLimitSchema.index({ expires_at: 1 }, { expireAfterSeconds: 0 });

export const RateLimit = mongoose.model("RateLimit", rateLimitSchema);
