import mongoose, { Schema } from "mongoose";

// One row per (job, recipient). The key is the _id, so it is unique even with autoIndex off.
const jobAlertDeliverySchema = new Schema(
  { _id: { type: String, required: true } },
  { timestamps: true, versionKey: false, collection: "job_alert_deliveries" },
);

export const JobAlertDelivery = mongoose.model("JobAlertDelivery", jobAlertDeliverySchema);
