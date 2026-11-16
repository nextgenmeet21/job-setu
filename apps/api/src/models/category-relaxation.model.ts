import mongoose, { Schema } from "mongoose";

const categoryRelaxationSchema = new Schema(
  {
    category_id: {
      type: Schema.Types.ObjectId,
      ref: "Category",
      required: true,
    },
    years: {
      type: Number,
      required: true,
      default: 0,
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

categoryRelaxationSchema.index(
  { category_id: 1 },
  { unique: true, partialFilterExpression: { deleted_at: null } },
);

export const CategoryRelaxation = mongoose.model(
  "CategoryRelaxation",
  categoryRelaxationSchema,
);
