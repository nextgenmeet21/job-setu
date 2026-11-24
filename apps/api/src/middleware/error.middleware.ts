import type { ErrorRequestHandler } from "express";
import { sendError } from "../utils/api-response.js";
import { logger } from "../utils/logger.js";

export const errorHandler: ErrorRequestHandler = (
  error: unknown,
  req,
  res,
  next,
) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  const err = error instanceof Error ? error : new Error("Unknown error");

  logger.error(
    {
      context: "SERVER",
      err,
      method: req.method,
      path: req.path,
    },
    "Unhandled application error",
  );

  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  ) {
    sendError(res, "A record with this value already exists", [], 409);
    return;
  }

  if (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    error.name === "ValidationError"
  ) {
    sendError(res, "Database validation failed", [], 400);
    return;
  }

  if (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    error.name === "CastError"
  ) {
    sendError(res, "Resource not found or invalid identifier format", [], 404);
    return;
  }

  const statusCode =
    typeof error === "object" &&
    error !== null &&
    "statusCode" in error &&
    typeof error.statusCode === "number" &&
    error.statusCode >= 400 &&
    error.statusCode < 500
      ? error.statusCode
      : 500;

  const message =
    statusCode < 500 ? err.message : "Internal server error";

  sendError(res, message, [], statusCode);
};
