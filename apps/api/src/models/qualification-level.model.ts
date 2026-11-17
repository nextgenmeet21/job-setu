import mongoose, { Schema } from "mongoose";

const qualificationLevelSchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    sort_order: {
      type: Number,
      default: 0,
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
    collection: "qualification_levels",
  },
);

qualificationLevelSchema.index({ name: 1 }, { unique: true, partialFilterExpression: { deleted_at: null } });

export const QualificationLevel = mongoose.model(
  "QualificationLevel",
  qualificationLevelSchema,
);
