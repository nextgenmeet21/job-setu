import mongoose, { Schema } from "mongoose";

const degreeSchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    slug: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    qualification_level_id: {
      type: Schema.Types.ObjectId,
      ref: "QualificationLevel",
      default: null,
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
    collection: "degrees",
  },
);

degreeSchema.index({ slug: 1 }, { unique: true, partialFilterExpression: { deleted_at: null } });
degreeSchema.index({ name: 1 }, { unique: true, partialFilterExpression: { deleted_at: null } });

export const Degree = mongoose.model("Degree", degreeSchema);
