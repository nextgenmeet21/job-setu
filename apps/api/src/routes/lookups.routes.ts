import { Router } from "express";
import type { Router as ExpressRouter } from "express";
import {
  getOrganisation,
  getOrganisations,
  getStates,
  lookupsController,
} from "../controllers/lookups.controller.js";

export function createLookupsRouter(): ExpressRouter {
  const router: ExpressRouter = Router();
  router.get("/lookups", lookupsController.getLookups);
  router.get("/states", getStates);
  router.get("/organisations", getOrganisations);
  router.get("/organisations/:slug", getOrganisation);
  return router;
}

export const lookupsRouter: ExpressRouter = createLookupsRouter();
