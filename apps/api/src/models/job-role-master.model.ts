import mongoose, { Schema } from "mongoose";

const jobRoleMasterSchema = new Schema(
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
    collection: "job_roles",
  },
);

jobRoleMasterSchema.index({ slug: 1 }, { unique: true, partialFilterExpression: { deleted_at: null } });

export const JobRoleMaster = mongoose.model(
  "JobRoleMaster",
  jobRoleMasterSchema,
);
