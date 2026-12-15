import { Router } from "express";
import type { Router as ExpressRouter } from "express";
import { lookupsController } from "../controllers/lookups.controller.js";

export function createLookupsRouter(): ExpressRouter {
  const router: ExpressRouter = Router();
  router.get("/lookups", lookupsController.getLookups);
  return router;
}

export const lookupsRouter: ExpressRouter = createLookupsRouter();
