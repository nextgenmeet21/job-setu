import { Router } from "express";
import type { Router as ExpressRouter } from "express";
import { z } from "zod";
import {
  createMongoRateLimiter,
  extractClientIp,
  hashRateLimitIdentifier,
} from "../middleware/rate-limit.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import { JobAlertSubscription } from "../models/job-alert-subscription.model.js";
import { sendSuccess } from "../utils/api-response.js";

const subscribeSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  category: z.string().trim().min(1).max(120),
});

const subscribeLimiter = createMongoRateLimiter({
  windowMs: 60 * 60 * 1000,
  max: 10,
  keyGenerator: (req) =>
    "job-alert:ip:" + hashRateLimitIdentifier(extractClientIp(req)),
  message: "Too many subscription requests. Please try again later.",
});

export const jobAlertsRouter: ExpressRouter = Router();

jobAlertsRouter.post(
  "/job-alerts/subscribe",
  validate({ body: subscribeSchema }),
  subscribeLimiter,
  async (req, res, next) => {
    try {
      const { email, category } = req.body as z.infer<typeof subscribeSchema>;
      await JobAlertSubscription.updateOne(
        { email, category, deleted_at: null },
        { $setOnInsert: { email, category, deleted_at: null } },
        { upsert: true },
      );
      sendSuccess(res, { data: { subscribed: true }, message: "Job alert saved." }, 200);
    } catch (error) {
      if ((error as { code?: number }).code === 11000) {
        sendSuccess(res, { data: { subscribed: true }, message: "Job alert saved." }, 200);
        return;
      }
      next(error);
    }
  },
);
