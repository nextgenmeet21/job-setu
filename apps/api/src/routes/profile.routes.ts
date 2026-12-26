import { Router } from "express";
import type { NextFunction, Request, Response, Router as ExpressRouter } from "express";
import multer from "multer";
import { profileController } from "../controllers/profile.controller.js";
import { dataExportHandlers } from "../controllers/data-export.controller.js";
import { authenticateCandidate } from "../middleware/auth.middleware.js";
import { requireTermsConsent } from "../middleware/terms-consent.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import { sendError } from "../utils/api-response.js";
import {
  basicProfileSchema,
  categoryProfileSchema,
  educationBodySchema,
  experienceBodySchema,
  itemIdParamSchema,
  preferencesProfileSchema,
  resumeDownloadQuerySchema,
  skillsProfileSchema,
} from "../validators/profile.validator.js";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB
    files: 1,
  },
});

function handleResumeUploadMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  upload.single("resume")(req, res, (err: unknown) => {
    if (!err) {
      next();
      return;
    }

    if (err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE") {
      sendError(
        res,
        "Resume file exceeds the 5 MB limit.",
        [
          {
            field: "resume",
            code: "FILE_TOO_LARGE",
            message: "Resume file size cannot exceed 5 MB.",
          },
        ],
        400,
      );
      return;
    }

    const message =
      err instanceof Error ? err.message : "Failed to process uploaded file.";
    sendError(res, message, [{ field: "resume", message }], 400);
  });
}

export function createProfileRouter(): ExpressRouter {
  const router: ExpressRouter = Router();

  router.use("/profile", (_req, res, next) => {
    res.setHeader(
      "Cache-Control",
      "no-store, no-cache, must-revalidate, private",
    );
    next();
  });

  // Signed token download endpoint (verifies JWT signature + purpose instead of bearer session)
  router.get(
    "/profile/resume/download",
    validate({ query: resumeDownloadQuerySchema }),
    profileController.downloadResumeByToken,
  );

  // All remaining profile/onboarding endpoints require authenticated candidate + current terms consent
  router.use("/profile", authenticateCandidate, requireTermsConsent);

  router.get("/profile", profileController.getProfile);

  router.get("/profile/export", authenticateCandidate, ...dataExportHandlers);

  router.put(
    "/profile/basic",
    authenticateCandidate,
    validate({ body: basicProfileSchema }),
    profileController.updateBasic,
  );

  router.put(
    "/profile/category",
    authenticateCandidate,
    validate({ body: categoryProfileSchema }),
    profileController.updateCategory,
  );

  router.get(
    "/profile/educations",
    authenticateCandidate,
    profileController.listEducations,
  );
  router.post(
    "/profile/educations",
    authenticateCandidate,
    validate({ body: educationBodySchema }),
    profileController.createEducation,
  );
  router.put(
    "/profile/educations/:id",
    authenticateCandidate,
    validate({ params: itemIdParamSchema, body: educationBodySchema }),
    profileController.updateEducation,
  );
  router.delete(
    "/profile/educations/:id",
    authenticateCandidate,
    validate({ params: itemIdParamSchema }),
    profileController.deleteEducation,
  );

  router.put(
    "/profile/skills",
    authenticateCandidate,
    validate({ body: skillsProfileSchema }),
    profileController.updateSkills,
  );

  router.get(
    "/profile/experiences",
    authenticateCandidate,
    profileController.listExperiences,
  );
  router.post(
    "/profile/experiences",
    authenticateCandidate,
    validate({ body: experienceBodySchema }),
    profileController.createExperience,
  );
  router.put(
    "/profile/experiences/:id",
    authenticateCandidate,
    validate({ params: itemIdParamSchema, body: experienceBodySchema }),
    profileController.updateExperience,
  );
  router.delete(
    "/profile/experiences/:id",
    authenticateCandidate,
    validate({ params: itemIdParamSchema }),
    profileController.deleteExperience,
  );
  router.post(
    "/profile/experiences/confirm",
    authenticateCandidate,
    profileController.confirmExperienceStep,
  );

  router.put(
    "/profile/preferences",
    authenticateCandidate,
    validate({ body: preferencesProfileSchema }),
    profileController.updatePreferences,
  );

  router.post(
    "/profile/resume",
    authenticateCandidate,
    handleResumeUploadMiddleware,
    profileController.uploadResume,
  );
  router.get(
    "/profile/resume",
    authenticateCandidate,
    profileController.getResumeDownloadUrl,
  );

  router.post(
    "/profile/complete-onboarding",
    authenticateCandidate,
    profileController.completeOnboarding,
  );

  return router;
}

export const profileRouter: ExpressRouter = createProfileRouter();
