import type { Response } from "express";

interface SuccessResponseOptions<T> {
  data: T;
  message?: string;
  meta?: Record<string, unknown>;
}

interface ApiError {
  field?: string;
  message: string;
}

export function sendSuccess<T>(
  res: Response,
  options: SuccessResponseOptions<T>,
  statusCode = 200,
): Response {
  return res.status(statusCode).json({
    data: options.data,
    meta: options.meta ?? {},
    message: options.message ?? "Request successful",
  });
}

export function sendError(
  res: Response,
  message: string,
  errors: ApiError[] = [],
  statusCode = 400,
): Response {
  return res.status(statusCode).json({
    message,
    errors,
  });
}
