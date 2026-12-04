
import { describe, it, expect, vi } from "vitest";
import type { Request, Response, NextFunction } from "express";
import { createCandidateCookieOriginGuard } from "./candidate-cookie-origin.middleware.js";
import { CANDIDATE_SESSION_COOKIE_NAME } from "./auth.middleware.js";

function createMocks(options?: {
    method?: string;
    cookie?: string;
    origin?: string;
}) {
    const req = {
        method: options?.method ?? "POST",
        cookies: options?.cookie
            ? { [CANDIDATE_SESSION_COOKIE_NAME]: options.cookie }
            : {},
        get: vi.fn().mockReturnValue(options?.origin),
    } as unknown as Request;

    const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn().mockReturnThis(),
    } as unknown as Response;

    const next = vi.fn() as NextFunction;

    return { req, res, next };
}

describe("Candidate Cookie Origin Guard", () => {
    const allowedOrigins = ["http://localhost:3000"];

    it("allows safe methods without checking Origin", () => {
        const middleware = createCandidateCookieOriginGuard(allowedOrigins);
        const { req, res, next } = createMocks({
            method: "GET",
            cookie: "candidate-session",
        });

        middleware(req, res, next);

        expect(next).toHaveBeenCalledOnce();
        expect(res.status).not.toHaveBeenCalled();
    });

    it("allows unsafe methods when no candidate cookie exists", () => {
        const middleware = createCandidateCookieOriginGuard(allowedOrigins);
        const { req, res, next } = createMocks({
            method: "POST",
            origin: "https://untrusted.example",
        });

        middleware(req, res, next);

        expect(next).toHaveBeenCalledOnce();
        expect(res.status).not.toHaveBeenCalled();
    });

    it("allows unsafe methods with a candidate cookie and allowed Origin", () => {
        const middleware = createCandidateCookieOriginGuard(allowedOrigins);
        const { req, res, next } = createMocks({
            method: "POST",
            cookie: "candidate-session",
            origin: "http://localhost:3000",
        });

        middleware(req, res, next);

        expect(next).toHaveBeenCalledOnce();
        expect(res.status).not.toHaveBeenCalled();
    });

    it("rejects unsafe methods with a candidate cookie and untrusted Origin", () => {
        const middleware = createCandidateCookieOriginGuard(allowedOrigins);
        const { req, res, next } = createMocks({
            method: "POST",
            cookie: "candidate-session",
            origin: "https://untrusted.example",
        });

        middleware(req, res, next);

        expect(res.status).toHaveBeenCalledWith(403);
        expect(res.json).toHaveBeenCalled();
        expect(next).not.toHaveBeenCalled();
    });

    it("rejects unsafe methods with a candidate cookie and missing Origin", () => {
        const middleware = createCandidateCookieOriginGuard(allowedOrigins);
        const { req, res, next } = createMocks({
            method: "DELETE",
            cookie: "candidate-session",
        });

        middleware(req, res, next);

        expect(res.status).toHaveBeenCalledWith(403);
        expect(res.json).toHaveBeenCalled();
        expect(next).not.toHaveBeenCalled();
    });

    it.each(["POST", "PUT", "PATCH", "DELETE"])(
        "checks Origin for %s requests when candidate cookie exists",
        (method) => {
            const middleware = createCandidateCookieOriginGuard(allowedOrigins);
            const { req, res, next } = createMocks({
                method,
                cookie: "candidate-session",
                origin: "https://untrusted.example",
            });

            middleware(req, res, next);

            expect(res.status).toHaveBeenCalledWith(403);
            expect(next).not.toHaveBeenCalled();
        },
    );
});
