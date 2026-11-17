
import mongoose, { Schema } from "mongoose";

const resumeSchema = new Schema(
  {
    user_id: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    path: {
      type: String,
      required: true,
    },
    original_name: {
      type: String,
      required: true,
      trim: true,
    },
    mime: {
      type: String,
      required: true,
    },
    size: {
      type: Number,
      required: true,
    },
    deleted_at: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    collection: "resumes",
  },
);

resumeSchema.index(
  { user_id: 1 },
  {
    unique: true,
    partialFilterExpression: { deleted_at: null },
  },
);

export const Resume = mongoose.model("Resume", resumeSchema);
