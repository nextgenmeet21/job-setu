import { describe, expect, it, vi } from "vitest";
import type { NextFunction, Request, Response } from "express";
import {
  CURRENT_TERMS_VERSION,
  hasAcceptedCurrentTerms,
} from "../config/terms.js";
import { requireTermsConsent } from "./terms-consent.middleware.js";

function createMockRes() {
  const res = {
    statusCode: 200,
    body: null as unknown,
    status: vi.fn(function (this: { statusCode: number }, code: number) {
      this.statusCode = code;
      return this;
    }),
    json: vi.fn(function (this: { body: unknown }, payload: unknown) {
      this.body = payload;
      return this;
    }),
  };
  return res;
}

describe("terms consent helpers and middleware", () => {
  it("hasAcceptedCurrentTerms returns false when consent fields are missing or outdated", () => {
    expect(hasAcceptedCurrentTerms(null)).toBe(false);
    expect(
      hasAcceptedCurrentTerms({ termsAcceptedAt: null, termsVersion: null }),
    ).toBe(false);
    expect(
      hasAcceptedCurrentTerms({
        termsAcceptedAt: new Date(),
        termsVersion: "0.9",
      }),
    ).toBe(false);
    expect(
      hasAcceptedCurrentTerms({
        termsAcceptedAt: null,
        termsVersion: CURRENT_TERMS_VERSION,
      }),
    ).toBe(false);
  });

  it("hasAcceptedCurrentTerms returns true when timestamp and current version match", () => {
    expect(
      hasAcceptedCurrentTerms({
        termsAcceptedAt: new Date(),
        termsVersion: CURRENT_TERMS_VERSION,
      }),
    ).toBe(true);
  });

  it("rejects unauthenticated requests with 401", () => {
    const req = {} as Request;
    const res = createMockRes();
    const next = vi.fn() as unknown as NextFunction;

    requireTermsConsent(req, res as unknown as Response, next);

    expect(res.statusCode).toBe(401);
    expect(next).not.toHaveBeenCalled();
  });

  it("rejects candidates who have not accepted current terms with 403 TERMS_CONSENT_REQUIRED", () => {
    const req = {
      user: {
        termsAcceptedAt: null,
        termsVersion: null,
      },
    } as unknown as Request;
    const res = createMockRes();
    const next = vi.fn() as unknown as NextFunction;

    requireTermsConsent(req, res as unknown as Response, next);

    expect(res.statusCode).toBe(403);
    expect(res.body).toMatchObject({
      errors: [
        {
          code: "TERMS_CONSENT_REQUIRED",
        },
      ],
    });
    expect(next).not.toHaveBeenCalled();
  });

  it("rejects candidates with outdated termsVersion", () => {
    const req = {
      user: {
        termsAcceptedAt: new Date(),
        termsVersion: "0.1",
      },
    } as unknown as Request;
    const res = createMockRes();
    const next = vi.fn() as unknown as NextFunction;

    requireTermsConsent(req, res as unknown as Response, next);

    expect(res.statusCode).toBe(403);
    expect(next).not.toHaveBeenCalled();
  });

  it("allows candidates who accepted the current terms version", () => {
    const req = {
      user: {
        termsAcceptedAt: new Date(),
        termsVersion: CURRENT_TERMS_VERSION,
      },
    } as unknown as Request;
    const res = createMockRes();
    const next = vi.fn() as unknown as NextFunction;

    requireTermsConsent(req, res as unknown as Response, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(res.status).not.toHaveBeenCalled();
  });

  it("public job routes do not attach requireTermsConsent middleware", async () => {
    const { createJobsRouter } = await import("../routes/jobs.routes.js");
    const router = createJobsRouter();
    const stack = (router as unknown as {
      stack: Array<{
        route?: {
          path: string;
          methods: Record<string, boolean>;
          stack: Array<{ handle: unknown }>;
        };
      }>;
    }).stack;

    for (const publicPath of ["/jobs", "/jobs/:slug", "/jobs/:slug/related", "/home"]) {
      const layer = stack.find(
        (entry) => entry.route?.path === publicPath && entry.route.methods.get,
      );
      expect(layer).toBeDefined();
      const handlers = layer?.route?.stack.map((s) => s.handle) ?? [];
      expect(handlers).not.toContain(requireTermsConsent);
    }

    for (const protectedPath of ["/me/matched-jobs", "/me/recommended-jobs", "/me/saved-jobs"]) {
      const layer = stack.find(
        (entry) => entry.route?.path === protectedPath && entry.route.methods.get,
      );
      expect(layer).toBeDefined();
      const handlers = layer?.route?.stack.map((s) => s.handle) ?? [];
      expect(handlers).toContain(requireTermsConsent);
    }
  });
});
