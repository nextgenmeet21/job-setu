import type { NextFunction, Request, Response } from "express";
import {
  JobsServiceError,
  jobsService,
  type JobsService,
} from "../services/jobs/index.js";
import {
  sendError,
  sendPaginatedSuccess,
  sendSuccess,
} from "../utils/api-response.js";

function handleJobsError(error: unknown, res: Response, next: NextFunction): void {
  if (error instanceof JobsServiceError) {
    sendError(res, error.message, [], error.statusCode);
    return;
  }
  next(error);
}

export class JobsController {
  constructor(private readonly service: JobsService = jobsService) {}

  public getStatistics = async (
    _req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const data = await this.service.getPlatformStatistics();
      sendSuccess(
        res,
        { data, message: "Platform statistics fetched successfully." },
        200,
      );
    } catch (error) {
      handleJobsError(error, res, next);
    }
  };

  public getHome = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const data = await this.service.getHomeFeed(req.user?._id ?? null);
      sendSuccess(res, { data, message: "Home feed fetched." }, 200);
    } catch (error) {
      handleJobsError(error, res, next);
    }
  };

  public listJobs = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const result = await this.service.listPublicJobs(
        req.query as unknown as Parameters<JobsService["listPublicJobs"]>[0],
        req.user?._id ?? null,
      );
      const { categoryCounts, ...pagination } = result.meta;
      sendPaginatedSuccess(
        res,
        result.items,
        pagination,
        "Published Government IT jobs fetched.",
        { categoryCounts },
      );
    } catch (error) {
      handleJobsError(error, res, next);
    }
  };

  public getJobBySlug = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const data = await this.service.getJobDetailBySlug(
        String(req.params.slug),
        req.user?._id ?? null,
      );
      sendSuccess(res, { data, message: "Job details fetched." }, 200);
    } catch (error) {
      handleJobsError(error, res, next);
    }
  };

  public getRelatedJobs = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const data = await this.service.getRelatedJobs(
        String(req.params.slug),
        req.user?._id ?? null,
      );
      sendSuccess(res, { data, message: "Related jobs fetched." }, 200);
    } catch (error) {
      handleJobsError(error, res, next);
    }
  };

  public getMatchedJobs = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { page, per_page } = req.query as unknown as {
        page: number;
        per_page: number;
      };
      const result = await this.service.getMatchedOrRecommendedJobs(req.user!._id, {
        sortByScore: false,
        page,
        per_page,
      });
      sendPaginatedSuccess(
        res,
        result.items,
        result.meta,
        "Matched jobs fetched.",
      );
    } catch (error) {
      handleJobsError(error, res, next);
    }
  };

  public getRecommendedJobs = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { page, per_page } = req.query as unknown as {
        page: number;
        per_page: number;
      };
      const result = await this.service.getMatchedOrRecommendedJobs(req.user!._id, {
        sortByScore: true,
        page,
        per_page,
      });
      sendPaginatedSuccess(
        res,
        result.items,
        result.meta,
        "Recommended jobs fetched.",
      );
    } catch (error) {
      handleJobsError(error, res, next);
    }
  };

  public getSavedJobs = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { page, per_page } = req.query as unknown as {
        page: number;
        per_page: number;
      };
      const result = await this.service.listSavedJobs(req.user!._id, page, per_page);
      sendPaginatedSuccess(
        res,
        result.items,
        result.meta,
        "Saved jobs fetched.",
      );
    } catch (error) {
      handleJobsError(error, res, next);
    }
  };

  public saveJob = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const data = await this.service.saveJob(req.user!._id, String(req.params.id));
      sendSuccess(res, { data, message: "Job saved to your bookmarks." }, 200);
    } catch (error) {
      handleJobsError(error, res, next);
    }
  };

  public unsaveJob = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const data = await this.service.unsaveJob(req.user!._id, String(req.params.id));
      sendSuccess(res, { data, message: "Job removed from bookmarks." }, 200);
    } catch (error) {
      handleJobsError(error, res, next);
    }
  };
}

export const jobsController = new JobsController();
