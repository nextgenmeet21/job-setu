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
      min: [0, "Relaxation years cannot be negative."],
      validate: {
        validator: Number.isInteger,
        message: "Relaxation years must be a non-negative integer.",
      },
    },
    deleted_at: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    collection: "category_relaxations",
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
