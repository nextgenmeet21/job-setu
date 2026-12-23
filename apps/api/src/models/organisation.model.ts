import mongoose, { Schema } from "mongoose";

const organisationSchema = new Schema(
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
    organisation_type_id: {
      type: Schema.Types.ObjectId,
      ref: "OrganisationType",
      required: true,
    },
    state_id: {
      type: Schema.Types.ObjectId,
      ref: "State",
      default: null,
    },
    logo: {
      type: String,
      default: null,
    },
    website: {
      type: String,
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
    collection: "organisations",
  },
);

organisationSchema.index({ slug: 1 }, { unique: true, partialFilterExpression: { deleted_at: null } });

export const Organisation = mongoose.model(
  "Organisation",
  organisationSchema,
);
