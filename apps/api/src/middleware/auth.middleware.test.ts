
import { beforeEach, describe, expect, it, vi } from "vitest";
import mongoose from "mongoose";
import type { Request, Response } from "express";

import {
    CANDIDATE_SESSION_COOKIE_NAME,
    createCandidateAuthMiddleware,
    createCandidateSessionResolver,
    verifyCandidateSession,
} from "./auth.middleware.js";

import {
    generateSessionToken,
    hashSessionToken,
} from "../utils/auth-crypto.js";

import type { UserRepository } from "../repositories/user.repository.js";
import type { SessionRepository } from "../repositories/session.repository.js";

describe("Candidate Cookie Authentication", () => {
    const now = new Date("2026-12-02T10:00:00.000Z");

    let candidateToken: string;
    let candidateUserId: mongoose.Types.ObjectId;
    let candidateSessionId: mongoose.Types.ObjectId;

    let mockSessionRepo: {
        findActiveByTokenHash: ReturnType<typeof vi.fn>;
        touchLastUsed: ReturnType<typeof vi.fn>;
    };

    let mockUserRepo: {
        findById: ReturnType<typeof vi.fn>;
    };

    let mockUser: {
        _id: mongoose.Types.ObjectId;
        name: string;
        email: string;
        status: "active" | "blocked";
        deleted_at: null;
    };

    let mockSession: {
        _id: mongoose.Types.ObjectId;
        user_id: mongoose.Types.ObjectId;
        last_used_at: Date;
    };

    beforeEach(() => {
        candidateToken = generateSessionToken(32);
        candidateUserId = new mongoose.Types.ObjectId();
        candidateSessionId = new mongoose.Types.ObjectId();

        mockUser = {
            _id: candidateUserId,
            name: "Candidate User",
            email: "candidate@example.com",
            status: "active",
            deleted_at: null,
        };

        mockSession = {
            _id: candidateSessionId,
            user_id: candidateUserId,
            last_used_at: now,
        };

        mockSessionRepo = {
            findActiveByTokenHash: vi.fn().mockResolvedValue(mockSession),
            touchLastUsed: vi.fn().mockResolvedValue(true),
        };

        mockUserRepo = {
            findById: vi.fn().mockResolvedValue(mockUser),
        };
    });

    const createDependencies = () => ({
        sessionRepo: mockSessionRepo as unknown as SessionRepository,
        userRepo: mockUserRepo as unknown as UserRepository,
        now: () => now,
    });

    const createCookieRequest = (token?: string) =>
        ({
            path: "/me",
            headers: {},
            cookies: token
                ? { [CANDIDATE_SESSION_COOKIE_NAME]: token }
                : {},
        }) as Request;

    describe("verifyCandidateSession", () => {
        it("successfully authenticates a candidate using a valid session cookie", async () => {
            const req = createCookieRequest(candidateToken);

            const result = await verifyCandidateSession(
                req,
                createDependencies(),
            );

            expect(result.success).toBe(true);
            expect(result.user?._id).toEqual(candidateUserId);
            expect(result.session?._id).toEqual(candidateSessionId);

            expect(
                mockSessionRepo.findActiveByTokenHash,
            ).toHaveBeenCalledWith(
                hashSessionToken(candidateToken),
                now,
            );
        });

        it("rejects requests when the session cookie is missing", async () => {
            const req = createCookieRequest();

            const result = await verifyCandidateSession(
                req,
                createDependencies(),
            );

            expect(result.success).toBe(false);
            expect(result.error?.statusCode).toBe(401);
            expect(result.error?.message).toContain(
                "Session token missing",
            );

            expect(
                mockSessionRepo.findActiveByTokenHash,
            ).not.toHaveBeenCalled();
        });

        it("rejects malformed session cookie tokens", async () => {
            const req = createCookieRequest("invalid-token");

            const result = await verifyCandidateSession(
                req,
                createDependencies(),
            );

            expect(result.success).toBe(false);
            expect(result.error?.statusCode).toBe(401);
            expect(result.error?.message).toContain(
                "Invalid session token format",
            );

            expect(
                mockSessionRepo.findActiveByTokenHash,
            ).not.toHaveBeenCalled();
        });

        it("rejects expired or unknown sessions", async () => {
            mockSessionRepo.findActiveByTokenHash.mockResolvedValue(null);

            const req = createCookieRequest(candidateToken);

            const result = await verifyCandidateSession(
                req,
                createDependencies(),
            );

            expect(result.success).toBe(false);
            expect(result.error?.statusCode).toBe(401);
            expect(result.error?.message).toContain(
                "Invalid or expired session token",
            );
        });

        it("rejects sessions when the candidate account does not exist", async () => {
            mockUserRepo.findById.mockResolvedValue(null);

            const req = createCookieRequest(candidateToken);

            const result = await verifyCandidateSession(
                req,
                createDependencies(),
            );

            expect(result.success).toBe(false);
            expect(result.error?.statusCode).toBe(401);
            expect(result.error?.message).toContain(
                "Candidate account not found",
            );
        });

        it("rejects blocked candidate accounts", async () => {
            mockUser.status = "blocked";

            const req = createCookieRequest(candidateToken);

            const result = await verifyCandidateSession(
                req,
                createDependencies(),
            );

            expect(result.success).toBe(false);
            expect(result.error?.statusCode).toBe(403);
            expect(result.error?.message).toContain(
                "account has been deactivated",
            );
        });

        it("prioritizes Bearer token over cookie when both are provided", async () => {
            const bearerToken = generateSessionToken(32);

            const req = {
                headers: {
                    authorization: `Bearer ${bearerToken}`,
                },
                cookies: {
                    [CANDIDATE_SESSION_COOKIE_NAME]: candidateToken,
                },
            } as unknown as Request;

            mockSessionRepo.findActiveByTokenHash.mockResolvedValue(null);

            const result = await verifyCandidateSession(
                req,
                createDependencies(),
            );

            expect(result.success).toBe(false);

            expect(
                mockSessionRepo.findActiveByTokenHash,
            ).toHaveBeenCalledWith(
                hashSessionToken(bearerToken),
                now,
            );
        });
    });

    describe("Candidate authentication middleware", () => {
        it("attaches candidate user and session when a valid cookie is provided", async () => {
            const req = createCookieRequest(candidateToken) as Request;

            const res = {
                status: vi.fn().mockReturnThis(),
                json: vi.fn(),
            } as unknown as Response;

            const next = vi.fn();

            const middleware = createCandidateAuthMiddleware(
                createDependencies(),
            );

            await middleware(req, res, next);

            expect(next).toHaveBeenCalledOnce();
            expect(req.user?._id).toEqual(candidateUserId);
            expect(req.session?._id).toEqual(candidateSessionId);
        });

        it("returns 401 when no cookie or Bearer token is provided", async () => {
            const req = createCookieRequest() as Request;

            const res = {
                status: vi.fn().mockReturnThis(),
                json: vi.fn(),
            } as unknown as Response;

            const next = vi.fn();

            const middleware = createCandidateAuthMiddleware(
                createDependencies(),
            );

            await middleware(req, res, next);

            expect(res.status).toHaveBeenCalledWith(401);
            expect(next).not.toHaveBeenCalled();
        });
    });

    describe("Candidate session resolver", () => {
        it("resolves a valid candidate cookie and attaches the session", async () => {
            const req = createCookieRequest(candidateToken) as Request;

            const res = {} as Response;
            const next = vi.fn();

            const resolver = createCandidateSessionResolver(
                createDependencies(),
            );

            await resolver(req, res, next);

            expect(next).toHaveBeenCalledOnce();
            expect(req.user?._id).toEqual(candidateUserId);
            expect(req.session?._id).toEqual(candidateSessionId);
        });

        it("continues as guest when no session cookie is present", async () => {
            const req = createCookieRequest() as Request;

            const res = {} as Response;
            const next = vi.fn();

            const resolver = createCandidateSessionResolver(
                createDependencies(),
            );

            await resolver(req, res, next);

            expect(next).toHaveBeenCalledOnce();
            expect(req.user).toBeUndefined();
            expect(req.session).toBeUndefined();

            expect(
                mockSessionRepo.findActiveByTokenHash,
            ).not.toHaveBeenCalled();
        });
    });
});
