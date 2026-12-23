
import express from "express";
import type { Express, RequestHandler } from "express";
import crypto from "node:crypto";
import { createRequire } from "node:module";
import { validateEnv } from "./config/env.js";
import { sendError } from "./utils/api-response.js";
import { errorHandler } from "./middleware/error.middleware.js";
import { resolveCandidateSession } from "./middleware/auth.middleware.js";
import { recordUserActivity } from "./middleware/user-activity.middleware.js";
import { createCandidateCookieOriginGuard } from "./middleware/candidate-cookie-origin.middleware.js";
import {
  generalApiLimiter,
  validateRateLimitSecret,
} from "./middleware/rate-limit.middleware.js";
import cors from "cors";
import cookieParser from "cookie-parser";
import { pinoHttp } from "pino-http";
import swaggerUi from "swagger-ui-express";
import { openApiDocument } from "./config/openapi.js";
import dotenv from "dotenv";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";

// Load Helmet through CommonJS to avoid Vercel TypeScript
// conditional-export resolution issues with Helmet 8.
const require = createRequire(import.meta.url);
const helmet = require("helmet") as () => RequestHandler;

dotenv.config({
  path: fileURLToPath(new URL("../.env", import.meta.url)),
});

// Validate critical environment configurations at module startup outside test environments
if (process.env.NODE_ENV !== "test") {
  validateEnv();
  validateRateLimitSecret();
}

const { logger } = await import("./utils/logger.js");
const { connectDatabase } = await import("./config/database.js");
await import("./models/index.js");

export const app: Express = express();

// Single-hop reverse proxy trust configuration.
// Vercel Edge sits as a single reverse proxy in front of serverless function executions.
app.set("trust proxy", 1);

const { apiV1Router } = await import("./routes/index.js");
const { startBgWorker } = await import("./services/background/bg-worker.js");

// 1. Security headers
app.use(helmet());
app.use(cookieParser());

// 2. Structured request logging with request correlation and health-check filtering
app.use(
  pinoHttp({
    logger,
    genReqId: (req, res) => {
      const incomingId = req.headers["x-request-id"];
      const id =
        typeof incomingId === "string" && incomingId.trim().length > 0
          ? incomingId.trim()
          : crypto.randomUUID().slice(0, 8);
      res.setHeader("X-Request-Id", id);
      return id;
    },
    autoLogging: {
      ignore: (req) => {
        const url = req.url || "";
        return (
          url === "/health" ||
          url === "/health/live" ||
          url === "/health/ready" ||
          url.startsWith("/health/")
        );
      },
    },
    customProps: (req) => ({
      context: "API",
      reqId: req.id,
    }),
    customLogLevel: (_req, res, err) => {
      if (res.statusCode >= 500 || err) return "error";
      if (res.statusCode >= 400) return "warn";
      return "info";
    },
    customSuccessMessage: (req, res, responseTime) =>
      `${req.method} ${req.url} ${res.statusCode} in ${responseTime}ms`,
    customErrorMessage: (req, res, err) =>
      `${req.method} ${req.url} ${res.statusCode} - ${err.message}`,
    customAttributeKeys: {
      req: "req",
      res: "res",
      err: "err",
      responseTime: "durationMs",
    },
    serializers: {
      req: (req) => ({
        id: req.id,
        method: req.method,
        url: req.url,
      }),
      res: (res) => ({
        statusCode: res.statusCode,
      }),
    },
  }),
);

// 3. CORS configuration supporting multiple origins
const rawOrigins = process.env.WEB_ORIGIN || "http://localhost:3000";
const allowedOrigins = rawOrigins
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

// 3a. CORS configuration
app.use(
  cors({
    origin: (origin, callback) => {
      if (
        !origin ||
        allowedOrigins.includes(origin) ||
        process.env.NODE_ENV !== "production"
      ) {
        callback(null, true);
      } else {
        callback(new Error(`Origin ${origin} not allowed by CORS`));
      }
    },
    credentials: true,
  }),
);

// 4. Request body parsing
app.use(express.json({ limit: "1mb" }));

