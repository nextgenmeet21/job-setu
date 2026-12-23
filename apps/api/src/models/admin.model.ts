
import mongoose, { Schema } from "mongoose";

const adminSchema = new Schema(
  {
    name: {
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

    password_hash: {
      type: String,
      required: true,
      select: false,
    },

    role: {
      type: String,
      required: true,
      default: "super_admin",
      trim: true,
    },

    permitted_modules: {
      type: [String],
      default: [],
    },

    two_factor_secret: {
      type: String,
      default: null,
      select: false,
    },

    two_factor_enabled: {
      type: Boolean,
      default: false,
    },

    last_login_at: {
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
    collection: "admins",
  },
);

adminSchema.index({ email: 1 }, { unique: true, partialFilterExpression: { deleted_at: null } });

export const Admin = mongoose.model("Admin", adminSchema);
