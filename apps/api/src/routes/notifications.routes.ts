import { Router } from "express";
import type { NextFunction, Request, Response, Router as ExpressRouter } from "express";
import { z } from "zod";
import { authenticateCandidate } from "../middleware/auth.middleware.js";
import { requireTermsConsent } from "../middleware/terms-consent.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import {
  NOTIFICATION_TYPES,
  notificationsService,
} from "../services/notifications/notifications.service.js";
import { sendError, sendPaginatedSuccess, sendSuccess } from "../utils/api-response.js";

const updateSettingsBodySchema = z.object({
  settings: z
    .array(
      z.object({
        type: z.enum(NOTIFICATION_TYPES),
        push: z.boolean(),
        email: z.boolean(),
      }),
    )
    .min(1)
    .max(10),
});

const deviceRegisterBodySchema = z.object({
  platform: z.enum(["android", "ios"]),
  fcm_token: z.string().trim().min(10).max(512),
  device_name: z.string().trim().max(120).nullable().optional(),
});

const deviceDeleteBodySchema = z.object({
  fcm_token: z.string().trim().min(10).max(512),
});

const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  per_page: z.coerce.number().int().min(1).max(50).default(20),
});

const idParamSchema = z.object({
  id: z.string().trim().regex(/^[a-f\d]{24}$/i, "Invalid notification ID."),
});

export function createNotificationsRouter(): ExpressRouter {
  const router: ExpressRouter = Router();

  router.get(
    "/notification-settings",
    authenticateCandidate,
    requireTermsConsent,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const data = await notificationsService.getCandidateSettings(req.user!._id);
        sendSuccess(res, { data, message: "Notification settings fetched." }, 200);
      } catch (err) {
        next(err);
      }
    },
  );

  router.put(
    "/notification-settings",
    authenticateCandidate,
    requireTermsConsent,
    validate({ body: updateSettingsBodySchema }),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const { settings } = req.body as z.infer<typeof updateSettingsBodySchema>;
        const data = await notificationsService.updateCandidateSettings(
          req.user!._id,
          settings,
        );
        sendSuccess(res, { data, message: "Notification settings updated." }, 200);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    "/notification-settings/unsubscribe",
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const token = typeof req.query.token === "string" ? req.query.token : "";
        const result = await notificationsService.unsubscribeByToken(token);
        if (!result.ok) {
          res
            .status(400)
            .send(
              "<!doctype html><html><body style='font-family:sans-serif;padding:40px;text-align:center'><h2>Invalid or expired unsubscribe link</h2><p>Please sign in to Job Setu to update your notification settings.</p></body></html>",
            );
          return;
        }
        res
          .status(200)
          .send(
            "<!doctype html><html><body style='font-family:sans-serif;padding:40px;text-align:center;color:#102B55'><h2>Unsubscribed Successfully</h2><p>You will no longer receive this category of Job Setu emails. You can re-enable alerts anytime inside Notification Settings.</p></body></html>",
          );
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    "/me/devices",
    authenticateCandidate,
    requireTermsConsent,
    validate({ body: deviceRegisterBodySchema }),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const body = req.body as z.infer<typeof deviceRegisterBodySchema>;
        const data = await notificationsService.registerDevice(req.user!._id, body);
        sendSuccess(res, { data, message: "Device token registered." }, 200);
      } catch (err) {
        next(err);
      }
    },
  );

  router.delete(
    "/me/devices",
    authenticateCandidate,
    requireTermsConsent,
    validate({ body: deviceDeleteBodySchema }),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const body = req.body as z.infer<typeof deviceDeleteBodySchema>;
        await notificationsService.removeDevice(req.user!._id, body.fcm_token);
        sendSuccess(res, { data: { removed: true }, message: "Device removed." }, 200);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    "/me/notifications",
    authenticateCandidate,
    requireTermsConsent,
    validate({ query: listQuerySchema }),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const { page, per_page } = req.query as unknown as {
          page: number;
          per_page: number;
        };
        const result = await notificationsService.listCandidateNotifications(
          req.user!._id,
          page,
          per_page,
        );
        sendPaginatedSuccess(
          res,
          result.items,
          result.meta,
          "Notifications fetched.",
          { unread_count: result.unread_count },
        );
      } catch (err) {
        next(err);
      }
    },
  );

  router.patch(
    "/me/notifications/:id/read",
    authenticateCandidate,
    requireTermsConsent,
    validate({ params: idParamSchema }),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const updated = await notificationsService.markNotificationRead(
          req.user!._id,
          String(req.params.id),
        );
        if (!updated) {
          sendError(res, "Notification not found.", [], 404);
          return;
        }
        sendSuccess(res, { data: { read: true }, message: "Marked as read." }, 200);
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}

export const notificationsRouter: ExpressRouter = createNotificationsRouter();
