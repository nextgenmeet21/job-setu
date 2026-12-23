import mongoose, { Schema } from "mongoose";

const notificationSchema = new Schema(
  {
    user_id: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    type: {
      type: String,
      required: true,
      trim: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    message: {
      type: String,
      required: true,
    },
    data: {
      type: Schema.Types.Mixed,
      default: null,
    },
    channel: {
      type: String,
      enum: ["push", "email", "in_app"],
      default: "in_app",
    },
    delivery_status: {
      type: String,
      enum: ["sent", "failed"],
      default: "sent",
    },
    read_at: {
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
    collection: "notifications",
  },
);

notificationSchema.index({ user_id: 1, createdAt: -1 });
notificationSchema.index({ user_id: 1, read_at: 1 });
notificationSchema.index({ createdAt: -1, channel: 1, delivery_status: 1 });

export const Notification = mongoose.model(
  "Notification",
  notificationSchema,
);
