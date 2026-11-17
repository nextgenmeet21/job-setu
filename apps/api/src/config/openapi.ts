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
                    version: "v1",
                    status: "active",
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
  },
  components: {
    securitySchemes: {
      bearerAuth: {
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT",
      },
    },
    schemas: {
      ApiSuccessResponse: {
        type: "object",
        required: ["data", "meta", "message"],
        properties: {
          data: {},
          meta: {
            type: "object",
            additionalProperties: true,
          },
          message: {
            type: "string",
          },
        },
      },
      ApiErrorResponse: {
        type: "object",
        required: ["message", "errors"],
        properties: {
          message: {
            type: "string",
          },
          errors: {
            type: "array",
            items: {
              type: "object",
              properties: {
                field: {
                  type: "string",
                },
                message: {
                  type: "string",
                },
              },
            },
          },
        },
      },
    },
  },
} as const;
