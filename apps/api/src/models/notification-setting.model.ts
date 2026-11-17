import mongoose, { Schema } from "mongoose";

const notificationSettingSchema = new Schema(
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
    push: {
      type: Boolean,
      default: true,
    },
    email: {
      type: Boolean,
      default: true,
    },
    deleted_at: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    collection: "notification_settings",
  },
);

notificationSettingSchema.index(
  { user_id: 1, type: 1 },
  { unique: true, partialFilterExpression: { deleted_at: null } },
);

export const NotificationSetting = mongoose.model(
  "NotificationSetting",
  notificationSettingSchema,
);
