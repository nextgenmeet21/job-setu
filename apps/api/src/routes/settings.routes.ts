import { Router } from "express";
import type { NextFunction, Request, Response, Router as ExpressRouter } from "express";
import { settingsService } from "../services/settings/settings.service.js";
import { sendError, sendSuccess } from "../utils/api-response.js";

export function createSettingsRouter(): ExpressRouter {
  const router: ExpressRouter = Router();

  router.get(
    "/config",
    async (_req: Request, res: Response, next: NextFunction) => {
      try {
        const config = await settingsService.getPublicConfig();
        res.setHeader("Cache-Control", "public, max-age=120");
        sendSuccess(res, { data: config, message: "Site configuration fetched." }, 200);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    "/pages/:slug",
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const page = await settingsService.getPublicPageBySlug(
          String(req.params.slug),
        );
        if (!page) {
          sendError(res, "Page not found.", [], 404);
          return;
        }
        res.setHeader("Cache-Control", "public, max-age=120");
        sendSuccess(res, { data: page, message: "Page fetched." }, 200);
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}

export const settingsRouter: ExpressRouter = createSettingsRouter();
