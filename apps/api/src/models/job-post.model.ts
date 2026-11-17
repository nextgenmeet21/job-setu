import mongoose, { Schema } from "mongoose";

const jobPostSchema = new Schema(
  {
    job_id: {
      type: Schema.Types.ObjectId,
      ref: "Job",
      required: true,
    },
    post_name: {
      type: String,
      required: true,
      trim: true,
    },
    vacancies: {
      type: Number,
      required: true,
    },
    category_split: {
      type: Schema.Types.Mixed,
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
    collection: "job_posts",
  },
);

jobPostSchema.index({ job_id: 1 });

export const JobPost = mongoose.model("JobPost", jobPostSchema);
