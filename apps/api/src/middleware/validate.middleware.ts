import type { RequestHandler } from "express";
import type { ZodType } from "zod";
import { sendError } from "../utils/api-response.js";

type ValidationSchemas = {
  body?: ZodType;
  query?: ZodType;
  params?: ZodType;
};

export function validate(schemas: ValidationSchemas): RequestHandler {
  return async (req, res, next) => {
    try {
      const validated: Record<string, unknown> = {};

      for (const [source, schema] of Object.entries(schemas)) {
        if (!schema) continue;

        const result = await schema.safeParseAsync(
          req[source as keyof typeof req],
        );

        if (!result.success) {
          sendError(
            res,
            "Validation failed",
            result.error.issues.map((issue) => ({
              field: issue.path.join("."),
              message: issue.message,
            })),
            400,
          );
          return;
        }

        validated[source] = result.data;

        if (source === "body") {
          req.body = result.data;
        }
      }

      res.locals.validated = validated;
      next();
    } catch (error) {
      next(error);
    }
  };
}
