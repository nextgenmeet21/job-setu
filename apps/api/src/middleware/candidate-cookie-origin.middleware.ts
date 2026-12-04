
import type { RequestHandler } from "express";
import { sendError } from "../utils/api-response.js";
import { CANDIDATE_SESSION_COOKIE_NAME } from "./auth.middleware.js";

export function createCandidateCookieOriginGuard(
    allowedOrigins: string[],
): RequestHandler {
    return (req, res, next) => {
        const unsafeMethods = ["POST", "PUT", "PATCH", "DELETE"];

        const hasCandidateCookie = Boolean(
            req.cookies?.[CANDIDATE_SESSION_COOKIE_NAME],
        );

        if (!unsafeMethods.includes(req.method) || !hasCandidateCookie) {
            next();
            return;
        }

        const origin = req.get("origin");

        if (!origin || !allowedOrigins.includes(origin)) {
            sendError(res, "Request origin is not allowed.", [], 403);
            return;
        }

        next();
    };
}
