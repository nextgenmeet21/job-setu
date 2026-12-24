import type { NextFunction, Request, Response } from "express";
import {
  createMongoRateLimiter,
  hashRateLimitIdentifier,
} from "../middleware/rate-limit.middleware.js";
import { buildCandidateDataExport } from "../services/profile/data-export.service.js";
import { ProfileNotFoundError } from "../services/profile/index.js";
import { sendError } from "../utils/api-response.js";

const dataExportLimiter = createMongoRateLimiter({
  windowMs: 60 * 60 * 1000,
  max: 5,
  keyGenerator: (req) =>
    `profile:export:${hashRateLimitIdentifier(String(req.user!._id))}`,
  message: "Too many data export requests. Please try again after an hour.",
});

async function downloadDataExport(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await buildCandidateDataExport(req.user!._id);
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="jobsetu-my-data-${data.exported_at.slice(0, 10)}.json"`,
    );
    res.status(200).send(JSON.stringify(data, null, 2));
  } catch (error) {
    if (error instanceof ProfileNotFoundError) {
      sendError(res, error.message, [], error.statusCode);
      return;
    }
    next(error);
  }
}

export const dataExportHandlers = [dataExportLimiter, downloadDataExport] as const;
