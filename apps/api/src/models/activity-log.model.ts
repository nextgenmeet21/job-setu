import mongoose, { Schema } from "mongoose";

const activityLogSchema = new Schema(
  {
    admin_id: {
      type: Schema.Types.ObjectId,
      ref: "Admin",
      default: null,
    },
    // Set for candidate (user) activity; null for admin activity.
    user_id: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    action: {
      type: String,
      required: true,
      enum: ["create", "update", "delete", "login", "logout"],
    },
    subject_type: {
      type: String,
      required: true,
      trim: true,
    },
    subject_id: {
      type: Schema.Types.ObjectId,
      default: null,
    },
    description: {
      type: String,
      default: null,
    },
    changes: {
      type: Schema.Types.Mixed,
      default: null,
    },
    ip_address: {
      type: String,
      default: null,
    },
    user_agent: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    collection: "activity_log",
  },
);

activityLogSchema.index({ admin_id: 1, createdAt: -1 });
activityLogSchema.index({ subject_type: 1, subject_id: 1 });

export const ActivityLog = mongoose.model(
  "ActivityLog",
  activityLogSchema,
);
