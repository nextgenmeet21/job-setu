import type { Response } from "express";

/**
 * Standard pagination metadata contract required across all paginated endpoints.
 */
export interface PaginationMetadata {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
  [key: string]: unknown;
}

/**
 * Standard item format for detailed error messages and validation failures.
 */
export interface ApiErrorItem {
  field?: string;
  code?: string;
  message: string;
}

/**
 * Input options for standard API success envelopes.
 */
export interface SuccessResponseOptions<T> {
  data: T;
  message?: string;
  meta?: Record<string, unknown>;
}

/**
 * Standard API success response envelope required for EVERY API in JOB SETU:
 * {
 *   "data": {},
 *   "meta": {},
 *   "message": "Request completed successfully."
 * }
 */
export interface ApiResponseEnvelope<T> {
  data: T;
  meta: Record<string, unknown>;
  message: string;
}

/**
 * Standard API error response envelope required for EVERY error in JOB SETU:
 * {
 *   "message": "Request failed.",
 *   "errors": []
 * }
 */
export interface ApiErrorResponseEnvelope {
  message: string;
  errors: ApiErrorItem[];
}

/**
 * Sanitizes data payload to guarantee that 'message' is never duplicated inside 'data'.
 */
function sanitizeDataPayload<T>(data: T): T {
  if (
    data !== null &&
    typeof data === "object" &&
    !Array.isArray(data) &&
    "message" in data
  ) {
    const record = { ...(data as Record<string, unknown>) };
    delete record.message;
    return record as T;
  }
  return data;
}

/**
 * Sends a standard API success response (HTTP 200 by default):
 * Strictly adheres to { data, meta, message } envelope.
 */
export function sendSuccess<T>(
  res: Response,
  options: SuccessResponseOptions<T>,
  statusCode = 200,
): Response {
  const sanitizedData = sanitizeDataPayload(options.data);
  const responseBody: ApiResponseEnvelope<T> = {
    data: sanitizedData,
    meta: options.meta ?? {},
    message: options.message ?? "Request completed successfully.",
  };
  return res.status(statusCode).json(responseBody);
}

/**
 * Sends a standard API resource created response (HTTP 201).
 */
export function sendCreated<T>(
  res: Response,
  options: SuccessResponseOptions<T>,
): Response {
  return sendSuccess(res, options, 201);
}

/**
 * Sends a standard API paginated success response (HTTP 200):
 * Keeps pagination metadata structured inside 'meta'.
 */
export function sendPaginatedSuccess<T>(
  res: Response,
  data: T[],
  pagination: PaginationMetadata,
  message = "Request completed successfully.",
  extraMeta?: Record<string, unknown>,
): Response {
  return sendSuccess(
    res,
    {
      data,
      meta: {
        current_page: pagination.current_page,
        last_page: pagination.last_page,
        per_page: pagination.per_page,
        total: pagination.total,
        ...(extraMeta ?? {}),
      },
      message,
    },
    200,
  );
}

/**
 * Sends a standard API error response:
 * {
 *   "message": "Request failed.",
 *   "errors": []
 * }
 */
export function sendError(
  res: Response,
  message: string,
  errors: ApiErrorItem[] = [],
  statusCode = 400,
): Response {
  const responseBody: ApiErrorResponseEnvelope = {
    message,
    errors: Array.isArray(errors) ? errors : [],
  };
  return res.status(statusCode).json(responseBody);
}

/**
 * Sends a standard validation error response (defaults to HTTP 400).
 */
export function sendValidationError(
  res: Response,
  errors: ApiErrorItem[],
  message = "Validation failed.",
  statusCode = 400,
): Response {
  return sendError(res, message, errors, statusCode);
}
