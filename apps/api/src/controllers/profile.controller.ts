import type { NextFunction, Request, Response } from "express";
import {
  ProfileNotFoundError,
  ProfileValidationError,
  profileService,
  type ProfileService,
} from "../services/profile/index.js";
import { sendCreated, sendError, sendSuccess } from "../utils/api-response.js";

function getBaseApiUrl(req: Request): string {
  const host = req.get("host");
  const protocol = req.protocol || "http";
  return host ? `${protocol}://${host}` : "http://localhost:5000";
}

function handleProfileError(
  error: unknown,
  res: Response,
  next: NextFunction,
): void {
  if (error instanceof ProfileValidationError) {
    sendError(
      res,
      error.message,
      error.field
        ? [
            {
              field: error.field,
              code: "PROFILE_VALIDATION_ERROR",
              message: error.message,
            },
          ]
        : [],
      error.statusCode,
    );
    return;
  }

  if (error instanceof ProfileNotFoundError) {
    sendError(res, error.message, [], error.statusCode);
    return;
  }

  next(error);
}

export class ProfileController {
  constructor(private readonly service: ProfileService = profileService) {}

  public getProfile = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const userId = req.user!._id;
      const data = await this.service.getHydratedProfile(userId);
      sendSuccess(res, { data, message: "Candidate profile fetched." }, 200);
    } catch (error) {
      handleProfileError(error, res, next);
    }
  };

  public updateBasic = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const data = await this.service.updateBasicDetails(req.user!._id, req.body);
      sendSuccess(
        res,
        { data, message: "Basic details saved successfully." },
        200,
      );
    } catch (error) {
      handleProfileError(error, res, next);
    }
  };

  public updateCategory = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const data = await this.service.updateCategoryDetails(req.user!._id, req.body);
      sendSuccess(
        res,
        { data, message: "Category and eligibility details saved." },
        200,
      );
    } catch (error) {
      handleProfileError(error, res, next);
    }
  };

  public listEducations = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const educations = await this.service.listEducations(req.user!._id);
      sendSuccess(
        res,
        { data: { educations }, message: "Education records fetched." },
        200,
      );
    } catch (error) {
      handleProfileError(error, res, next);
    }
  };

  public createEducation = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const data = await this.service.createEducation(req.user!._id, req.body);
      sendCreated(res, { data, message: "Education qualification added." });
    } catch (error) {
      handleProfileError(error, res, next);
    }
  };

  public updateEducation = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const data = await this.service.updateEducation(
        req.user!._id,
        String(req.params.id),
        req.body,
      );
      sendSuccess(res, { data, message: "Education qualification updated." }, 200);
    } catch (error) {
      handleProfileError(error, res, next);
    }
  };

  public deleteEducation = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const data = await this.service.deleteEducation(
        req.user!._id,
        String(req.params.id),
      );
      sendSuccess(res, { data, message: "Education qualification removed." }, 200);
    } catch (error) {
      handleProfileError(error, res, next);
    }
  };

  public updateSkills = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const data = await this.service.updateSkillsAndCertifications(
        req.user!._id,
        req.body,
      );
      sendSuccess(
        res,
        { data, message: "Skills and certifications saved." },
        200,
      );
    } catch (error) {
      handleProfileError(error, res, next);
    }
  };

  public listExperiences = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const data = await this.service.listExperiences(req.user!._id);
      sendSuccess(res, { data, message: "Experience entries fetched." }, 200);
    } catch (error) {
      handleProfileError(error, res, next);
    }
  };

  public createExperience = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const data = await this.service.createExperience(req.user!._id, req.body);
      sendCreated(res, { data, message: "Work experience added." });
    } catch (error) {
      handleProfileError(error, res, next);
    }
  };

  public updateExperience = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const data = await this.service.updateExperience(
        req.user!._id,
        String(req.params.id),
        req.body,
      );
      sendSuccess(res, { data, message: "Work experience updated." }, 200);
    } catch (error) {
      handleProfileError(error, res, next);
    }
  };

  public deleteExperience = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const data = await this.service.deleteExperience(
        req.user!._id,
        String(req.params.id),
      );
      sendSuccess(res, { data, message: "Work experience removed." }, 200);
    } catch (error) {
      handleProfileError(error, res, next);
    }
  };

  public confirmExperienceStep = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const data = await this.service.confirmExperienceStep(req.user!._id);
      sendSuccess(res, { data, message: "Experience step confirmed." }, 200);
    } catch (error) {
      handleProfileError(error, res, next);
    }
  };

  public updatePreferences = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const data = await this.service.updatePreferences(req.user!._id, req.body);
      sendSuccess(res, { data, message: "Job preferences saved." }, 200);
    } catch (error) {
      handleProfileError(error, res, next);
    }
  };

  public uploadResume = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const file = req.file;
      if (!file) {
        sendError(
          res,
          "Please attach a resume file (PDF, DOC, or DOCX up to 5 MB).",
          [
            {
              field: "resume",
              code: "RESUME_REQUIRED",
              message: "Resume file is required.",
            },
          ],
          400,
        );
        return;
      }

      const data = await this.service.uploadResume(req.user!._id, file);
      sendSuccess(res, { data, message: "Resume uploaded successfully." }, 200);
    } catch (error) {
      handleProfileError(error, res, next);
    }
  };

  public getResumeDownloadUrl = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const data = await this.service.getSignedResumeDownload(
        req.user!._id,
        getBaseApiUrl(req),
      );
      sendSuccess(res, { data, message: "Signed resume URL generated." }, 200);
    } catch (error) {
      handleProfileError(error, res, next);
    }
  };

  public downloadResumeByToken = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const token = String(req.query.token || "");
      const file = await this.service.streamResumeByToken(token);
      const safeFilename = file.originalName.replace(/["\r\n]/g, "_");
      res.setHeader("Content-Type", file.mime);
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${safeFilename}"`,
      );
      res.setHeader("Cache-Control", "private, no-store");
      res.status(200).send(file.buffer);
    } catch (error) {
      handleProfileError(error, res, next);
    }
  };

  public completeOnboarding = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const data = await this.service.completeOnboarding(req.user!._id);
      sendSuccess(
        res,
        {
          data,
          message: "Onboarding completed! Welcome to your Job Setu dashboard.",
        },
        200,
      );
    } catch (error) {
      handleProfileError(error, res, next);
    }
  };
}

export const profileController = new ProfileController();
