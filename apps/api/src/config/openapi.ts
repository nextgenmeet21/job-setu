export const openApiDocument = {
  openapi: "3.0.3",
  info: {
    title: "Job Setu API",
    version: "1.0.0",
    description:
      "API documentation for the Job Setu Government IT Jobs Platform.",
  },
  servers: [
    {
      url: "/api/v1",
      description: "API version 1",
    },
  ],
  paths: {
    "/health": {
      get: {
        tags: ["System"],
        summary: "Service Liveness Probe",
        description: "Returns 200 OK when the Node.js API process is responsive.",
        responses: {
          "200": {
            description: "Process is live",
            content: {
              "application/json": {
                example: {
                  status: "ok",
                  message: "Job Setu API process is alive",
                  timestamp: "2026-11-17T18:00:00.000Z",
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
        description: "Returns 200 when MongoDB is connected, or 503 when degraded.",
        responses: {
          "200": {
            description: "Database is connected and ready",
          },
          "503": {
            description: "Database is disconnected or connecting",
          },
        },
      },
    },
    "/": {
      get: {
        tags: ["System"],
        summary: "Check API version status",
        description: "Returns the current API version and status.",
        responses: {
          "200": {
            description: "API is active",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/ApiSuccessResponse",
                },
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
        },
      },
    },
    "/auth/email/send-otp": {
      post: {
        tags: ["Authentication"],
        summary: "Request Email OTP",
        description:
          "Requests a 6-digit one-time password sent to the candidate's email for login or registration.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["email"],
                properties: {
                  email: {
                    type: "string",
                    format: "email",
                    example: "candidate@example.com",
                  },
                },
              },
            },
          },
        },
        responses: {
          "200": {
            description:
              "OTP dispatched successfully or generic anti-enumeration response",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/ApiSuccessResponse",
                },
                example: {
                  data: {
                    success: true,
                  },
                  meta: {},
                  message: "OTP sent successfully. Please check your email inbox.",
                },
              },
            },
          },
          "400": {
            description: "Validation failed or invalid parameters",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/ApiErrorResponse",
                },
              },
            },
          },
          "429": {
            description: "Rate limit exceeded or OTP cooldown active",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/ApiErrorResponse",
                },
              },
            },
          },
        },
      },
    },
    "/auth/email/request-otp": {
      post: {
        tags: ["Authentication"],
        summary: "Request Email OTP (PRD canonical path)",
        description:
          "Requests a 6-digit one-time password sent to the candidate's email for login or registration. Equivalent to /auth/email/send-otp.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["email"],
                properties: {
                  email: {
                    type: "string",
                    format: "email",
                    example: "candidate@example.com",
                  },
                },
              },
            },
          },
        },
        responses: {
          "200": {
            description:
              "OTP dispatched successfully or generic anti-enumeration response",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/ApiSuccessResponse",
                },
                example: {
                  data: {
                    success: true,
                  },
                  meta: {},
                  message: "OTP sent successfully. Please check your email inbox.",
                },
              },
            },
          },
          "400": {
            description: "Validation failed or invalid parameters",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/ApiErrorResponse",
                },
              },
            },
          },
          "429": {
            description: "Rate limit exceeded or OTP cooldown active",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/ApiErrorResponse",
                },
              },
            },
          },
        },
      },
    },
    "/auth/email/verify-otp": {
      post: {
        tags: ["Authentication"],
        summary: "Verify Email OTP",
        description:
          "Verifies candidate OTP and completes login or registration, issuing a 256-bit bearer session token.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["email", "otp", "device_name", "platform"],
                properties: {
                  email: {
                    type: "string",
                    format: "email",
                    example: "candidate@example.com",
                  },
                  otp: {
                    type: "string",
                    pattern: "^[0-9]{6}$",
                    example: "123456",
                  },
                  device_name: {
                    type: "string",
                    example: "Pixel 8 Pro",
                  },
                  platform: {
                    type: "string",
                    enum: ["web", "android", "ios"],
                    example: "android",
                  },
                },
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Authentication successful, bearer token issued",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/ApiSuccessResponse",
                },
              },
            },
          },
          "400": {
            description: "Invalid OTP or validation failure",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/ApiErrorResponse",
                },
              },
            },
          },
          "403": {
            description: "Account blocked or deactivated",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/ApiErrorResponse",
                },
              },
            },
          },
          "429": {
            description: "Verification rate limit exceeded",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/ApiErrorResponse",
                },
              },
            },
          },
        },
      },
    },
    "/auth/google": {
      post: {
        tags: ["Authentication"],
        summary: "Google Sign-In & Registration",
        description:
          "Authenticates a candidate using a Google Identity Services ID token. Cryptographically verifies token signature, issuer, audience, and email verification status. Links with existing active candidate accounts or registers a new candidate profile.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["id_token", "device_name", "platform"],
                properties: {
                  id_token: {
                    type: "string",
                    description: "Google OAuth2 ID token string (JWT format)",
                    example: "eyJhbGciOiJSUzI1NiIsImtpZCI6...",
                  },
                  device_name: {
                    type: "string",
                    description: "Client device identifier/model",
                    example: "Chrome on macOS",
                  },
                  platform: {
                    type: "string",
                    enum: ["web", "android", "ios"],
                    example: "web",
                  },
                },
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Google authentication successful, session token issued",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/ApiSuccessResponse",
                },
              },
            },
          },
          "400": {
            description: "Malformed or invalid request body payload",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/ApiErrorResponse",
                },
              },
            },
          },
          "401": {
            description: "Invalid, expired, forged, or issuer-mismatched Google ID token",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/ApiErrorResponse",
                },
              },
            },
          },
          "403": {
            description: "Unverified Google email, deactivated/blocked account, or soft-deleted candidate",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/ApiErrorResponse",
                },
              },
            },
          },
          "409": {
            description: "Google account is already linked to another candidate",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/ApiErrorResponse",
                },
              },
            },
          },
          "429": {
            description: "General API rate limit exceeded (60 requests per minute)",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/ApiErrorResponse",
                },
              },
            },
          },
          "503": {
            description: "Google OAuth client IDs are not configured on server",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/ApiErrorResponse",
                },
              },
            },
          },
        },
      },
    },
    "/auth/apple": {
      post: {
        tags: ["Authentication"],
        summary: "Sign in with Apple",
        description:
          "Authenticates a candidate using an Apple Identity Token (JWT). Cryptographically verifies RS256 token signature, issuer, audience, and email verification status. Links with existing active candidate accounts or registers a new candidate profile.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["identity_token", "device_name", "platform"],
                properties: {
                  identity_token: {
                    type: "string",
                    description: "Apple Identity Token (JWT format)",
                    example: "eyJraWQiOiJZdXlE...eyJpc3MiOiJodHRwczovL2FwcGxlaWQuYXBwbGUuY29t...",
                  },
                  device_name: {
                    type: "string",
                    description: "Client device identifier/model",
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
                    description: "Optional email submitted by client (verified against token claims)",
                    example: "candidate@privaterelay.appleid.com",
                  },
                  first_name: {
                    type: "string",
                    description: "Optional first name provided by Apple native client on first login",
                    example: "Priya",
                  },
                  last_name: {
                    type: "string",
                    description: "Optional last name provided by Apple native client on first login",
                    example: "Sharma",
                  },
                  full_name: {
                    type: "string",
                    description: "Optional full name provided by Apple native client on first login",
                    example: "Priya Sharma",
                  },
                },
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Apple authentication successful, session token issued",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/ApiSuccessResponse",
                },
              },
            },
          },
          "400": {
            description: "Malformed payload, auth error, or email required on initial registration",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/ApiErrorResponse",
                },
              },
            },
          },
          "401": {
            description: "Invalid, expired, forged, or issuer-mismatched Apple identity token",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/ApiErrorResponse",
                },
              },
            },
          },
          "403": {
            description: "Unverified Apple email, deactivated/blocked account, or soft-deleted candidate",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/ApiErrorResponse",
                },
              },
            },
          },
          "409": {
            description: "Apple account is already linked to another candidate",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/ApiErrorResponse",
                },
              },
            },
          },
          "429": {
            description: "General API rate limit exceeded (60 requests per minute)",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/ApiErrorResponse",
                },
              },
            },
          },
          "503": {
            description: "Apple OAuth client IDs are not configured on server",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/ApiErrorResponse",
                },
              },
            },
          },
        },
      },
    },
    "/me": {
      get: {
        tags: ["Candidate Identity"],
        summary: "Get Authenticated Candidate Identity",
        description:
          "Retrieves authenticated candidate user details and profile data using a valid bearer session token.",
        security: [
          {
            bearerAuth: [],
          },
        ],
        responses: {
          "200": {
            description:
              "Candidate profile and identity retrieved successfully",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/ApiSuccessResponse",
                },
              },
            },
          },
          "401": {
            description:
              "Missing, malformed, expired, or revoked bearer session token",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/ApiErrorResponse",
                },
              },
            },
          },
          "404": {
            description: "Candidate record not found",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/ApiErrorResponse",
                },
              },
            },
          },
          "429": {
            description: "Rate limit exceeded (60 requests per minute)",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/ApiErrorResponse",
                },
              },
            },
          },
        },
      },
      delete: {
        tags: ["Authentication"],
        summary: "Delete Candidate Account",
        description:
          "Soft-deletes the authenticated candidate account, revokes all active session tokens immediately, removes candidate resume, and schedules permanent deletion in 30 days.",
        security: [
          {
            bearerAuth: [],
          },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["confirm"],
                properties: {
                  confirm: {
                    type: "boolean",
                    enum: [true],
                    description:
                      "Explicit confirmation flag required to initiate deletion",
                    example: true,
                  },
                },
              },
            },
          },
        },
        responses: {
          "200": {
            description:
              "Account scheduled for deletion and sessions revoked",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/ApiSuccessResponse",
                },
                example: {
                  data: {
                    deleted: true,
                    deletion_scheduled_at: "2026-12-20T18:30:00.000Z",
                  },
                  meta: {},
                  message:
                    "Account has been scheduled for permanent deletion in 30 days. All active sessions have been revoked.",
                },
              },
            },
          },
          "400": {
            description: "Missing or invalid confirmation payload",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/ApiErrorResponse",
                },
              },
            },
          },
          "401": {
            description:
              "Missing, malformed, expired, or already revoked bearer session token",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/ApiErrorResponse",
                },
              },
            },
          },
          "403": {
            description: "Account blocked or deactivated",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/ApiErrorResponse",
                },
              },
            },
          },
          "429": {
            description: "Rate limit exceeded (60 requests per minute)",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/ApiErrorResponse",
                },
              },
            },
          },
        },
      },
    },
    "/auth/logout": {
      post: {
        tags: ["Authentication"],
        summary: "Logout Current Session",
        description:
          "Revokes the active bearer session token for the current device.",
        security: [{ bearerAuth: [] }],
        responses: {
          "200": {
            description: "Session revoked successfully",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/ApiSuccessResponse",
                },
                example: {
                  data: {
                    success: true,
                  },
                  meta: {},
                  message: "Logged out successfully",
                },
              },
            },
          },
          "401": {
            description:
              "Missing, malformed, expired, or already revoked bearer session token",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/ApiErrorResponse",
                },
              },
            },
          },
          "403": {
            description: "Account blocked or deactivated",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/ApiErrorResponse",
                },
              },
            },
          },
          "429": {
            description: "Rate limit exceeded (60 requests per minute)",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/ApiErrorResponse",
                },
              },
            },
          },
        },
      },
    },
    "/auth/logout-all": {
      post: {
        tags: ["Authentication"],
        summary: "Logout All Devices",
        description:
          "Revokes all active bearer session tokens for the candidate across all devices.",
        security: [{ bearerAuth: [] }],
        responses: {
          "200": {
            description: "All candidate sessions revoked successfully",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/ApiSuccessResponse",
                },
                example: {
                  data: {
                    success: true,
                    revoked_count: 2,
                  },
                  meta: {},
                  message: "All sessions have been revoked successfully",
                },
              },
            },
          },
          "401": {
            description:
              "Missing, malformed, expired, or already revoked bearer session token",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/ApiErrorResponse",
                },
              },
            },
          },
          "403": {
            description: "Account blocked or deactivated",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/ApiErrorResponse",
                },
              },
            },
          },
          "429": {
            description: "Rate limit exceeded (60 requests per minute)",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/ApiErrorResponse",
                },
              },
            },
          },
        },
      },
    },
    "/internal/cron/purge-expired-accounts": {
      post: {
        tags: ["Internal"],
        summary: "Purge Expired Soft-Deleted Accounts",
        description:
          "Scheduled maintenance routine permanently purging accounts whose 30-day deletion window has elapsed. Protected by CRON_SECRET.",
        security: [
          {
            bearerAuth: [],
          },
        ],
        responses: {
          "200": {
            description: "Purge routine completed successfully",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/ApiSuccessResponse",
                },
              },
            },
          },
          "401": {
            description: "Missing or invalid cron secret",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/ApiErrorResponse",
                },
              },
            },
          },
        },
      },
    },
  },
  components: {
    securitySchemes: {
      bearerAuth: {
        type: "http",
        scheme: "bearer",
        bearerFormat: "hex-token",
        description:
          "64-character hexadecimal session token issued by /auth/email/verify-otp",
      },
    },
    schemas: {
      ApiSuccessResponse: {
        type: "object",
        required: ["data", "meta", "message"],
        properties: {
          data: {
            description: "Response payload",
          },
          meta: {
            type: "object",
            description: "Pagination or additional metadata",
            additionalProperties: true,
          },
          message: {
            type: "string",
            description: "Human-readable response message",
          },
        },
      },
      PaginationMeta: {
        type: "object",
        required: ["current_page", "last_page", "per_page", "total"],
        properties: {
          current_page: {
            type: "integer",
            example: 1,
          },
          last_page: {
            type: "integer",
            example: 10,
          },
          per_page: {
            type: "integer",
            example: 20,
          },
          total: {
            type: "integer",
            example: 200,
          },
        },
      },
      ApiErrorResponse: {
        type: "object",
        required: ["message", "errors"],
        properties: {
          message: {
            type: "string",
            description: "Top-level error description",
          },
          errors: {
            type: "array",
            items: {
              type: "object",
              properties: {
                field: {
                  type: "string",
                  description:
                    "Name of the invalid request field if applicable",
                },
                code: {
                  type: "string",
                  description:
                    "Standard machine-readable error code if applicable",
                },
                message: {
                  type: "string",
                  description: "Specific error message",
                },
              },
              required: ["message"],
            },
          },
        },
      },
    },
  },
} as const;
