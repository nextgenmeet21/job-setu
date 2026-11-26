import mongoose, { Schema } from "mongoose";

const adminSessionSchema = new Schema(
  {
    admin_id: {
      type: Schema.Types.ObjectId,
      ref: "Admin",
      required: true,
    },
    token_hash: {
      type: String,
      required: true,
      unique: true,
      select: false,
    },
    ip_address: {
      type: String,
      default: null,
      trim: true,
    },
    user_agent: {
      type: String,
      default: null,
      trim: true,
    },
    device_name: {
      type: String,
      default: null,
      trim: true,
    },
    expires_at: {
      type: Date,
      required: true,
    },
    revoked_at: {
      type: Date,
      default: null,
    },
    last_used_at: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    collection: "admin_sessions",
  },
);

adminSessionSchema.index({ admin_id: 1, revoked_at: 1 });
adminSessionSchema.index({ expires_at: 1 }, { expireAfterSeconds: 0 });

export const AdminSession = mongoose.model("AdminSession", adminSessionSchema);
