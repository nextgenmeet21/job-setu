import mongoose, { Schema } from "mongoose";

const stateSchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    code: {
      type: String,
      default: null,
      uppercase: true,
      trim: true,
    },
    is_active: {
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
  },
);

stateSchema.index({ name: 1 }, { unique: true, partialFilterExpression: { deleted_at: null } });

export const State = mongoose.model("State", stateSchema);
