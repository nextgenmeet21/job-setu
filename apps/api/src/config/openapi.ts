import { extraOpenApiPaths } from "./openapi-modules.js";

export const openApiDocument = {
  openapi: "3.0.3",
  info: {
    title: "Job Setu API",
    version: "1.0.0",
    description: `### Government IT Jobs Platform — Production REST API Specification

The Job Setu API provides a secure, versioned, and resilient backend for candidate identity, server-managed sessions, administrative workflows, and background maintenance.

#### Key Architecture Principles:
- **Consistent Response Envelopes**:
  - Success responses return \`{ "data": T, "meta": Record<string, unknown>, "message": string }\`.
  - Error responses return \`{ "message": string, "errors": Array<{ field?: string, code?: string, message: string }> }\`.
- **Authentication & Cryptographic Isolation**:
  - **Candidate Authentication**: Passwordless OTP via Email, Google OAuth, and Sign in with Apple. Issues 256-bit bearer session tokens stored as SHA-256 hashes in MongoDB (\`sessions\` collection).
  - **Super Admin Authentication**: Email + bcrypt password + optional RFC 6238 TOTP 2FA. Issues separate 12-hour bearer session tokens stored in the \`admin_sessions\` collection.
  - **Internal Cron Authentication**: Protected by high-entropy \`CRON_SECRET\` via \`X-Cron-Secret\` header or \`Authorization: Bearer <secret>\`.
- **DPDP Act 2023 Compliance**: Candidate account deletion triggers an immediate session revocation and enters a 30-day soft-deletion grace window allowing full restoration upon Email OTP re-login only (social logins via Google and Apple do not restore soft-deleted accounts).`,
  },
  servers: [
    {
      url: "/api/v1",
      description: "API Version 1 Base Path (Candidate, Admin & Internal Routes)",
    },
    {
      url: "/",
      description: "Server Root Path (System Health & Liveness Probes)",
    },
  ],
  tags: [
    {
      name: "System",
      description: "Infrastructure health probes, liveness/readiness checks, and root metadata",
    },
    {
      name: "Candidate Authentication",
      description: "Passwordless Email OTP, Google OAuth, Apple Sign-in, and session revocation",
    },
    {
      name: "Candidate Identity",
      description: "Candidate profile inspection and DPDP Act 2023 soft-deletion management",
    },
    {
      name: "Admin Authentication",
      description: "Super Admin email/password login, login throttling, and session lifecycle",
    },
    {
      name: "Admin Security",
      description: "Admin profile, change password, optional TOTP 2FA (RFC 6238), and activity logs",
    },
    {
      name: "Internal Maintenance",
      description: "Scheduled cron routines for account purges, background queue, deadline reminders, and Blob storage cleanup",
    },
    {
      name: "Lookups & Master Data",
      description: "Master lookup endpoints for states, degrees, specialisations, roles, skills, certifications, and categories",
    },
    {
      name: "Jobs & Matching",
      description: "Public Government IT job search, details, related jobs, candidate eligibility matching, and bookmarks",
    },
    {
      name: "Candidate Profile & Onboarding",
      description: "7-step candidate onboarding, education, experience, skills, preferences, and signed resume storage",
    },
    {
      name: "Job Alerts & Notifications",
      description: "Guest job alert subscriptions, candidate push/email preferences, FCM device registration, and notifications inbox",
    },
    {
      name: "Site Settings & Pages",
      description: "Public site branding, social links, customizable page copy, and static CMS pages",
    },
    {
      name: "Admin Panel",
      description: "Admin Console CRUD endpoints for dashboard, jobs, organisations, master data, CSV imports, candidates, notifications, and site settings",
    },
    {
      name: "Admin Users",
      description: "Super Admin management of administrative accounts, roles, and password resets",
    },
  ],
  paths: {
    "/states": {
      get: {
        tags: ["System"],
        summary: "List states",
        description: "Active states and union territories.",
        responses: { "200": {
            description: "Success",
            content: {
              "application/json": {
                schema: { type: "object" },
                example: { success: true, message: "Fetched successfully.", data: [{ id: "665f1c2a9b1e8a0012345678", name: "Gujarat", slug: "gujarat", code: "GJ" }] },
              },
            },
          } },
      },
    },
    "/organisations": {
      get: {
        tags: ["System"],
        summary: "List organisations",
        description: "Active organisations.",
        responses: { "200": {
            description: "Success",
            content: {
              "application/json": {
                schema: { type: "object" },
                example: { success: true, message: "Fetched successfully.", data: [{ id: "665f1c2a9b1e8a0012345679", name: "ISRO", slug: "isro" }] },
              },
            },
          } },
      },
    },
    "/organisations/{slug}": {
      get: {
        tags: ["System"],
        summary: "Organisation profile",
        description: "One organisation with its active and past jobs.",
        parameters: [{ name: "slug", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": {
            description: "Success",
            content: {
              "application/json": {
                schema: { type: "object" },
                example: { success: true, message: "Fetched successfully.", data: { id: "665f1c2a9b1e8a0012345679", name: "ISRO", slug: "isro", jobs: [] } },
              },
            },
          } },
      },
    },
    // ==========================================
    // SYSTEM & HEALTH ENDPOINTS
    // ==========================================
    "/health": {
      get: {
        tags: ["System"],
        summary: "Service Liveness Probe",
        description: "Returns 200 OK when the Node.js API process is live and responsive to HTTP traffic. Excluded from rate limits and structured access logs.",
        servers: [{ url: "/" }],
        responses: {
          "200": {
            description: "Process is live and operational",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["status", "message", "timestamp"],
                  properties: {
                    status: { type: "string", example: "ok" },
                    message: { type: "string", example: "Job Setu API process is alive" },
                    timestamp: { type: "string", format: "date-time", example: "2026-11-26T09:30:00.000Z" },
                  },
                },
                example: {
                  status: "ok",
                  message: "Job Setu API process is alive",
                  timestamp: "2026-11-26T09:30:00.000Z",
                },
              },
            },
          },
        },
      },
    },
    "/health/live": {
      get: {
        tags: ["System"],
        summary: "Kubernetes / Container Liveness Probe Alias",
        description: "Alias for /health for Kubernetes container orchestrators and edge proxies.",
        servers: [{ url: "/" }],
        responses: {
          "200": {
            description: "Process is live",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["status", "message", "timestamp"],
                  properties: {
                    status: { type: "string", example: "ok" },
                    message: { type: "string", example: "Job Setu API process is alive" },
                    timestamp: { type: "string", format: "date-time", example: "2026-11-26T09:30:00.000Z" },
                  },
                },
                example: {
                  status: "ok",
                  message: "Job Setu API process is alive",
                  timestamp: "2026-11-26T09:30:00.000Z",
                },
              },
            },
          },
        },
      },
    },
    "/health/ready": {
      get: {
        tags: ["System"],
        summary: "Service Readiness Probe",
        description: "Verifies whether MongoDB Atlas database connection is active and ready to accept queries. Returns 200 when ready or 503 when degraded or connecting.",
        servers: [{ url: "/" }],
        responses: {
          "200": {
            description: "Database connection is connected and ready",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["status", "message", "timestamp", "database"],
                  properties: {
                    status: { type: "string", example: "ok" },
                    message: { type: "string", example: "Job Setu API is ready to accept traffic" },
                    timestamp: { type: "string", format: "date-time", example: "2026-11-26T09:30:00.000Z" },
                    database: { type: "string", enum: ["connected"], example: "connected" },
                  },
                },
                example: {
                  status: "ok",
                  message: "Job Setu API is ready to accept traffic",
                  timestamp: "2026-11-26T09:30:00.000Z",
                  database: "connected",
                },
              },
            },
          },
          "503": {
            description: "Database connection is disconnected or reconnecting",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["status", "message", "timestamp", "database"],
                  properties: {
                    status: { type: "string", example: "degraded" },
                    message: { type: "string", example: "Database connection not ready" },
                    timestamp: { type: "string", format: "date-time", example: "2026-11-26T09:30:00.000Z" },
                    database: { type: "string", enum: ["disconnected", "connecting"], example: "disconnected" },
                  },
                },
                example: {
                  status: "degraded",
                  message: "Database connection not ready",
                  timestamp: "2026-11-26T09:30:00.000Z",
                  database: "disconnected",
                },
              },
            },
          },
        },
      },
    },
    "/": {
      get: {
        tags: ["System"],
        summary: "API Version & Service Status",
        description: `Returns metadata about the active API version and operational health under /api/v1.
- **Headers:** \`Accept: application/json\` (Optional)
- **Rate Limit:** 300 requests per minute per IP.`,
        responses: {
          "200": {
            description: "API version active",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiSuccessResponse" },
                example: {
                  data: {
                    name: "Job Setu API",
                    version: "v1",
                  },
                  meta: {},
                  message: "Job Setu API v1 is running",
                },
              },
            },
          },
          "429": {
            description: "Too Many Requests: General rate limit of 60 req/min per IP exceeded",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiErrorResponse" },
                example: {
                  message: "Too many requests. Please slow down and try again in a minute.",
                  errors: [],
                },
              },
            },
          },
        },
      },
    },

    // ==========================================
    // CANDIDATE AUTHENTICATION ENDPOINTS
    // ==========================================
    "/auth/email/request-otp": {
      post: {
        tags: ["Candidate Authentication"],
        summary: "Request Candidate Email OTP",
        description: `Dispatches a 6-digit numeric OTP to the candidate's email for passwordless sign-in or account creation per PRD Section 2.
- **Rate Limits**: 3 requests per minute per IP + email, 10 requests per hour per IP + email.
- **Authoritative Quota**: Enforces a strict quota of 5 successful dispatches per email per hour.
- **Security**: Employs constant-time HMAC-SHA256 comparison and anti-enumeration timing.`,
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/OtpRequestPayload" },
              example: { email: "candidate@example.com" },
            },
          },
        },
        responses: {
          "200": {
            description: "OTP dispatched successfully or anti-enumeration response",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiSuccessResponse" },
                example: {
                  data: { success: true },
                  meta: {},
                  message: "OTP sent successfully. Please check your email inbox.",
                },
              },
            },
          },
          "400": {
            description: "Invalid email format or validation error",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiErrorResponse" },
                example: {
                  message: "Validation failed.",
                  errors: [{ field: "email", message: "Invalid email address format." }],
                },
              },
            },
          },
          "403": {
            description: "Candidate account is blocked",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiErrorResponse" },
                example: {
                  message: "Candidate account is blocked.",
                  errors: [],
                },
              },
            },
          },
          "429": {
            description: "Rate limit exceeded or 60-second dispatch cooldown active",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiErrorResponse" },
                example: {
                  message: "Too many OTP requests. Please wait 60 seconds before requesting another code.",
                  errors: [],
                },
              },
            },
          },
          "500": {
            description: "Internal server error during OTP dispatch",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiErrorResponse" },
                example: {
                  message: "Failed to dispatch email OTP. Please try again shortly.",
                  errors: [],
                },
              },
            },
          },
          "502": {
            description: "Email delivery transport service temporarily unavailable",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiErrorResponse" },
                example: {
                  message: "Email delivery service is temporarily unavailable. Please try again shortly.",
                  errors: [],
                },
              },
            },
          },
        },
      },
    },
    "/auth/email/verify-otp": {
      post: {
        tags: ["Candidate Authentication"],
        summary: "Verify Candidate Email OTP & Issue Session",
        description: `Verifies the candidate's 6-digit OTP code in constant time against stored HMAC-SHA256 hash.
- **New Candidate**: Automatically provisions a new \`User\` record (\`onboarding_step: 1\`, \`status: "active"\`).
- **Account Restoration**: If candidate account was soft-deleted within 30 days, restores account (\`account_restored: true\`) and clears scheduled purge.
- **Session Bearer Token**: Issues a 256-bit cryptographic hex token (7-day validity) stored hashed in \`sessions\`.`,
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/OtpVerifyPayload" },
              example: {
                email: "candidate@example.com",
                otp: "123456",
                device_name: "Pixel 8 Pro",
                platform: "android",
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Authentication successful, session token issued",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiSuccessResponse" },
                example: {
                  data: {
                    token: "4f9b8c2e1a7d6e5f0a3b2c1d8e7f6a5b4c3d2e1f0a9b8c7d6e5f4a3b2c1d0e9f",
                    user: {
                      id: "64f1234567890abcdef12345",
                      email: "candidate@example.com",
                      name: null,
                      avatar: null,
                      onboarding_step: 1,
                      status: "active",
                      email_verified_at: "2026-11-26T09:30:00.000Z",
                      last_login_at: "2026-11-26T09:30:00.000Z",
                    },
                    is_new_user: false,
                    account_restored: false,
                  },
                  meta: {},
                  message: "Authentication successful.",
                },
              },
            },
          },
          "400": {
            description: "Invalid or expired OTP code (reports remaining attempts)",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiErrorResponse" },
                example: {
                  message: "Invalid OTP. You have 2 attempts remaining.",
                  errors: [{ field: "otp", message: "Code does not match." }],
                },
              },
            },
          },
          "403": {
            description: "Candidate account has been blocked or deactivated",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiErrorResponse" },
                example: {
                  message: "Your account has been deactivated. Please contact support.",
                  errors: [],
                },
              },
            },
          },
          "429": {
            description: "Verification rate limit exceeded (10 attempts per minute)",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiErrorResponse" },
                example: {
                  message: "Too many verification attempts. Please try again shortly.",
                  errors: [],
                },
              },
            },
          },
        },
      },
    },
    "/auth/google": {
      post: {
        tags: ["Candidate Authentication"],
        summary: "Candidate Google OAuth Sign-In & Linking",
        description: `Authenticates a candidate using a Google Identity Services ID token.
- Cryptographically validates RS256 token signature, issuer (\`accounts.google.com\`), and client ID audience.
- Automatically links Google social identity to candidate record.
- Restores soft-deleted accounts within 30-day window.`,
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/GoogleAuthPayload" },
              example: {
                id_token: "eyJhbGciOiJSUzI1NiIsImtpZCI6...",
                device_name: "Chrome on macOS",
                platform: "web",
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Google authentication successful, session token issued",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiSuccessResponse" },
                example: {
                  data: {
                    token: "4f9b8c2e1a7d6e5f0a3b2c1d8e7f6a5b4c3d2e1f0a9b8c7d6e5f4a3b2c1d0e9f",
                    user: {
                      id: "64f1234567890abcdef12345",
                      email: "candidate@gmail.com",
                      name: "Rahul Sharma",
                      avatar: "https://lh3.googleusercontent.com/a/...",
                      onboarding_step: 1,
                      status: "active",
                    },
                    is_new_user: false,
                    account_restored: false,
                  },
                  meta: {},
                  message: "Google authentication successful.",
                },
              },
            },
          },
          "400": {
            description: "Malformed payload or invalid parameters",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ApiErrorResponse" } },
            },
          },
          "401": {
            description: "Invalid, expired, or untrusted Google ID token",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiErrorResponse" },
                example: {
                  message: "Invalid or expired Google authentication token.",
                  errors: [],
                },
              },
            },
          },
          "403": {
            description: "Unverified Google email or deactivated account",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ApiErrorResponse" } },
            },
          },
          "409": {
            description: "Google account is already linked to another candidate",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ApiErrorResponse" } },
            },
          },
          "503": {
            description: "Google OAuth client IDs are not configured on server",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ApiErrorResponse" } },
            },
          },
        },
      },
    },
    "/auth/apple": {
      post: {
        tags: ["Candidate Authentication"],
        summary: "Candidate Sign in with Apple & Linking",
        description: `Authenticates a candidate using an Apple Identity Token (JWT).
- Validates RS256 signature against Apple's live public keys (\`appleid.apple.com\`).
- Handles optional first-time profile information (\`email\`, \`first_name\`, \`last_name\`, \`full_name\`).
- Soft-deleted accounts cannot be restored via Apple login (Email OTP is required for account restoration).`,
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/AppleAuthPayload" },
              example: {
                identity_token: "eyJraWQiOiJZdXlE...eyJpc3MiOiJodHRwczovL2FwcGxlaWQuYXBwbGUuY29t...",
                device_name: "iPhone 15 Pro",
                platform: "ios",
                email: "candidate@privaterelay.appleid.com",
                first_name: "Priya",
                last_name: "Sharma",
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Apple authentication successful, session token issued",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiSuccessResponse" },
                example: {
                  data: {
                    token: "4f9b8c2e1a7d6e5f0a3b2c1d8e7f6a5b4c3d2e1f0a9b8c7d6e5f4a3b2c1d0e9f",
                    user: {
                      id: "64f1234567890abcdef12345",
                      email: "candidate@privaterelay.appleid.com",
                      name: "Priya Sharma",
                      onboarding_step: 1,
                      status: "active",
                    },
                    is_new_user: false,
                    account_restored: false,
                  },
                  meta: {},
                  message: "Apple authentication successful.",
                },
              },
            },
          },
          "400": {
            description: "Malformed payload or initial registration missing email",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ApiErrorResponse" } },
            },
          },
          "401": {
            description: "Invalid or expired Apple identity token",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ApiErrorResponse" } },
            },
          },
          "403": {
            description: "Account is blocked, soft-deleted pending purge, or Apple email is unverified",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiErrorResponse" },
                example: {
                  message: "Account is soft-deleted. Log in using Email OTP to restore your account.",
                  errors: [],
                },
              },
            },
          },
          "409": {
            description: "Apple account is already linked to another candidate",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ApiErrorResponse" } },
            },
          },
          "503": {
            description: "Apple OAuth service is not configured on server",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiErrorResponse" },
                example: {
                  message: "Apple authentication is temporarily unavailable.",
                  errors: [],
                },
              },
            },
          },
        },
      },
    },
    "/auth/logout": {
      post: {
        tags: ["Candidate Authentication"],
        summary: "Candidate Logout (Current Session)",
        description: "Revokes the active bearer session token for the current device.",
        security: [{ bearerAuth: [] }],
        responses: {
          "200": {
            description: "Session revoked successfully",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiSuccessResponse" },
                example: {
                  data: { success: true },
                  meta: {},
                  message: "Logged out successfully",
                },
              },
            },
          },
          "401": {
            description: "Missing, malformed, or expired candidate session token",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ApiErrorResponse" } },
            },
          },
        },
      },
    },
    "/auth/logout-all": {
      post: {
        tags: ["Candidate Authentication"],
        summary: "Candidate Logout (All Devices)",
        description: "Revokes all active bearer session tokens for the authenticated candidate across all devices.",
        security: [{ bearerAuth: [] }],
        responses: {
          "200": {
            description: "All candidate sessions revoked successfully",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiSuccessResponse" },
                example: {
                  data: { success: true, revoked_count: 2 },
                  meta: {},
                  message: "All sessions have been revoked successfully",
                },
              },
            },
          },
          "401": {
            description: "Missing or invalid candidate session token",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ApiErrorResponse" } },
            },
          },
        },
      },
    },

    // ==========================================
    // CANDIDATE IDENTITY & ACCOUNT DELETION
    // ==========================================
    "/me": {
      get: {
        tags: ["Candidate Identity"],
        summary: "Get Authenticated Candidate Profile",
        description: `Retrieves user account and candidate profile details for the authenticated candidate per PRD Section 2.
- **Headers:** \`Authorization: Bearer <candidate_token>\` (Required), \`Accept: application/json\` (Recommended)
- **Rate Limit:** 300 requests per minute.`,
        security: [{ bearerAuth: [] }],
        responses: {
          "200": {
            description: "Candidate profile and identity retrieved successfully",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiSuccessResponse" },
                example: {
                  data: {
                    user: {
                      id: "64f1234567890abcdef12345",
                      email: "candidate@example.com",
                      name: "Rahul Sharma",
                      avatar: null,
                      onboarding_step: 3,
                      status: "active",
                      email_verified_at: "2026-11-20T10:00:00.000Z",
                    },
                    profile: {
                      id: "64f1234567890abcdef12346",
                      user_id: "64f1234567890abcdef12345",
                      mobile: "+919876543210",
                      dob: "1998-05-15",
                      gender: "male",
                      category_id: "64f1234567890abcdef12347",
                      state_id: "64f1234567890abcdef12348",
                      city_id: "64f1234567890abcdef12349",
                    },
                  },
                  meta: {},
                  message: "Candidate profile retrieved successfully",
                },
              },
            },
          },
          "401": {
            description: "Missing, malformed, or expired candidate session token",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ApiErrorResponse" } },
            },
          },
          "403": {
            description: "Forbidden: Candidate account is deactivated or blocked",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiErrorResponse" },
                example: {
                  message: "Account is blocked. Access denied.",
                  errors: [],
                },
              },
            },
          },
          "404": {
            description: "Candidate record not found",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ApiErrorResponse" } },
            },
          },
          "429": {
            description: "Too Many Requests: General rate limit exceeded (>60 req/min)",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiErrorResponse" },
                example: {
                  message: "Too many requests. Please slow down and try again in a minute.",
                  errors: [],
                },
              },
            },
          },
        },
      },
      delete: {
        tags: ["Candidate Identity"],
        summary: "Delete Candidate Account (30-day DPDP Act Window)",
        description: `Initiates candidate account deletion per DPDP Act 2023.
- Immediately marks account as soft-deleted (\`deleted_at: now\`).
- Immediately revokes all active candidate bearer sessions.
- Immediately enqueues candidate resume blob for asynchronous purge.
- Establishes a 30-day grace restoration window (\`deletion_scheduled_at: now + 30 days\`).`,
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/CandidateDeletePayload" },
              example: {
                confirm: true,
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Account scheduled for deletion and all active sessions revoked",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiSuccessResponse" },
                example: {
                  data: {
                    deleted: true,
                    deletion_scheduled_at: "2026-12-26T09:30:00.000Z",
                  },
                  meta: {},
                  message: "Account has been scheduled for permanent deletion in 30 days. All active sessions have been revoked.",
                },
              },
            },
          },
          "400": {
            description: "Missing explicit confirm: true in request body",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ApiErrorResponse" } },
            },
          },
          "401": {
            description: "Unauthorized",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ApiErrorResponse" } },
            },
          },
          "403": {
            description: "Candidate account is blocked",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiErrorResponse" },
                example: {
                  message: "Account is blocked. Deletion request cannot be processed.",
                  errors: [],
                },
              },
            },
          },
        },
      },
    },

    // ==========================================
    // SUPER ADMIN AUTHENTICATION ENDPOINTS
    // ==========================================
    "/admin/auth/login": {
      post: {
        tags: ["Admin Authentication"],
        summary: "Super Admin Login (Email + Password + Optional 2FA)",
        description: `Authenticates a Super Admin via email, password, and optional RFC 6238 TOTP 2FA per PRD Section 2.
- **Login Throttling (PRD §8.9)**: Maximum 5 attempts per 15 minutes per email + IP.
- **2FA Challenge**: If 2FA is active and \`totp_code\` is omitted, returns 200 with \`requires_2fa: true\`.
- **Session**: Issues a 12-hour bearer session token stored in \`admin_sessions\`.
- **Audit**: Automatically records a login action in \`activity_log\`.`,
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/AdminLoginPayload" },
              example: {
                email: "superadmin@jobsetu.in",
                password: "AdminSecretPassword123!",
                totp_code: "123456",
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Login successful or 2FA challenge response",
            content: {
              "application/json": {
                schema: {
                  oneOf: [
                    { $ref: "#/components/schemas/AdminLoginSuccessResponse" },
                    { $ref: "#/components/schemas/AdminLogin2FaChallengeResponse" },
                  ],
                },
                examples: {
                  success: {
                    summary: "Successful Admin Login",
                    value: {
                      data: {
                        token: "9a8b7c6d5e4f3a2b1c0d9e8f7a6b5c4d3e2f1a0b9c8d7e6f5a4b3c2d1e0f9a8b",
                        admin: {
                          id: "64f1234567890abcdef12345",
                          name: "Lead Super Admin",
                          email: "superadmin@jobsetu.in",
                          role: "super_admin",
                          two_factor_enabled: false,
                          last_login_at: "2026-11-26T09:30:00.000Z",
                        },
                      },
                      meta: {},
                      message: "Admin login successful.",
                    },
                  },
                  challenge: {
                    summary: "Two-Factor Authentication Required",
                    value: {
                      data: {
                        requires_2fa: true,
                        email: "superadmin@jobsetu.in",
                      },
                      meta: {},
                      message: "Two-factor authentication code is required.",
                    },
                  },
                },
              },
            },
          },
          "400": {
            description: "Malformed email or missing password",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ApiErrorResponse" } },
            },
          },
          "401": {
            description: "Invalid email, password, or TOTP 2FA code",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiErrorResponse" },
                example: {
                  message: "Invalid email or password.",
                  errors: [{ code: "INVALID_CREDENTIALS", message: "Invalid email or password." }],
                },
              },
            },
          },
          "403": {
            description: "Super Admin account is deactivated",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ApiErrorResponse" } },
            },
          },
          "429": {
            description: "Too many admin login attempts (lockout for 15 minutes)",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiErrorResponse" },
                example: {
                  message: "Too many admin login attempts. Please try again after 15 minutes.",
                  errors: [],
                },
              },
            },
          },
        },
      },
    },
    "/admin/auth/logout": {
      post: {
        tags: ["Admin Authentication"],
        summary: "Super Admin Logout (Current Session)",
        description: "Revokes the active Super Admin session token and records a logout entry in activity_log.",
        security: [{ adminBearerAuth: [] }],
        responses: {
          "200": {
            description: "Logged out successfully",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiSuccessResponse" },
                example: {
                  data: { success: true },
                  meta: {},
                  message: "Logged out successfully.",
                },
              },
            },
          },
          "401": {
            description: "Missing or invalid admin bearer token",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ApiErrorResponse" } },
            },
          },
          "403": {
            description: "Insufficient administrative privileges",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ApiErrorResponse" } },
            },
          },
        },
      },
    },
    "/admin/auth/logout-all": {
      post: {
        tags: ["Admin Authentication"],
        summary: "Super Admin Logout (All Devices)",
        description: `Revokes all active sessions for the authenticated Super Admin and records an activity log entry per PRD Section 8.9.
- **Headers:** \`Authorization: Bearer <admin_token>\` (Required), \`Accept: application/json\` (Recommended)`,
        security: [{ adminBearerAuth: [] }],
        responses: {
          "200": {
            description: "All admin sessions revoked successfully",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiSuccessResponse" },
                example: {
                  data: { revoked_count: 2 },
                  meta: {},
                  message: "All admin sessions have been revoked.",
                },
              },
            },
          },
          "401": {
            description: "Unauthorized: Missing or invalid Admin Bearer token",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ApiErrorResponse" } },
            },
          },
          "403": {
            description: "Forbidden: Caller does not possess active super admin privileges",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiErrorResponse" },
                example: {
                  message: "Forbidden: Super admin privileges required.",
                  errors: [],
                },
              },
            },
          },
        },
      },
    },

    // ==========================================
    // SUPER ADMIN SECURITY & MANAGEMENT ENDPOINTS
    // ==========================================
    "/admin/profile": {
      get: {
        tags: ["Admin Security"],
        summary: "Get Super Admin Profile Details",
        description: `Returns profile information, role, 2FA status, and timestamps for the authenticated Super Admin.
- **Headers:** \`Authorization: Bearer <admin_token>\` (Required), \`Accept: application/json\` (Recommended)`,
        security: [{ adminBearerAuth: [] }],
        responses: {
          "200": {
            description: "Admin profile retrieved successfully",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiSuccessResponse" },
                example: {
                  data: {
                    id: "64f1234567890abcdef12345",
                    name: "Lead Super Admin",
                    email: "superadmin@jobsetu.in",
                    role: "super_admin",
                    two_factor_enabled: true,
                    last_login_at: "2026-11-26T09:30:00.000Z",
                    createdAt: "2026-10-01T00:00:00.000Z",
                  },
                  meta: {},
                  message: "Admin profile retrieved successfully.",
                },
              },
            },
          },
          "401": {
            description: "Unauthorized: Missing, malformed, or expired Admin Bearer token",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ApiErrorResponse" } },
            },
          },
          "403": {
            description: "Forbidden: Caller does not possess active super admin privileges",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiErrorResponse" },
                example: {
                  message: "Forbidden: Super admin privileges required.",
                  errors: [],
                },
              },
            },
          },
          "404": {
            description: "Super Admin account record not found",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiErrorResponse" },
                example: {
                  message: "Admin account not found.",
                  errors: [],
                },
              },
            },
          },
        },
      },
      put: {
        tags: ["Admin Security"],
        summary: "Update Super Admin Profile",
        description: `Updates name or email for the authenticated Super Admin. Records before/after diff in activity_log.
- **Headers:** \`Authorization: Bearer <admin_token>\` (Required), \`Content-Type: application/json\` (Required), \`Accept: application/json\` (Recommended)`,
        security: [{ adminBearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/AdminProfileUpdatePayload" },
              example: {
                name: "Lead Administrator",
                email: "lead.admin@jobsetu.in",
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Profile updated successfully",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiSuccessResponse" },
                example: {
                  data: {
                    id: "64f1234567890abcdef12345",
                    name: "Lead Administrator",
                    email: "lead.admin@jobsetu.in",
                    role: "super_admin",
                    two_factor_enabled: true,
                  },
                  meta: {},
                  message: "Admin profile updated successfully.",
                },
              },
            },
          },
          "400": {
            description: "Malformed fields",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ApiErrorResponse" } },
            },
          },
          "401": {
            description: "Missing or invalid admin bearer token",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiErrorResponse" },
                example: {
                  message: "Authentication required.",
                  errors: [{ message: "Missing or invalid authorization token." }],
                },
              },
            },
          },
          "403": {
            description: "Forbidden: Caller does not possess active super admin privileges",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiErrorResponse" },
                example: {
                  message: "Forbidden: Super admin privileges required.",
                  errors: [],
                },
              },
            },
          },
          "409": {
            description: "Email address already registered to another admin",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiErrorResponse" },
                example: {
                  message: "An admin with this email address already exists.",
                  errors: [{ field: "email", message: "Email is already registered." }],
                },
              },
            },
          },
        },
      },
    },
    "/admin/me": {
      get: {
        tags: ["Admin Security"],
        summary: "Get Super Admin Profile Details (Alias)",
        description: `Alias for GET /admin/profile per PRD Section 8.9.
- **Headers:** \`Authorization: Bearer <admin_token>\` (Required), \`Accept: application/json\` (Recommended)`,
        security: [{ adminBearerAuth: [] }],
        responses: {
          "200": {
            description: "Admin profile retrieved successfully",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiSuccessResponse" },
                example: {
                  data: {
                    id: "64f1234567890abcdef12345",
                    name: "Lead Super Admin",
                    email: "superadmin@jobsetu.in",
                    role: "super_admin",
                    two_factor_enabled: true,
                    last_login_at: "2026-11-26T09:30:00.000Z",
                    createdAt: "2026-10-01T00:00:00.000Z",
                  },
                  meta: {},
                  message: "Admin profile retrieved successfully.",
                },
              },
            },
          },
          "401": {
            description: "Unauthorized: Missing, malformed, or expired Admin Bearer token",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ApiErrorResponse" } },
            },
          },
          "403": {
            description: "Forbidden: Caller does not possess active super admin privileges",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiErrorResponse" },
                example: {
                  message: "Forbidden: Super admin privileges required.",
                  errors: [],
                },
              },
            },
          },
          "404": {
            description: "Super Admin account record not found",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiErrorResponse" },
                example: {
                  message: "Admin account not found.",
                  errors: [],
                },
              },
            },
          },
        },
      },
    },
    "/admin/change-password": {
      post: {
        tags: ["Admin Security"],
        summary: "Change Super Admin Password",
        description: `Updates the Super Admin password per PRD Section 8.9. Requires current password verification and a minimum 8-character new password.
- **Headers:** \`Authorization: Bearer <admin_token>\` (Required), \`Content-Type: application/json\` (Required), \`Accept: application/json\` (Recommended)`,
        security: [{ adminBearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/AdminChangePasswordPayload" },
              example: {
                current_password: "CurrentSecurePassword123!",
                new_password: "BrandNewSecurePassword456!",
                confirm_new_password: "BrandNewSecurePassword456!",
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Password changed successfully",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiSuccessResponse" },
                example: {
                  data: { success: true },
                  meta: {},
                  message: "Password changed successfully.",
                },
              },
            },
          },
          "400": {
            description: "Current password does not match or passwords do not match",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiErrorResponse" },
                example: {
                  message: "Current password does not match.",
                  errors: [{ field: "current_password", message: "Current password does not match." }],
                },
              },
            },
          },
          "401": {
            description: "Unauthorized: Missing or invalid Admin Bearer token",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ApiErrorResponse" } },
            },
          },
          "403": {
            description: "Forbidden: Caller does not possess active super admin privileges",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiErrorResponse" },
                example: {
                  message: "Forbidden: Super admin privileges required.",
                  errors: [],
                },
              },
            },
          },
        },
      },
    },
    "/admin/2fa/setup": {
      post: {
        tags: ["Admin Security"],
        summary: "Initiate TOTP 2FA Setup",
        description: `Generates a 160-bit Base32 TOTP secret and standard otpauth:// URI per PRD Section 8.9. Leaves two_factor_enabled false until verified.
- **Headers:** \`Authorization: Bearer <admin_token>\` (Required), \`Accept: application/json\` (Recommended)`,
        security: [{ adminBearerAuth: [] }],
        responses: {
          "200": {
            description: "TOTP secret and otpauth URI generated successfully",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiSuccessResponse" },
                example: {
                  data: {
                    secret: "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP",
                    otpauth_url: "otpauth://totp/Job%20Setu:superadmin%40jobsetu.in?secret=JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP&issuer=Job+Setu&algorithm=SHA1&digits=6&period=30",
                  },
                  meta: {},
                  message: "Two-factor authentication secret generated successfully.",
                },
              },
            },
          },
          "401": {
            description: "Unauthorized: Missing or invalid Admin Bearer token",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ApiErrorResponse" } },
            },
          },
          "403": {
            description: "Forbidden: Caller does not possess active super admin privileges",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiErrorResponse" },
                example: {
                  message: "Forbidden: Super admin privileges required.",
                  errors: [],
                },
              },
            },
          },
        },
      },
    },
    "/admin/2fa/verify": {
      post: {
        tags: ["Admin Security"],
        summary: "Verify & Activate TOTP 2FA",
        description: `Verifies the candidate 6-digit TOTP code against the pending secret. On success, enables 2FA on the account and records an activity log entry.
- **Headers:** \`Authorization: Bearer <admin_token>\` (Required), \`Content-Type: application/json\` (Required), \`Accept: application/json\` (Recommended)`,
        security: [{ adminBearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/AdminTotpVerifyPayload" },
              example: { totp_code: "123456" },
            },
          },
        },
        responses: {
          "200": {
            description: "2FA verified and activated",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiSuccessResponse" },
                example: {
                  data: { two_factor_enabled: true },
                  meta: {},
                  message: "Two-factor authentication has been enabled successfully.",
                },
              },
            },
          },
          "400": {
            description: "No pending 2FA setup found",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ApiErrorResponse" } },
            },
          },
          "401": {
            description: "Invalid or expired TOTP verification code",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiErrorResponse" },
                example: {
                  message: "Invalid two-factor authentication code.",
                  errors: [{ code: "INVALID_TOTP_CODE", message: "Invalid two-factor authentication code." }],
                },
              },
            },
          },
          "403": {
            description: "Forbidden: Caller does not possess active super admin privileges",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiErrorResponse" },
                example: {
                  message: "Forbidden: Super admin privileges required.",
                  errors: [],
                },
              },
            },
          },
        },
      },
    },
    "/admin/2fa/disable": {
      post: {
        tags: ["Admin Security"],
        summary: "Disable TOTP 2FA",
        description: `Disables two-factor authentication on the Super Admin account after verifying password confirmation.
- **Headers:** \`Authorization: Bearer <admin_token>\` (Required), \`Content-Type: application/json\` (Required), \`Accept: application/json\` (Recommended)`,
        security: [{ adminBearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/AdminTotpDisablePayload" },
              example: { password: "AdminSecretPassword123!" },
            },
          },
        },
        responses: {
          "200": {
            description: "2FA disabled successfully",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiSuccessResponse" },
                example: {
                  data: { two_factor_enabled: false },
                  meta: {},
                  message: "Two-factor authentication has been disabled.",
                },
              },
            },
          },
          "400": {
            description: "Missing password parameter in request body",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiErrorResponse" },
                example: {
                  message: "Validation failed",
                  errors: [
                    {
                      field: "password",
                      code: "invalid_type",
                      message: "Required",
                    },
                  ],
                },
              },
            },
          },
          "401": {
            description: "Invalid password confirmation",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ApiErrorResponse" } },
            },
          },
          "403": {
            description: "Forbidden: Caller does not possess active super admin privileges",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiErrorResponse" },
                example: {
                  message: "Forbidden: Super admin privileges required.",
                  errors: [],
                },
              },
            },
          },
        },
      },
    },
    "/admin/activity-logs": {
      get: {
        tags: ["Admin Security"],
        summary: "Query Admin Activity Logs (PRD §8.9)",
        description: "Retrieves paginated administrative audit logs recording every create, update, delete, login, and logout action performed across the platform.",
        security: [{ adminBearerAuth: [] }],
        parameters: [
          {
            name: "type",
            in: "query",
            required: false,
            schema: { type: "string", enum: ["admin", "user"], default: "admin" },
            description: "Select admin audit logs or candidate user activity logs",
          },
          {
            name: "user_id",
            in: "query",
            required: false,
            schema: { type: "string" },
            description: "Optional candidate ObjectId to filter user activity logs",
          },
          {
            name: "page",
            in: "query",
            required: false,
            schema: { type: "integer", minimum: 1, default: 1 },
            description: "Page number for pagination",
            example: 1,
          },
          {
            name: "limit",
            in: "query",
            required: false,
            schema: { type: "integer", minimum: 1, maximum: 100, default: 20 },
            description: "Number of activity log entries per page",
            example: 20,
          },
        ],
        responses: {
          "200": {
            description: "Paginated activity logs retrieved successfully",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiSuccessResponse" },
                example: {
                  data: [
                    {
                      _id: "64f1234567890abcdef12350",
                      admin_id: "64f1234567890abcdef12345",
                      action: "login",
                      subject_type: "Admin",
                      subject_id: "64f1234567890abcdef12345",
                      description: "Super Admin logged in successfully.",
                      changes: null,
                      ip_address: "192.0.2.1",
                      user_agent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)...",
                      createdAt: "2026-11-26T09:30:00.000Z",
                    },
                  ],
                  meta: {
                    current_page: 1,
                    per_page: 20,
                    total: 1,
                    last_page: 1,
                  },
                  message: "Activity logs retrieved successfully.",
                },
              },
            },
          },
          "400": {
            description: "Invalid query parameters (e.g. invalid page or limit)",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ApiErrorResponse" } },
            },
          },
          "401": {
            description: "Unauthorized",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ApiErrorResponse" } },
            },
          },
          "403": {
            description: "Insufficient administrative privileges",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ApiErrorResponse" } },
            },
          },
        },
      },
    },

    // ==========================================
    // INTERNAL MAINTENANCE & WORKER ENDPOINTS
    // ==========================================
    "/internal/cron/purge-expired-accounts": {
      get: {
        tags: ["Internal Maintenance"],
        summary: "Purge Expired Accounts (GET Trigger for Vercel Cron)",
        description: "Scheduled maintenance routine permanently removing candidate accounts whose 30-day soft-deletion grace window has expired. Protected by CRON_SECRET.",
        security: [{ internalApiKeyAuth: [] }, { internalBearerAuth: [] }],
        parameters: [
          {
            name: "batchSize",
            in: "query",
            required: false,
            schema: { type: "integer", minimum: 1, maximum: 500, default: 50 },
            description: "Batch size limit for deletion execution",
            example: 50,
          },
        ],
        responses: {
          "200": {
            description: "Purge routine completed successfully",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiSuccessResponse" },
                example: {
                  data: { purged_count: 5, failed_count: 0 },
                  meta: {},
                  message: "Purged 5 expired accounts successfully.",
                },
              },
            },
          },
          "400": {
            description: "Invalid query parameters (e.g. batchSize out of range)",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ApiErrorResponse" } },
            },
          },
          "401": {
            description: "Missing or invalid cron secret",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ApiErrorResponse" } },
            },
          },
          "500": {
            description: "Server configuration error: CRON_SECRET missing in production",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ApiErrorResponse" } },
            },
          },
        },
      },
      post: {
        tags: ["Internal Maintenance"],
        summary: "Purge Expired Accounts (POST Trigger for API Clients)",
        description: "POST variant of account purge for automated runners and scheduled webhooks.",
        security: [{ internalApiKeyAuth: [] }, { internalBearerAuth: [] }],
        parameters: [
          {
            name: "batchSize",
            in: "query",
            required: false,
            schema: { type: "integer", minimum: 1, maximum: 500, default: 50 },
            description: "Batch size limit for deletion execution",
            example: 50,
          },
        ],
        responses: {
          "200": {
            description: "Purge routine completed successfully",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiSuccessResponse" },
                example: {
                  data: { purged_count: 5, failed_count: 0 },
                  meta: {},
                  message: "Purged 5 expired accounts successfully.",
                },
              },
            },
          },
          "400": {
            description: "Invalid query parameters (e.g. batchSize out of range)",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ApiErrorResponse" } },
            },
          },
          "401": {
            description: "Missing or invalid cron secret",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ApiErrorResponse" } },
            },
          },
          "500": {
            description: "Server configuration error: CRON_SECRET missing in production",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ApiErrorResponse" } },
            },
          },
        },
      },
    },
    "/internal/cron/process-blob-cleanup": {
      get: {
        tags: ["Internal Maintenance"],
        summary: "Process Pending Blob Cleanup Tasks (GET Trigger for Vercel Cron)",
        description: `Background worker routine processing deleted candidate resume files from Blob storage with bounded retry and timeout controls per PRD Section 8.8. Protected by CRON_SECRET.
- **Headers:** \`X-Cron-Secret: <CRON_SECRET>\` or \`Authorization: Bearer <CRON_SECRET>\` (Required), \`Accept: application/json\` (Recommended)`,
        security: [{ internalApiKeyAuth: [] }, { internalBearerAuth: [] }],
        parameters: [
          {
            name: "maxTasks",
            in: "query",
            required: false,
            schema: { type: "integer", minimum: 1, default: 10 },
            description: "Maximum number of cleanup tasks to process in batch",
            example: 10,
          },
          {
            name: "timeBudgetMs",
            in: "query",
            required: false,
            schema: { type: "integer", minimum: 1000, maximum: 55000, default: 40000 },
            description: "Execution time budget in milliseconds before worker yields",
            example: 40000,
          },
        ],
        responses: {
          "200": {
            description: "Blob cleanup batch processed successfully",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiSuccessResponse" },
                example: {
                  data: {
                    processed_count: 4,
                    succeeded_count: 4,
                    failed_count: 0,
                    cancelled_count: 0,
                    remaining_pending: 0,
                    elapsed_ms: 1250,
                  },
                  meta: {},
                  message: "Blob cleanup processed: 4 tasks (4 succeeded, 0 failed, 0 cancelled).",
                },
              },
            },
          },
          "400": {
            description: "Invalid query parameters (e.g. maxTasks or timeBudgetMs out of range)",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ApiErrorResponse" } },
            },
          },
          "401": {
            description: "Unauthorized: Missing or invalid cron secret",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ApiErrorResponse" } },
            },
          },
          "500": {
            description: "Internal Server Error: CRON_SECRET unconfigured in production or worker failure",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiErrorResponse" },
                example: {
                  message: "Failed to process blob cleanup tasks.",
                  errors: [],
                },
              },
            },
          },
        },
      },
      post: {
        tags: ["Internal Maintenance"],
        summary: "Process Pending Blob Cleanup Tasks (POST Trigger for API Clients)",
        description: `POST variant of Blob cleanup processor for automated CI or monitoring triggers.
- **Headers:** \`X-Cron-Secret: <CRON_SECRET>\` or \`Authorization: Bearer <CRON_SECRET>\` (Required), \`Accept: application/json\` (Recommended)`,
        security: [{ internalApiKeyAuth: [] }, { internalBearerAuth: [] }],
        parameters: [
          {
            name: "maxTasks",
            in: "query",
            required: false,
            schema: { type: "integer", minimum: 1, default: 10 },
            description: "Maximum number of cleanup tasks to process in batch",
            example: 10,
          },
          {
            name: "timeBudgetMs",
            in: "query",
            required: false,
            schema: { type: "integer", minimum: 1000, maximum: 55000, default: 40000 },
            description: "Execution time budget in milliseconds before worker yields",
            example: 40000,
          },
        ],
        responses: {
          "200": {
            description: "Blob cleanup batch processed successfully",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiSuccessResponse" },
                example: {
                  data: {
                    processed_count: 4,
                    succeeded_count: 4,
                    failed_count: 0,
                    cancelled_count: 0,
                    remaining_pending: 0,
                    elapsed_ms: 1250,
                  },
                  meta: {},
                  message: "Blob cleanup processed: 4 tasks (4 succeeded, 0 failed, 0 cancelled).",
                },
              },
            },
          },
          "400": {
            description: "Invalid query parameters (e.g. maxTasks or timeBudgetMs out of range)",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ApiErrorResponse" } },
            },
          },
          "401": {
            description: "Unauthorized: Missing or invalid cron secret",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ApiErrorResponse" } },
            },
          },
          "500": {
            description: "Internal Server Error: CRON_SECRET unconfigured in production or worker failure",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiErrorResponse" },
                example: {
                  message: "Failed to process blob cleanup tasks.",
                  errors: [],
                },
              },
            },
          },
        },
      },
    },
    "/internal/cron/retry-blob-cleanup": {
      post: {
        tags: ["Internal Maintenance"],
        summary: "Manually Retry Failed Blob Cleanup Task",
        description: "Machine-to-machine recovery endpoint resetting a failed cleanup task for immediate retry. Protected by CRON_SECRET.",
        security: [{ internalApiKeyAuth: [] }, { internalBearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/BlobCleanupRetryPayload" },
              example: { taskId: "64f1234567890abcdef12345" },
            },
          },
        },
        responses: {
          "200": {
            description: "Blob cleanup task reset for retry",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ApiSuccessResponse" },
                example: {
                  data: {
                    task_id: "64f1234567890abcdef12345",
                    status: "pending",
                    recovery_cycle: 1,
                    next_retry_at: "2026-11-26T09:35:00.000Z",
                  },
                  meta: {},
                  message: "Blob cleanup task successfully reset for immediate retry.",
                },
              },
            },
          },
          "400": {
            description: "Invalid or missing taskId format",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ApiErrorResponse" } },
            },
          },
          "401": {
            description: "Unauthorized",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ApiErrorResponse" } },
            },
          },
          "409": {
            description: "Task not found or not in failed status",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/ApiErrorResponse" } },
            },
          },
        },
      },
    },
    ...extraOpenApiPaths,
  },
  components: {
    securitySchemes: {
      bearerAuth: {
        type: "http",
        scheme: "bearer",
        bearerFormat: "hex-token",
        description: `**Candidate Bearer Session Token**
Pass the 64-character hexadecimal token received from \`POST /auth/email/verify-otp\`, \`POST /auth/google\`, or \`POST /auth/apple\`.
- Format: \`Bearer <64-character-hex-token>\`
- Valid for 7 days. Verified against MongoDB \`sessions\` collection.`,
      },
      adminBearerAuth: {
        type: "http",
        scheme: "bearer",
        bearerFormat: "hex-token",
        description: `**Super Admin Bearer Session Token**
Pass the 64-character hexadecimal token received from \`POST /admin/auth/login\`.
- Format: \`Bearer <64-character-hex-token>\`
- Valid for 12 hours. Verified against MongoDB \`admin_sessions\` collection. Requires \`super_admin\` role.`,
      },
      internalApiKeyAuth: {
        type: "apiKey",
        in: "header",
        name: "X-Cron-Secret",
        description: `**Internal Service API Key**
Pass the raw \`CRON_SECRET\` value in the \`X-Cron-Secret\` header for scheduled jobs and automated tasks.`,
      },
      internalBearerAuth: {
        type: "http",
        scheme: "bearer",
        description: `**Internal Service Bearer Token**
Pass the raw \`CRON_SECRET\` value as a Bearer authorization token (\`Bearer <CRON_SECRET>\`).`,
      },
    },
    schemas: {
      ApiSuccessResponse: {
        type: "object",
        required: ["data", "meta", "message"],
        properties: {
          data: {
            description: "Primary response payload object or array",
          },
          meta: {
            type: "object",
            description: "Metadata, pagination details, or contextual flags",
            additionalProperties: true,
          },
          message: {
            type: "string",
            description: "Human-readable confirmation message",
            example: "Request completed successfully.",
          },
        },
      },
      ApiErrorResponse: {
        type: "object",
        required: ["message", "errors"],
        properties: {
          message: {
            type: "string",
            description: "Top-level summary of the error",
            example: "Validation failed.",
          },
          errors: {
            type: "array",
            description: "Array of granular error items",
            items: {
              type: "object",
              required: ["message"],
              properties: {
                field: {
                  type: "string",
                  description: "Request property name that caused the failure",
                  example: "email",
                },
                code: {
                  type: "string",
                  description: "Standard machine-readable error code",
                  example: "INVALID_CREDENTIALS",
                },
                message: {
                  type: "string",
                  description: "Specific explanatory error message",
                  example: "Invalid email address format.",
                },
              },
            },
          },
        },
      },
      PaginationMeta: {
        type: "object",
        required: ["current_page", "last_page", "per_page", "total"],
        properties: {
          current_page: { type: "integer", example: 1 },
          last_page: { type: "integer", example: 5 },
          per_page: { type: "integer", example: 20 },
          total: { type: "integer", example: 95 },
        },
      },
      CandidateUser: {
        type: "object",
        required: ["id", "email", "status", "onboarding_step"],
        properties: {
          id: { type: "string", example: "64f1234567890abcdef12345" },
          email: { type: "string", format: "email", example: "candidate@example.com" },
          name: { type: "string", nullable: true, example: "Rahul Sharma" },
          avatar: { type: "string", nullable: true, example: null },
          onboarding_step: { type: "integer", minimum: 1, maximum: 7, example: 1 },
          status: { type: "string", enum: ["active", "blocked"], example: "active" },
          email_verified_at: { type: "string", format: "date-time", nullable: true },
          last_login_at: { type: "string", format: "date-time", nullable: true },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      CandidateProfile: {
        type: "object",
        required: ["id", "user_id"],
        properties: {
          id: { type: "string", example: "64f1234567890abcdef12346" },
          user_id: { type: "string", example: "64f1234567890abcdef12345" },
          mobile: { type: "string", nullable: true, example: "+919876543210" },
          dob: { type: "string", format: "date", nullable: true, example: "1998-05-15" },
          gender: { type: "string", enum: ["male", "female", "transgender", "other"], nullable: true, example: "male" },
          category_id: { type: "string", nullable: true, example: "64f1234567890abcdef12347" },
          state_id: { type: "string", nullable: true, example: "64f1234567890abcdef12348" },
          city_id: { type: "string", nullable: true, example: "64f1234567890abcdef12349" },
        },
      },
      AdminUser: {
        type: "object",
        required: ["id", "name", "email", "role", "two_factor_enabled"],
        properties: {
          id: { type: "string", example: "64f1234567890abcdef12345" },
          name: { type: "string", example: "Lead Super Admin" },
          email: { type: "string", format: "email", example: "superadmin@jobsetu.in" },
          role: { type: "string", example: "super_admin" },
          two_factor_enabled: { type: "boolean", example: false },
          last_login_at: { type: "string", format: "date-time", nullable: true },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      ActivityLog: {
        type: "object",
        required: ["_id", "admin_id", "action", "subject_type"],
        properties: {
          _id: { type: "string", example: "64f1234567890abcdef12350" },
          admin_id: { type: "string", example: "64f1234567890abcdef12345" },
          action: {
            type: "string",
            enum: ["create", "update", "delete", "login", "logout"],
            example: "login",
          },
          subject_type: { type: "string", example: "Admin" },
          subject_id: { type: "string", nullable: true, example: "64f1234567890abcdef12345" },
          description: { type: "string", nullable: true, example: "Super Admin logged in successfully." },
          changes: { type: "object", nullable: true },
          ip_address: { type: "string", nullable: true, example: "192.0.2.1" },
          user_agent: { type: "string", nullable: true, example: "Mozilla/5.0..." },
          createdAt: { type: "string", format: "date-time" },
        },
      },
      OtpRequestPayload: {
        type: "object",
        required: ["email"],
        properties: {
          email: {
            type: "string",
            format: "email",
            description: "Candidate email address",
            example: "candidate@example.com",
          },
        },
      },
      OtpVerifyPayload: {
        type: "object",
        required: ["email", "otp", "device_name", "platform"],
        properties: {
          email: {
            type: "string",
            format: "email",
            description: "Candidate email address",
            example: "candidate@example.com",
          },
          otp: {
            type: "string",
            pattern: "^[0-9]{6}$",
            description: "6 numeric OTP digits",
            example: "123456",
          },
          device_name: {
            type: "string",
            description: "Device model or browser name",
            example: "Pixel 8 Pro",
          },
          platform: {
            type: "string",
            enum: ["web", "android", "ios"],
            description: "Client application platform",
            example: "android",
          },
        },
      },
      GoogleAuthPayload: {
        type: "object",
        required: ["id_token", "device_name", "platform"],
        properties: {
          id_token: {
            type: "string",
            description: "Google OAuth2 ID token JWT string",
            example: "eyJhbGciOiJSUzI1NiIsImtpZCI6...",
          },
          device_name: {
            type: "string",
            example: "Chrome on macOS",
          },
          platform: {
            type: "string",
            enum: ["web", "android", "ios"],
            example: "web",
          },
        },
      },
      AppleAuthPayload: {
        type: "object",
        required: ["identity_token", "device_name", "platform"],
        properties: {
          identity_token: {
            type: "string",
            description: "Apple identity token JWT string",
            example: "eyJraWQiOiJZdXlE...",
          },
          device_name: {
            type: "string",
            example: "iPhone 15 Pro",
          },
          platform: {
            type: "string",
            enum: ["web", "android", "ios"],
            example: "ios",
          },
          email: {
            type: "string",
            format: "email",
            nullable: true,
            example: "candidate@privaterelay.appleid.com",
          },
          first_name: { type: "string", nullable: true, example: "Priya" },
          last_name: { type: "string", nullable: true, example: "Sharma" },
          full_name: { type: "string", nullable: true, example: "Priya Sharma" },
        },
      },
      CandidateDeletePayload: {
        type: "object",
        required: ["confirm"],
        properties: {
          confirm: {
            type: "boolean",
            enum: [true],
            description: "Explicit boolean flag confirming intention to soft-delete the account",
            example: true,
          },
        },
      },
      AdminLoginPayload: {
        type: "object",
        required: ["email", "password"],
        properties: {
          email: {
            type: "string",
            format: "email",
            description: "Super Admin email address",
            example: "superadmin@jobsetu.in",
          },
          password: {
            type: "string",
            description: "Super Admin plaintext password",
            example: "AdminSecretPassword123!",
          },
          totp_code: {
            type: "string",
            pattern: "^[0-9]{6}$",
            description: "Optional 6-digit TOTP code (required if 2FA is active on the account)",
            example: "123456",
          },
        },
      },
      AdminLoginSuccessResponse: {
        type: "object",
        required: ["data", "meta", "message"],
        properties: {
          data: {
            type: "object",
            required: ["token", "admin"],
            properties: {
              token: {
                type: "string",
                description: "64-character hexadecimal admin bearer session token (12-hour TTL)",
                example: "9a8b7c6d5e4f3a2b1c0d9e8f7a6b5c4d3e2f1a0b9c8d7e6f5a4b3c2d1e0f9a8b",
              },
              admin: { $ref: "#/components/schemas/AdminUser" },
            },
          },
          meta: { type: "object" },
          message: { type: "string", example: "Admin login successful." },
        },
      },
      AdminLogin2FaChallengeResponse: {
        type: "object",
        required: ["data", "meta", "message"],
        properties: {
          data: {
            type: "object",
            required: ["requires_2fa", "email"],
            properties: {
              requires_2fa: { type: "boolean", example: true },
              email: { type: "string", format: "email", example: "superadmin@jobsetu.in" },
            },
          },
          meta: { type: "object" },
          message: { type: "string", example: "Two-factor authentication code is required." },
        },
      },
      AdminProfileUpdatePayload: {
        type: "object",
        properties: {
          name: {
            type: "string",
            minLength: 1,
            maxLength: 100,
            description: "Updated administrative full name",
            example: "Lead Super Admin",
          },
          email: {
            type: "string",
            format: "email",
            description: "Updated administrative email address",
            example: "lead.admin@jobsetu.in",
          },
        },
      },
      AdminChangePasswordPayload: {
        type: "object",
        required: ["current_password", "new_password"],
        properties: {
          current_password: {
            type: "string",
            description: "Existing Super Admin password for verification",
            example: "OldPassword123!",
          },
          new_password: {
            type: "string",
            minLength: 12,
            maxLength: 128,
            description: "New secure password (minimum 12 characters)",
            example: "BrandNewSecurePassword456!",
          },
          confirm_new_password: {
            type: "string",
            description: "Confirmation of new password (must match new_password)",
            example: "BrandNewSecurePassword456!",
          },
        },
      },
      AdminTotpVerifyPayload: {
        type: "object",
        required: ["totp_code"],
        properties: {
          totp_code: {
            type: "string",
            pattern: "^[0-9]{6}$",
            description: "6-digit RFC 6238 TOTP verification code",
            example: "123456",
          },
        },
      },
      AdminTotpDisablePayload: {
        type: "object",
        required: ["password"],
        properties: {
          password: {
            type: "string",
            description: "Password confirmation required to disable 2FA",
            example: "AdminSecretPassword123!",
          },
        },
      },
      BlobCleanupRetryPayload: {
        type: "object",
        required: ["taskId"],
        properties: {
          taskId: {
            type: "string",
            pattern: "^[0-9a-fA-F]{24}$",
            description: "24-character hexadecimal MongoDB ObjectId of the failed blob cleanup task",
            example: "64f1234567890abcdef12345",
          },
        },
      },
    },
  },
} as const;
