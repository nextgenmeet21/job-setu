import mongoose, { Schema } from "mongoose";

const broadcastSchema = new Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    message: {
      type: String,
      required: true,
    },
    channels: {
      type: [String],
      enum: ["push", "email"],
      required: true,
    },
    audience: {
      type: String,
      required: true,
      enum: ["all", "filtered"],
      default: "all",
    },
    filters: {
      type: Schema.Types.Mixed,
      default: null,
    },
    status: {
      type: String,
      enum: ["draft", "queued", "processing", "completed", "failed"],
      default: "draft",
    },
    delivery_counts: {
      type: Schema.Types.Mixed,
      default: null,
    },
    sent_at: {
      type: Date,
      default: null,
    },
    deleted_at: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    collection: "broadcasts",
  },
);

broadcastSchema.index({ status: 1, createdAt: -1 });

export const Broadcast = mongoose.model("Broadcast", broadcastSchema);
