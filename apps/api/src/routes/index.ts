import { Router } from "express";
import type { Router as ExpressRouter } from "express";

export const apiV1Router: ExpressRouter = Router();

apiV1Router.get("/", (_req, res) => {
  res.status(200).json({
    data: {
      version: "v1",
      status: "active",
    },
    meta: {},
    message: "Job Setu API v1 is running",
  });
});
