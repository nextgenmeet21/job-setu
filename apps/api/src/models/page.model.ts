import mongoose, { Schema } from "mongoose";

const pageSchema = new Schema(
  {
    title: {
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
    badge_label: {
      type: String,
      default: null,
      trim: true,
    },
    subtitle: {
      type: String,
      default: null,
      trim: true,
    },
    content: {
      type: String,
      default: "",
    },
    meta_title: {
      type: String,
      default: null,
    },
    meta_description: {
      type: String,
      default: null,
    },
    contact_details: {
      email: { type: String, default: null },
      phone: { type: String, default: null },
      address: { type: String, default: null },
      response_time: { type: String, default: null },
    },
    status: {
      type: String,
      enum: ["draft", "published"],
      default: "draft",
    },
    published_at: {
      type: Date,
      default: null,
    },
    deleted_at: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    collection: "pages",
  },
);

pageSchema.index({ slug: 1 }, { unique: true, partialFilterExpression: { deleted_at: null } });

export const Page = mongoose.model("Page", pageSchema);
