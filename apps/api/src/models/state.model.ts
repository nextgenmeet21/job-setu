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
      lowercase: true,
      trim: true,
    },
    code: {
      type: String,
      default: null,
      uppercase: true,
      trim: true,
      validate: {
        validator: function (value: string | null): boolean {
          if (value == null) return true;
          return /^[A-Z]{2,5}$/.test(value);
        },
        message: "State code must be 2 to 5 uppercase alphabetical characters.",
      },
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
    collection: "states",
  },
);

stateSchema.index({ slug: 1 }, { unique: true, partialFilterExpression: { deleted_at: null } });
stateSchema.index({ name: 1 }, { unique: true, partialFilterExpression: { deleted_at: null } });

export const State = mongoose.model("State", stateSchema);
