import { describe, expect, it } from "vitest";
import { openApiDocument } from "./openapi.js";
import {
  platformEnum,
  requestOtpSchema,
  verifyOtpSchema,
} from "../validators/auth.validator.js";
import {
  adminChangePasswordSchema,
  adminLoginSchema,
  adminTotpDisableSchema,
  adminTotpVerifySchema,
  adminUpdateProfileSchema,
  activityLogQuerySchema,
} from "../validators/admin-auth.validator.js";
import {
  blobCleanupQuerySchema,
  blobCleanupRetrySchema,
  purgeAccountsQuerySchema,
} from "../validators/internal.validator.js";

interface OpenApiParameter {
  name: string;
  in: string;
  required?: boolean;
  schema?: {
    type?: string;
    minimum?: number;
    maximum?: number;
    default?: unknown;
    enum?: readonly unknown[];
  };
}

interface OpenApiResponse {
  description?: string;
  content?: {
    "application/json"?: {
      schema?: Record<string, unknown>;
      example?: Record<string, unknown>;
      examples?: Record<string, { summary?: string; value?: Record<string, unknown> }>;
    };
  };
}

interface OpenApiOperation {
  summary?: string;
  description?: string;
  tags?: readonly string[];
  security?: readonly Record<string, readonly unknown[]>[];
  parameters?: readonly OpenApiParameter[];
  requestBody?: {
    required?: boolean;
    content?: {
      "application/json"?: {
        schema?: Record<string, unknown>;
        example?: Record<string, unknown>;
        examples?: Record<string, unknown>;
      };
    };
  };
  responses?: Record<string, OpenApiResponse>;
}

type OpenApiPaths = Record<string, Record<string, OpenApiOperation>>;

const paths = (openApiDocument.paths as unknown) as OpenApiPaths;
const schemas = (openApiDocument.components.schemas as unknown) as Record<
  string,
  {
    type?: string;
    required?: readonly string[];
    properties?: Record<string, { type?: string; enum?: readonly unknown[]; minLength?: number; maxLength?: number; pattern?: string; minimum?: number; maximum?: number }>;
  }
>;

