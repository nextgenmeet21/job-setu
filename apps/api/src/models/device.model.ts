import mongoose, { Schema } from "mongoose";

const deviceSchema = new Schema(
  {
    user_id: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    platform: {
      type: String,
      required: true,
      enum: ["android", "ios"],
    },
    fcm_token: {
      type: String,
      required: true,
    },
    device_name: {
      type: String,
      default: null,
    },
    last_seen_at: {
      type: Date,
      default: Date.now,
    },
    deleted_at: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    collection: "devices",
  },
);

deviceSchema.index({ user_id: 1 });
deviceSchema.index(
  { fcm_token: 1 },
  { unique: true, partialFilterExpression: { deleted_at: null } },
);

export const Device = mongoose.model("Device", deviceSchema);
