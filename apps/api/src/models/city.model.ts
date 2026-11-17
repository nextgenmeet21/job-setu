import mongoose, { Schema } from "mongoose";

const citySchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    state_id: {
      type: Schema.Types.ObjectId,
      ref: "State",
      required: true,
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
    collection: "cities",
  },
);

citySchema.index({ state_id: 1, name: 1 }, { unique: true, partialFilterExpression: { deleted_at: null } });

export const City = mongoose.model("City", citySchema);
