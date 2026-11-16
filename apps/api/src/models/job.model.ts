import mongoose, { Schema } from "mongoose";

const jobModelSchema = new Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    organisation_id: {
      type: Schema.Types.ObjectId,
      ref: "Organisation",
      required: true,
    },
    department: {
      type: String,
      default: null,
    },
    advt_no: {
      type: String,
      default: null,
    },
    notification_date: {
      type: Date,
      default: null,
    },
    total_vacancies: {
      type: Number,
      default: null,
    },
    pay_scale: {
      type: String,
      default: null,
    },
    salary_min: {
      type: Number,
      default: null,
    },
    salary_max: {
      type: Number,
      default: null,
    },
    start_date: {
      type: Date,
      default: null,
    },
    last_date: {
      type: Date,
      default: null,
    },
    fee_last_date: {
      type: Date,
      default: null,
    },
    exam_date_text: {
      type: String,
      default: null,
    },
    fee_text: {
      type: String,
      default: null,
    },
    min_age: {
      type: Number,
      default: null,
    },
    max_age: {
      type: Number,
      default: null,
    },
    age_cutoff_date: {
      type: Date,
      default: null,
    },
    min_percent: {
      type: Number,
      default: null,
    },
    final_year_allowed: {
      type: Boolean,
      default: false,
    },
    min_experience_months: {
      type: Number,
      default: null,
    },
    eligibility_html: {
      type: String,
      default: null,
    },
    selection_html: {
      type: String,
      default: null,
    },
    how_to_apply_html: {
      type: String,
      default: null,
    },
    notification_url: {
      type: String,
      default: null,
    },
    apply_url: {
      type: String,
      default: null,
    },
    official_website: {
      type: String,
      default: null,
    },
    meta_title: {
      type: String,
      default: null,
    },
    meta_description: {
      type: String,
      default: null,
    },
    status: {
      type: String,
      enum: ["draft", "published", "expired", "archived"],
      default: "draft",
      required: true,
    },
    is_featured: {
      type: Boolean,
      default: false,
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
  },
);

jobModelSchema.index({ status: 1, last_date: 1 });
jobModelSchema.index({ organisation_id: 1 });
jobModelSchema.index({ published_at: -1 });

export const Job = mongoose.model("Job", jobModelSchema);
