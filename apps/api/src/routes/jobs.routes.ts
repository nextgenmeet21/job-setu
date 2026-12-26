import { Router } from "express";
import type { RequestHandler, Router as ExpressRouter } from "express";
import { jobsController } from "../controllers/jobs.controller.js";
import { authenticateCandidate } from "../middleware/auth.middleware.js";
import { requireTermsConsent } from "../middleware/terms-consent.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import {
  candidateJobsPaginationSchema,
  jobObjectIdParamSchema,
  jobSlugParamSchema,
  publicJobsQuerySchema,
} from "../validators/jobs.validator.js";

export function createJobsRouter(): ExpressRouter {
  const router: ExpressRouter = Router();

  const noStore: RequestHandler = (_req, res, next) => {
    res.setHeader(
      "Cache-Control",
      "no-store, no-cache, must-revalidate, private",
    );
    next();
  };

  // Public discovery & stats endpoints (automatically personalized if candidate cookie is sent)
  router.get("/statistics", noStore, jobsController.getStatistics);
  router.get("/home", noStore, jobsController.getHome);
  router.get(
    "/jobs",
    noStore,
    validate({ query: publicJobsQuerySchema }),
    jobsController.listJobs,
  );
  router.get(
    "/jobs/:slug",
    noStore,
    validate({ params: jobSlugParamSchema }),
    jobsController.getJobBySlug,
  );
  router.get(
    "/jobs/:slug/related",
    noStore,
    validate({ params: jobSlugParamSchema }),
    jobsController.getRelatedJobs,
  );

  // Authenticated candidate matching & bookmarks
  router.get(
    "/me/matched-jobs",
    noStore,
    authenticateCandidate,
    requireTermsConsent,
    validate({ query: candidateJobsPaginationSchema }),
    jobsController.getMatchedJobs,
  );
  router.get(
    "/me/recommended-jobs",
    noStore,
    authenticateCandidate,
    requireTermsConsent,
    validate({ query: candidateJobsPaginationSchema }),
    jobsController.getRecommendedJobs,
  );
  router.get(
    "/me/saved-jobs",
    noStore,
    authenticateCandidate,
    requireTermsConsent,
    validate({ query: candidateJobsPaginationSchema }),
    jobsController.getSavedJobs,
  );
  router.post(
    "/jobs/:id/save",
    noStore,
    authenticateCandidate,
    requireTermsConsent,
    validate({ params: jobObjectIdParamSchema }),
    jobsController.saveJob,
  );
  router.delete(
    "/jobs/:id/save",
    noStore,
    authenticateCandidate,
    requireTermsConsent,
    validate({ params: jobObjectIdParamSchema }),
    jobsController.unsaveJob,
  );

  return router;
}

export const jobsRouter: ExpressRouter = createJobsRouter();