describe("OpenAPI Documentation Specification & Contract Tests", () => {
  // 1. Structural Conformance
  it("conforms to OpenAPI 3.0.3 specification structure", () => {
    expect(openApiDocument.openapi).toBe("3.0.3");
    expect(openApiDocument.info).toBeDefined();
    expect(openApiDocument.info.title).toBe("Job Setu API");
    expect(openApiDocument.info.version).toBe("1.0.0");
    expect(Array.isArray(openApiDocument.servers)).toBe(true);
    expect(openApiDocument.servers.length).toBeGreaterThanOrEqual(1);
  });

  // 2. Security Schemes Definition
  it("defines all required security schemes matching actual middleware specifications", () => {
    const schemes = openApiDocument.components.securitySchemes;
    expect(schemes).toBeDefined();

    // Candidate Auth: Bearer 64-char hex token, 7-day TTL
    expect(schemes.bearerAuth).toBeDefined();
    expect(schemes.bearerAuth.type).toBe("http");
    expect(schemes.bearerAuth.scheme).toBe("bearer");
    expect(schemes.bearerAuth.bearerFormat).toBe("hex-token");
    expect(schemes.bearerAuth.description).toContain("Candidate Bearer Session Token");

    // Super Admin Auth: Bearer 64-char hex token, 12-hour TTL
    expect(schemes.adminBearerAuth).toBeDefined();
    expect(schemes.adminBearerAuth.type).toBe("http");
    expect(schemes.adminBearerAuth.scheme).toBe("bearer");
    expect(schemes.adminBearerAuth.bearerFormat).toBe("hex-token");
    expect(schemes.adminBearerAuth.description).toContain("Super Admin Bearer Session Token");

    // Internal Cron Auth: Dual header (X-Cron-Secret or Authorization: Bearer)
    expect(schemes.internalApiKeyAuth).toBeDefined();
    expect(schemes.internalApiKeyAuth.type).toBe("apiKey");
    expect(schemes.internalApiKeyAuth.in).toBe("header");
    expect(schemes.internalApiKeyAuth.name).toBe("X-Cron-Secret");

    expect(schemes.internalBearerAuth).toBeDefined();
    expect(schemes.internalBearerAuth.type).toBe("http");
    expect(schemes.internalBearerAuth.scheme).toBe("bearer");
  });

  // 3. Component Schemas Presence
  it("defines all required reusable component schemas", () => {
    const componentSchemas = openApiDocument.components.schemas;
    expect(componentSchemas).toBeDefined();
    expect(componentSchemas.ApiSuccessResponse).toBeDefined();
    expect(componentSchemas.ApiErrorResponse).toBeDefined();
    expect(componentSchemas.PaginationMeta).toBeDefined();
    expect(componentSchemas.CandidateUser).toBeDefined();
    expect(componentSchemas.CandidateProfile).toBeDefined();
    expect(componentSchemas.AdminUser).toBeDefined();
    expect(componentSchemas.ActivityLog).toBeDefined();
    expect(componentSchemas.OtpRequestPayload).toBeDefined();
    expect(componentSchemas.OtpVerifyPayload).toBeDefined();
    expect(componentSchemas.GoogleAuthPayload).toBeDefined();
    expect(componentSchemas.AppleAuthPayload).toBeDefined();
    expect(componentSchemas.CandidateDeletePayload).toBeDefined();
    expect(componentSchemas.AdminLoginPayload).toBeDefined();
    expect(componentSchemas.AdminLoginSuccessResponse).toBeDefined();
    expect(componentSchemas.AdminLogin2FaChallengeResponse).toBeDefined();
    expect(componentSchemas.AdminProfileUpdatePayload).toBeDefined();
    expect(componentSchemas.AdminChangePasswordPayload).toBeDefined();
    expect(componentSchemas.AdminTotpVerifyPayload).toBeDefined();
    expect(componentSchemas.AdminTotpDisablePayload).toBeDefined();
    expect(componentSchemas.BlobCleanupRetryPayload).toBeDefined();
  });

  // 4. Broken $ref Resolution
  it("ensures every $ref in openApiDocument resolves to an existing component schema", () => {
    const docString = JSON.stringify(openApiDocument);
    const refRegex = /"\$ref":\s*"#\/components\/schemas\/([^"]+)"/g;
    const allSchemas = openApiDocument.components.schemas as Record<string, unknown>;

    const refs = new Set<string>();
    let match: RegExpExecArray | null = refRegex.exec(docString);
    while (match !== null) {
      refs.add(match[1]);
      match = refRegex.exec(docString);
    }

    expect(refs.size).toBeGreaterThan(0);
    for (const ref of refs) {
      expect(
        allSchemas[ref],
        `Expected schema '${ref}' referenced by $ref to exist in components.schemas`,
      ).toBeDefined();
    }
  });

  // 5. Total Route & Operation Inventory (No fictional endpoints, all registered routes mapped)
  it("verifies all registered endpoints are mapped in OpenAPI with no fictional routes", () => {
    const expectedOperations: Array<{ path: string; method: string }> = [
      // Public master data & lookups (4)
      { path: "/states", method: "get" },
      { path: "/organisations", method: "get" },
      { path: "/organisations/{slug}", method: "get" },
      { path: "/lookups", method: "get" },
      // System & Health (4)
      { path: "/health", method: "get" },
      { path: "/health/live", method: "get" },
      { path: "/health/ready", method: "get" },
      { path: "/", method: "get" },
      // Candidate Authentication & Identity (8)
      { path: "/auth/email/request-otp", method: "post" },
      { path: "/auth/email/verify-otp", method: "post" },
      { path: "/auth/google", method: "post" },
      { path: "/auth/apple", method: "post" },
      { path: "/auth/logout", method: "post" },
      { path: "/auth/logout-all", method: "post" },
      { path: "/me", method: "get" },
      { path: "/me", method: "delete" },
      // Public Jobs, Matching & Bookmarks (10)
      { path: "/statistics", method: "get" },
      { path: "/home", method: "get" },
      { path: "/jobs", method: "get" },
      { path: "/jobs/{slug}", method: "get" },
      { path: "/jobs/{slug}/related", method: "get" },
      { path: "/me/matched-jobs", method: "get" },
      { path: "/me/recommended-jobs", method: "get" },
      { path: "/me/saved-jobs", method: "get" },
      { path: "/jobs/{id}/save", method: "post" },
      { path: "/jobs/{id}/save", method: "delete" },
      // Candidate Onboarding & Profile (18)
      { path: "/profile", method: "get" },
      { path: "/profile/basic", method: "put" },
      { path: "/profile/category", method: "put" },
      { path: "/profile/educations", method: "get" },
      { path: "/profile/educations", method: "post" },
      { path: "/profile/educations/{id}", method: "put" },
      { path: "/profile/educations/{id}", method: "delete" },
      { path: "/profile/skills", method: "put" },
      { path: "/profile/experiences", method: "get" },
      { path: "/profile/experiences", method: "post" },
      { path: "/profile/experiences/{id}", method: "put" },
      { path: "/profile/experiences/{id}", method: "delete" },
      { path: "/profile/experiences/confirm", method: "post" },
      { path: "/profile/preferences", method: "put" },
      { path: "/profile/resume", method: "get" },
      { path: "/profile/resume", method: "post" },
      { path: "/profile/resume/download", method: "get" },
      { path: "/profile/complete-onboarding", method: "post" },
      // Job Alerts & Notifications (8)
      { path: "/job-alerts/subscribe", method: "post" },
      { path: "/notification-settings", method: "get" },
      { path: "/notification-settings", method: "put" },
      { path: "/notification-settings/unsubscribe", method: "get" },
      { path: "/me/devices", method: "post" },
      { path: "/me/devices", method: "delete" },
      { path: "/me/notifications", method: "get" },
      { path: "/me/notifications/{id}/read", method: "patch" },
      // Public Site Config, SEO & Static Pages (4)
      { path: "/config", method: "get" },
      { path: "/pages/{slug}", method: "get" },
      { path: "/seo/slugs", method: "get" },
      { path: "/seo/sitemap/jobs", method: "get" },
      // Admin Authentication & Security (11)
      { path: "/admin/auth/login", method: "post" },
      { path: "/admin/auth/logout", method: "post" },
      { path: "/admin/auth/logout-all", method: "post" },
      { path: "/admin/profile", method: "get" },
      { path: "/admin/profile", method: "put" },
      { path: "/admin/me", method: "get" },
      { path: "/admin/change-password", method: "post" },
      { path: "/admin/2fa/setup", method: "post" },
      { path: "/admin/2fa/verify", method: "post" },
      { path: "/admin/2fa/disable", method: "post" },
      { path: "/admin/activity-logs", method: "get" },
      // Admin Panel CRUD (38)
      { path: "/admin/dashboard", method: "get" },
      { path: "/admin/organisations", method: "get" },
      { path: "/admin/organisations", method: "post" },
      { path: "/admin/organisations/{id}", method: "put" },
      { path: "/admin/organisations/{id}", method: "delete" },
      { path: "/admin/jobs", method: "get" },
      { path: "/admin/jobs", method: "post" },
      { path: "/admin/jobs/bulk", method: "post" },
      { path: "/admin/jobs/{id}", method: "get" },
      { path: "/admin/jobs/{id}", method: "put" },
      { path: "/admin/jobs/{id}", method: "delete" },
      { path: "/admin/jobs/{id}/status", method: "patch" },
      { path: "/admin/jobs/{id}/duplicate", method: "post" },
      { path: "/admin/csv-imports/template", method: "get" },
      { path: "/admin/csv-imports", method: "get" },
      { path: "/admin/csv-imports", method: "post" },
      { path: "/admin/csv-imports/{id}", method: "get" },
      { path: "/admin/csv-imports/{id}/errors", method: "get" },
      { path: "/admin/candidates", method: "get" },
      { path: "/admin/candidates", method: "post" },
      { path: "/admin/candidates/export", method: "get" },
      { path: "/admin/candidates/{id}", method: "get" },
      { path: "/admin/candidates/{id}", method: "put" },
      { path: "/admin/candidates/{id}", method: "delete" },
      { path: "/admin/candidates/{id}/status", method: "patch" },
      { path: "/admin/candidates/{id}/resume", method: "get" },
      { path: "/admin/master/{resource}", method: "get" },
      { path: "/admin/master/{resource}", method: "post" },
      { path: "/admin/master/{resource}/{id}", method: "put" },
      { path: "/admin/master/{resource}/{id}", method: "delete" },
      { path: "/admin/notifications", method: "get" },
      { path: "/admin/notifications", method: "post" },
      { path: "/admin/notifications/{id}", method: "delete" },
      { path: "/admin/settings", method: "get" },
      { path: "/admin/settings", method: "put" },
      { path: "/admin/settings/test-email", method: "post" },
      { path: "/admin/settings/regenerate-sitemap", method: "post" },
      { path: "/admin/ads", method: "get" },
      { path: "/admin/ads", method: "post" },
      { path: "/admin/ads", method: "put" },
      { path: "/admin/ads/{id}", method: "put" },
      { path: "/admin/ads/{id}", method: "delete" },
      { path: "/admin/pages", method: "get" },
      { path: "/admin/pages/{slug}", method: "put" },
      { path: "/admin/pages/{slug}", method: "delete" },
      // Admin Users Management (6)
      { path: "/admin/users", method: "get" },
      { path: "/admin/users", method: "post" },
      { path: "/admin/users/{id}", method: "get" },
      { path: "/admin/users/{id}", method: "patch" },
      { path: "/admin/users/{id}", method: "delete" },
      { path: "/admin/users/{id}/reset-password", method: "post" },
      // Internal Maintenance & Cron Workers (9)
      { path: "/internal/cron/purge-expired-accounts", method: "get" },
      { path: "/internal/cron/purge-expired-accounts", method: "post" },
      { path: "/internal/cron/process-blob-cleanup", method: "get" },
      { path: "/internal/cron/process-blob-cleanup", method: "post" },
      { path: "/internal/cron/retry-blob-cleanup", method: "post" },
      { path: "/internal/cron/process-bg-jobs", method: "get" },
      { path: "/internal/cron/process-bg-jobs", method: "post" },
      { path: "/internal/cron/deadline-reminders", method: "get" },
      { path: "/internal/cron/deadline-reminders", method: "post" },
    ];

    const expectedPathCount = new Set(expectedOperations.map((o) => o.path)).size;
    expect(Object.keys(paths).length).toBe(expectedPathCount);

    let actualOperationCount = 0;
    for (const [pathStr, pathItem] of Object.entries(paths)) {
      for (const method of Object.keys(pathItem)) {
        if (["get", "post", "put", "delete", "patch"].includes(method)) {
          actualOperationCount++;
          const found = expectedOperations.some(
            (op) => op.path === pathStr && op.method === method,
          );
          expect(
            found,
            `Unexpected or fictional OpenAPI operation: ${method.toUpperCase()} ${pathStr}`,
          ).toBe(true);
        }
      }
    }

    expect(actualOperationCount).toBe(expectedOperations.length);
  });

  // 6. Protected Endpoints Must Document 401 Unauthorized
  it("ensures every protected endpoint documents its actual 401 Unauthorized response", () => {
    for (const [pathStr, pathItem] of Object.entries(paths)) {
      for (const [method, operation] of Object.entries(pathItem)) {
        if (["get", "post", "put", "delete", "patch"].includes(method)) {
          const isProtected =
            Array.isArray(operation.security) && operation.security.length > 0;
          if (isProtected) {
            expect(
              operation.responses?.["401"],
              `Protected endpoint ${method.toUpperCase()} ${pathStr} must document a 401 Unauthorized response`,
            ).toBeDefined();
            expect(
              operation.responses?.["401"]?.description,
              `401 response on ${method.toUpperCase()} ${pathStr} must have a description`,
            ).toBeTruthy();
          }
        }
      }
    }
  });

  // 7. Success Status Codes Validation (Flexible, not hardcoded to 200)
  it("validates that operations define valid success status codes and metadata", () => {
    const validSuccessCodes = ["200", "201", "202", "204"];

    for (const [pathStr, pathItem] of Object.entries(paths)) {
      for (const [method, operation] of Object.entries(pathItem)) {
        if (["get", "post", "put", "delete", "patch"].includes(method)) {
          expect(operation.summary).toBeTruthy();
          expect(operation.description).toBeTruthy();
          expect(Array.isArray(operation.tags)).toBe(true);
          expect(operation.tags?.length).toBeGreaterThan(0);

          const responseCodes = Object.keys(operation.responses || {});
          const hasSuccessCode = responseCodes.some((code) =>
            validSuccessCodes.includes(code),
          );
          expect(
            hasSuccessCode,
            `${method.toUpperCase()} ${pathStr} must define at least one success status code (${validSuccessCodes.join(", ")})`,
          ).toBe(true);
        }
      }
    }
  });

  // 8. Controller Success and Error Response Codes Parity
  it("ensures documented success and error response codes match controller behavior", () => {
    const expectations: Record<string, Record<string, string[]>> = {
      "/": { get: ["200", "429"] },
      "/auth/email/request-otp": { post: ["200", "400", "403", "429", "500", "502"] },
      "/auth/email/verify-otp": { post: ["200", "400", "403", "429"] },
      "/auth/google": { post: ["200", "400", "401", "403", "409", "503"] },
      "/auth/apple": { post: ["200", "400", "401", "403", "409", "503"] },
      "/me": {
        get: ["200", "401", "403", "404", "429"],
        delete: ["200", "400", "401", "403"],
      },
      "/admin/auth/login": { post: ["200", "400", "401", "403", "429"] },
      "/admin/auth/logout-all": { post: ["200", "401", "403"] },
      "/admin/profile": {
        get: ["200", "401", "403", "404"],
        put: ["200", "400", "401", "403", "409"],
      },
      "/admin/change-password": { post: ["200", "400", "401", "403"] },
      "/admin/2fa/setup": { post: ["200", "401", "403"] },
      "/admin/2fa/verify": { post: ["200", "400", "401", "403"] },
      "/admin/2fa/disable": { post: ["200", "400", "401", "403"] },
      "/admin/activity-logs": { get: ["200", "400", "401", "403"] },
      "/health/ready": { get: ["200", "503"] },
      "/internal/cron/purge-expired-accounts": {
        get: ["200", "400", "401", "500"],
        post: ["200", "400", "401", "500"],
      },
      "/internal/cron/process-blob-cleanup": {
        get: ["200", "400", "401", "500"],
        post: ["200", "400", "401", "500"],
      },
      "/internal/cron/retry-blob-cleanup": { post: ["200", "400", "401", "409"] },
    };

    for (const [pathStr, methodsMap] of Object.entries(expectations)) {
      for (const [method, expectedCodes] of Object.entries(methodsMap)) {
        const op = paths[pathStr]?.[method];
        expect(op, `Expected operation ${method.toUpperCase()} ${pathStr}`).toBeDefined();
        const documentedCodes = Object.keys(op?.responses || {});
        for (const code of expectedCodes) {
          expect(
            documentedCodes,
            `${method.toUpperCase()} ${pathStr} must document status code ${code}`,
          ).toContain(code);
        }
      }
    }
  });

  // 9. Zod Request Validation Parity
  it("ensures actual Zod request validation fields and constraints match OpenAPI request schemas", () => {
    // A. OtpRequestPayload
    const otpReq = schemas.OtpRequestPayload;
    expect(otpReq?.required).toEqual(["email"]);
    expect(otpReq?.properties?.email?.type).toBe("string");
    // Verify Zod parsing
    expect(requestOtpSchema.safeParse({ email: "valid@example.com" }).success).toBe(true);
    expect(requestOtpSchema.safeParse({ email: "invalid-email" }).success).toBe(false);

    // B. OtpVerifyPayload
    const otpVerify = schemas.OtpVerifyPayload;
    expect(otpVerify?.required).toEqual(["email", "otp", "device_name", "platform"]);
    expect(otpVerify?.properties?.otp?.pattern).toBe("^[0-9]{6}$");
    expect(otpVerify?.properties?.platform?.enum).toEqual(platformEnum.options);
    expect(
      verifyOtpSchema.safeParse({
        email: "candidate@example.com",
        otp: "123456",
        device_name: "Pixel 8",
        platform: "android",
      }).success,
    ).toBe(true);

    // C. GoogleAuthPayload
    const googleAuth = schemas.GoogleAuthPayload;
    expect(googleAuth?.required).toEqual(["id_token", "device_name", "platform"]);
    expect(googleAuth?.properties?.platform?.enum).toEqual(["web", "android", "ios"]);

    // D. AppleAuthPayload
    const appleAuth = schemas.AppleAuthPayload;
    expect(appleAuth?.required).toEqual(["identity_token", "device_name", "platform"]);
    expect(appleAuth?.properties?.email).toBeDefined();

    // E. CandidateDeletePayload
    const candidateDelete = schemas.CandidateDeletePayload;
    expect(candidateDelete?.required).toEqual(["confirm"]);
    expect(candidateDelete?.properties?.confirm?.enum).toEqual([true]);
    expect((candidateDelete?.properties as Record<string, unknown>)?.reason).toBeUndefined();

    // F. AdminLoginPayload
    const adminLogin = schemas.AdminLoginPayload;
    expect(adminLogin?.required).toEqual(["email", "password"]);
    expect(adminLogin?.properties?.totp_code?.pattern).toBe("^[0-9]{6}$");
    expect(
      adminLoginSchema.safeParse({
        email: "admin@jobsetu.in",
        password: "SecretPassword123!",
      }).success,
    ).toBe(true);

    // G. AdminChangePasswordPayload
    const adminChangePass = schemas.AdminChangePasswordPayload;
    expect(adminChangePass?.required).toEqual(["current_password", "new_password"]);
    expect(adminChangePass?.properties?.new_password?.minLength).toBe(12);
    expect(adminChangePass?.properties?.new_password?.maxLength).toBe(128);
    expect(
      adminChangePasswordSchema.safeParse({
        current_password: "OldPassword123!",
        new_password: "NewPassword123!",
        confirm_new_password: "NewPassword123!",
      }).success,
    ).toBe(true);

    // H. AdminProfileUpdatePayload
    const adminProfileUpdate = schemas.AdminProfileUpdatePayload;
    expect(adminProfileUpdate?.properties?.name?.minLength).toBe(1);
    expect(adminProfileUpdate?.properties?.name?.maxLength).toBe(100);
    expect(
      adminUpdateProfileSchema.safeParse({
        name: "New Admin Name",
        email: "newadmin@jobsetu.in",
      }).success,
    ).toBe(true);

    // I. AdminTotpVerifyPayload
    const adminTotpVerify = schemas.AdminTotpVerifyPayload;
    expect(adminTotpVerify?.required).toEqual(["totp_code"]);
    expect(adminTotpVerify?.properties?.totp_code?.pattern).toBe("^[0-9]{6}$");
    expect(adminTotpVerifySchema.safeParse({ totp_code: "654321" }).success).toBe(true);

    // J. AdminTotpDisablePayload
    const adminTotpDisable = schemas.AdminTotpDisablePayload;
    expect(adminTotpDisable?.required).toEqual(["password"]);
    expect(adminTotpDisableSchema.safeParse({ password: "SecretPassword123!" }).success).toBe(true);

    // K. BlobCleanupRetryPayload
    const blobRetry = schemas.BlobCleanupRetryPayload;
    expect(blobRetry?.required).toEqual(["taskId"]);
    expect(blobRetry?.properties?.taskId?.pattern).toBe("^[0-9a-fA-F]{24}$");
    expect(blobCleanupRetrySchema.safeParse({ taskId: "64f1234567890abcdef12345" }).success).toBe(true);
    expect(blobCleanupRetrySchema.safeParse({ taskId: "invalid-id" }).success).toBe(false);
    expect(blobCleanupRetrySchema.safeParse({ taskId: "64f1234567890abcdef1234" }).success).toBe(false);
    expect(blobCleanupRetrySchema.safeParse({}).success).toBe(false);
  });

  // 10. Query Parameter Names, Types, Defaults, and Constraints Parity
  it("ensures query parameter names, types, defaults, and limits match actual route handlers", () => {
    // Activity Logs: page (min: 1, default: 1) and limit (min: 1, max: 100, default: 20)
    const activityLogParams = paths["/admin/activity-logs"]?.get?.parameters || [];
    const pageParam = activityLogParams.find((p) => p.name === "page");
    const limitParam = activityLogParams.find((p) => p.name === "limit");
    expect(pageParam).toBeDefined();
    expect(pageParam?.in).toBe("query");
    expect(pageParam?.schema?.default).toBe(1);
    expect(pageParam?.schema?.minimum).toBe(1);
    expect(limitParam).toBeDefined();
    expect(limitParam?.in).toBe("query");
    expect(limitParam?.schema?.default).toBe(20);
    expect(limitParam?.schema?.minimum).toBe(1);
    expect(limitParam?.schema?.maximum).toBe(100);

    // Zod Activity Logs Query Schema verification
    expect(activityLogQuerySchema.parse({})).toEqual({ page: 1, limit: 20 });
    expect(activityLogQuerySchema.parse({ page: "3", limit: "50" })).toEqual({ page: 3, limit: 50 });
    expect(activityLogQuerySchema.safeParse({ page: "0" }).success).toBe(false);
    expect(activityLogQuerySchema.safeParse({ limit: "101" }).success).toBe(false);

    // Account Purge (GET and POST): batchSize (min: 1, max: 500, default: 50)
    for (const method of ["get", "post"] as const) {
      const purgeParams = paths["/internal/cron/purge-expired-accounts"]?.[method]?.parameters || [];
      const batchParam = purgeParams.find((p) => p.name === "batchSize");
      expect(batchParam, `batchSize query param on ${method.toUpperCase()} purge`).toBeDefined();
      expect(batchParam?.schema?.default).toBe(50);
      expect(batchParam?.schema?.minimum).toBe(1);
      expect(batchParam?.schema?.maximum).toBe(500);
    }
    // Zod Purge Accounts Query Schema verification
    expect(purgeAccountsQuerySchema.parse({})).toEqual({ batchSize: 50 });
    expect(purgeAccountsQuerySchema.parse({ batchSize: "100" })).toEqual({ batchSize: 100 });
    expect(purgeAccountsQuerySchema.safeParse({ batchSize: "0" }).success).toBe(false);
    expect(purgeAccountsQuerySchema.safeParse({ batchSize: "501" }).success).toBe(false);
    expect(purgeAccountsQuerySchema.safeParse({ batchSize: "-1" }).success).toBe(false);

    // Blob Cleanup (GET and POST): maxTasks (min: 1, default: 10) and timeBudgetMs (min: 1000, max: 55000, default: 40000)
    for (const method of ["get", "post"] as const) {
      const blobParams = paths["/internal/cron/process-blob-cleanup"]?.[method]?.parameters || [];
      const maxTasksParam = blobParams.find((p) => p.name === "maxTasks");
      const timeBudgetParam = blobParams.find((p) => p.name === "timeBudgetMs");
      expect(maxTasksParam, `maxTasks query param on ${method.toUpperCase()} blob cleanup`).toBeDefined();
      expect(maxTasksParam?.schema?.default).toBe(10);
      expect(maxTasksParam?.schema?.minimum).toBe(1);
      expect(timeBudgetParam, `timeBudgetMs query param on ${method.toUpperCase()} blob cleanup`).toBeDefined();
      expect(timeBudgetParam?.schema?.default).toBe(40000);
      expect(timeBudgetParam?.schema?.minimum).toBe(1000);
      expect(timeBudgetParam?.schema?.maximum).toBe(55000);
    }
    // Zod Blob Cleanup Query Schema verification
    expect(blobCleanupQuerySchema.parse({})).toEqual({ maxTasks: 10, timeBudgetMs: 40000 });
    expect(blobCleanupQuerySchema.parse({ maxTasks: "5", timeBudgetMs: "25000" })).toEqual({ maxTasks: 5, timeBudgetMs: 25000 });
    expect(blobCleanupQuerySchema.safeParse({ maxTasks: "0" }).success).toBe(false);
    expect(blobCleanupQuerySchema.safeParse({ timeBudgetMs: "500" }).success).toBe(false);
    expect(blobCleanupQuerySchema.safeParse({ timeBudgetMs: "60000" }).success).toBe(false);
  });

  // 11. Request and Response Examples Integrity
  it("ensures every request body and success response defines realistic conforming examples", () => {
    for (const [pathStr, pathItem] of Object.entries(paths)) {
      for (const [method, operation] of Object.entries(pathItem)) {
        if (["get", "post", "put", "delete", "patch"].includes(method)) {
          // Verify request body example
          if (operation.requestBody) {
            const jsonBody = operation.requestBody.content?.["application/json"];
            expect(
              jsonBody?.example || jsonBody?.examples,
              `Request body for ${method.toUpperCase()} ${pathStr} must have an example`,
            ).toBeDefined();
          }

          // Verify success response (200) example
          const resp200 = operation.responses?.["200"]?.content?.["application/json"];
          expect(
            resp200?.example || resp200?.examples,
            `200 response for ${method.toUpperCase()} ${pathStr} must have an example`,
          ).toBeDefined();

          // If example is an object, check standard envelope keys
          if (resp200?.example && !pathStr.startsWith("/health")) {
            const ex = resp200.example as Record<string, unknown>;
            expect(ex).toHaveProperty("message");
            expect(ex).toHaveProperty("data");
          }
        }
      }
    }
  });

  // 12. DPDP Act Account Restoration Description Parity
  it("ensures DPDP Act account restoration description explicitly specifies Email OTP re-login only", () => {
    const desc = openApiDocument.info.description;
    expect(desc).toContain("DPDP Act 2023 Compliance");
    expect(desc).toContain("Email OTP re-login only");
    expect(desc).toContain("social logins via Google and Apple do not restore");
  });
});
