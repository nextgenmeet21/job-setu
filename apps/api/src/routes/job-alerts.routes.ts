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
import { verifySubscriberUnsubscribeToken } from "../services/notifications/notifications.service.js";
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

jobAlertsRouter.get("/job-alerts/unsubscribe", async (req, res, next) => {
  try {
    const token = typeof req.query.token === "string" ? req.query.token.trim() : "";
    const decoded = token ? verifySubscriberUnsubscribeToken(token) : null;
    if (!decoded) {
      res
        .status(400)
        .type("html")
        .send(
          "<!doctype html><html><body style='font-family:sans-serif;padding:40px;text-align:center'><h2>Invalid unsubscribe link</h2><p>This link may be malformed or expired.</p></body></html>",
        );
      return;
    }

    await JobAlertSubscription.updateMany(
      { email: decoded.email, category: decoded.category, deleted_at: null },
      { $set: { deleted_at: new Date() } },
    ).exec();

    res
      .status(200)
      .type("html")
      .send(
        "<!doctype html><html><body style='font-family:sans-serif;padding:40px;text-align:center'><h2>Unsubscribed</h2><p>You will no longer receive job alert emails for this category.</p></body></html>",
      );
  } catch (error) {
    next(error);
  }
});
