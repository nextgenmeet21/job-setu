import { Router } from "express";
import type { Router as ExpressRouter } from "express";
import { authRouter } from "./auth.routes.js";
import { internalRouter } from "./internal.routes.js";
import { sendSuccess } from "../utils/api-response.js";

export const apiV1Router: ExpressRouter = Router();

// API Root info
apiV1Router.get("/", (_req, res) => {
  sendSuccess(
    res,
    {
      data: {
        name: "Job Setu API",
        version: "v1",
      },
      message: "Job Setu API v1 is running",
    },
    200,
  );
});

// Candidate Authentication & Identity Routes
// Mounts POST /auth/email/send-otp, POST /auth/email/verify-otp, and GET /me under /api/v1
apiV1Router.use(authRouter);

// Internal Administrative & Scheduled Tasks
apiV1Router.use(internalRouter);

export * from "./auth.routes.js";
export * from "./internal.routes.js";
