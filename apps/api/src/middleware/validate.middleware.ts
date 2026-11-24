import type { RequestHandler } from "express";
import type { ZodType } from "zod";
import { sendValidationError } from "../utils/api-response.js";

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
          sendValidationError(
            res,
            result.error.issues.map((issue) => ({
              field: issue.path.join("."),
              code: issue.code,
              message: issue.message,
            })),
            "Validation failed.",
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
