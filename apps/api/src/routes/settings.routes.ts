import { Router } from "express";
import type {
  NextFunction,
  Request,
  RequestHandler,
  Response,
  Router as ExpressRouter,
} from "express";
import { settingsService } from "../services/settings/settings.service.js";
import { sendError, sendSuccess } from "../utils/api-response.js";

const noStore: RequestHandler = (_req, res, next) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
  next();
};

export function createSettingsRouter(): ExpressRouter {
  const router: ExpressRouter = Router();

  router.get(
    "/config",
    noStore,
    async (_req: Request, res: Response, next: NextFunction) => {
      try {
        const config = await settingsService.getPublicConfig();
        sendSuccess(res, { data: config, message: "Site configuration fetched." }, 200);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    "/pages/:slug",
    noStore,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const page = await settingsService.getPublicPageBySlug(
          String(req.params.slug),
        );
        if (!page) {
          sendError(res, "Page not found.", [], 404);
          return;
        }
        sendSuccess(res, { data: page, message: "Page fetched." }, 200);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    "/seo/slugs",
    noStore,
    async (_req: Request, res: Response, next: NextFunction) => {
      try {
        const data = await settingsService.getSeoSlugs();
        sendSuccess(res, { data, message: "SEO slugs fetched." }, 200);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    "/seo/sitemap/jobs",
    noStore,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const month =
          typeof req.query.month === "string" ? req.query.month : undefined;
        const data = await settingsService.getSeoSitemapJobs(month);
        sendSuccess(res, { data, message: "Sitemap jobs fetched." }, 200);
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}

export const settingsRouter: ExpressRouter = createSettingsRouter();
