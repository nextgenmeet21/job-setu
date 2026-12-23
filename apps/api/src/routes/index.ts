import { Router } from "express";
import type { Router as ExpressRouter } from "express";
import { authRouter } from "./auth.routes.js";
import { adminAuthRouter } from "./admin-auth.routes.js";
import { adminPanelRouter } from "./admin-panel.routes.js";
import { adminUsersRouter } from "./admin-users.routes.js";
import { internalRouter } from "./internal.routes.js";
import { jobsRouter } from "./jobs.routes.js";
import { jobAlertsRouter } from "./job-alerts.routes.js";
import { lookupsRouter } from "./lookups.routes.js";
import { notificationsRouter } from "./notifications.routes.js";
import { profileRouter } from "./profile.routes.js";
import { settingsRouter } from "./settings.routes.js";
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
// Mounts POST /auth/email/request-otp, POST /auth/email/verify-otp, and GET /me under /api/v1
apiV1Router.use(authRouter);

// Super Admin Authentication & Administration Routes
// Mounts POST /admin/auth/login, POST /admin/auth/logout, GET /admin/profile, etc. under /api/v1
apiV1Router.use(adminAuthRouter);
apiV1Router.use(adminPanelRouter);
apiV1Router.use(adminUsersRouter);

// Internal Administrative & Scheduled Tasks
apiV1Router.use(internalRouter);

// Master Lookups, Public Jobs, Matching & Candidate Onboarding/Profile Routes
apiV1Router.use(lookupsRouter);
apiV1Router.use(jobsRouter);
apiV1Router.use(jobAlertsRouter);
apiV1Router.use(profileRouter);
apiV1Router.use(notificationsRouter);
apiV1Router.use(settingsRouter);

export * from "./auth.routes.js";
export * from "./admin-auth.routes.js";
export * from "./admin-panel.routes.js";
export * from "./admin-users.routes.js";
export * from "./internal.routes.js";
export * from "./jobs.routes.js";
export * from "./lookups.routes.js";
export * from "./notifications.routes.js";
export * from "./profile.routes.js";
export * from "./settings.routes.js";
