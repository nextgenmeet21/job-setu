import mongoose, { Schema } from "mongoose";

const specialisationSchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    degree_id: {
      type: Schema.Types.ObjectId,
      ref: "Degree",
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
    collection: "specialisations",
  },
);

specialisationSchema.index({ name: 1, degree_id: 1 }, { unique: true, partialFilterExpression: { deleted_at: null } });

export const Specialisation = mongoose.model(
  "Specialisation",
  specialisationSchema,
);
