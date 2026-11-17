import mongoose, { Schema } from "mongoose";

const certificationSchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    issuing_authority: {
      type: String,
      default: null,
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
    collection: "certifications",
  },
);

certificationSchema.index({ name: 1 }, { unique: true, partialFilterExpression: { deleted_at: null } });

export const Certification = mongoose.model(
  "Certification",
  certificationSchema,
);
