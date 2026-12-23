import mongoose, { Schema } from "mongoose";

const jobAlertSubscriptionSchema = new Schema(
  {
    email: { type: String, required: true, lowercase: true, trim: true },
    category: { type: String, required: true, trim: true },
    deleted_at: { type: Date, default: null },
  },
  {
    timestamps: true,
    versionKey: false,
    collection: "job_alert_subscriptions",
  },
);

jobAlertSubscriptionSchema.index(
  { email: 1, category: 1 },
  { unique: true, partialFilterExpression: { deleted_at: null } },
);

export const JobAlertSubscription = mongoose.model(
  "JobAlertSubscription",
  jobAlertSubscriptionSchema,
);
