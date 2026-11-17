import mongoose, { Schema } from "mongoose";

const adPlacementSchema = new Schema(
  {
    placement: {
      type: String,
      required: true,
      trim: true,
    },
    platform: {
      type: String,
      required: true,
      enum: ["web", "app"],
    },
    provider: {
      type: String,
      required: true,
      enum: ["adsense", "admob"],
    },
    ad_unit_id: {
      type: String,
      default: null,
      trim: true,
    },
    is_enabled: {
      type: Boolean,
      default: false,
    },
    deleted_at: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    collection: "ad_placements",
  },
);

adPlacementSchema.index({ platform: 1, placement: 1 }, { unique: true, partialFilterExpression: { deleted_at: null } });

export const AdPlacement = mongoose.model(
  "AdPlacement",
  adPlacementSchema,
);
