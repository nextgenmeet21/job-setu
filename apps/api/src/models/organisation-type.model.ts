import mongoose, { Schema } from "mongoose";

const organisationTypeSchema = new Schema(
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
    collection: "organisation_types",
  },
);

organisationTypeSchema.index({ slug: 1 }, { unique: true, partialFilterExpression: { deleted_at: null } });

export const OrganisationType = mongoose.model(
  "OrganisationType",
  organisationTypeSchema,
);
