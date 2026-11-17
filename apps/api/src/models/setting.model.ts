import mongoose, { Schema } from "mongoose";

const settingSchema = new Schema(
  {
    key: {
      type: String,
      required: true,
      trim: true,
    },
    value: {
      type: Schema.Types.Mixed,
      default: null,
    },
    group: {
      type: String,
      default: "general",
      trim: true,
    },
    description: {
      type: String,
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
    collection: "settings",
  },
);

settingSchema.index({ key: 1 }, { unique: true, partialFilterExpression: { deleted_at: null } });

export const Setting = mongoose.model("Setting", settingSchema);