// 5. OpenAPI / Swagger Documentation
app.use(
  "/api/docs",
  swaggerUi.serve,
  swaggerUi.setup(openApiDocument, {
    swaggerOptions: {
      persistAuthorization: true,
      displayRequestDuration: true,
      docExpansion: "list",
      filter: true,
    },
    customSiteTitle: "Job Setu API Documentation",
  }),
);

// 6. Infrastructure Health Checks
app.get(["/health", "/health/live"], (_req, res) => {
  res.status(200).json({
    status: "ok",
    message: "Job Setu API process is alive",
    timestamp: new Date().toISOString(),
  });
});

// 6b. Readiness check
app.get("/health/ready", async (_req, res) => {
  if (mongoose.connection.readyState !== 1) {
    try {
      await connectDatabase();
    } catch {
      // Connection failure is logged inside connectDatabase.
    }
  }

  const isDbReady = mongoose.connection.readyState === 1;
  const dbStatus = isDbReady
    ? "connected"
    : mongoose.connection.readyState === 2
      ? "connecting"
      : "disconnected";

  if (!isDbReady) {
    res.status(503).json({
      status: "degraded",
      message: "Database connection not ready",
      timestamp: new Date().toISOString(),
      database: dbStatus,
    });
    return;
  }

  res.status(200).json({
    status: "ok",
    message: "Job Setu API is ready to accept traffic",
    timestamp: new Date().toISOString(),
    database: dbStatus,
  });
});

/**
 * Middleware ensuring an active MongoDB connection before
 * database-dependent operations.
 */
export const ensureDatabaseConnected: RequestHandler = async (
  _req,
  res,
  next,
) => {
  if (mongoose.connection.readyState === 1) {
    return next();
  }

  try {
    await connectDatabase();
    next();
  } catch (error) {
    logger.error(
      {
        context: "DATABASE",
        err: error instanceof Error ? error.message : String(error),
      },
      "Failed to establish database connection for incoming request",
    );

    sendError(
      res,
      "Database service is temporarily unavailable. Please try again shortly.",
      [],
      503,
    );
  }
};

// 7. Versioned API routes
app.use(
  "/api/v1",
  ensureDatabaseConnected,
  createCandidateCookieOriginGuard(allowedOrigins),
  resolveCandidateSession,
  generalApiLimiter,
  recordUserActivity,
  apiV1Router,
);

// 8. 404 Route Not Found
app.use((_req, res) => {
  sendError(res, "Route not found", [], 404);
});

// 9. Centralized Error Handler
app.use(errorHandler);

const PORT = Number(process.env.PORT || 5000);

export async function startServer(): Promise<void> {
  validateEnv();
  validateRateLimitSecret();
  await connectDatabase();

  // Serverless hosts use /internal/cron/process-bg-jobs instead of a long-running poller
  if (!process.env.VERCEL) startBgWorker();

  const server = app.listen(PORT, () => {
    logger.info(
      { context: "SERVER", port: PORT },
      `Job Setu API running on port ${PORT}`,
    );
  });

  const gracefulShutdown = async (signal: string) => {
    logger.info(
      { context: "SERVER", signal },
      `Received ${signal}. Starting graceful shutdown...`,
    );

    server.close(async () => {
      logger.info({ context: "SERVER" }, "HTTP server closed.");

      if (mongoose.connection.readyState !== 0) {
        await mongoose.disconnect();
        logger.info({ context: "DATABASE" }, "Database connection closed.");
      }

      process.exit(0);
    });

    setTimeout(() => {
      logger.error(
        { context: "SERVER" },
        "Forced shutdown after timeout.",
      );
      process.exit(1);
    }, 10000).unref();
  };

  process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
  process.on("SIGINT", () => gracefulShutdown("SIGINT"));
}

if (!process.env.VERCEL && process.env.NODE_ENV !== "test") {
  startServer().catch((error: unknown) => {
    logger.fatal(
      { context: "SERVER", err: error },
      "Failed to start Job Setu API",
    );
    process.exit(1);
  });
}

export default app;
