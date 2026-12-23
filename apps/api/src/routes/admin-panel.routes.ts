import { Router } from "express";
import type { RequestHandler, Router as ExpressRouter } from "express";
import {
  adminPanelController,
  type AdminPanelController,
} from "../controllers/admin-panel.controller.js";
import {
  authenticateAdmin,
  requireAdminRole,
} from "../middleware/admin-auth.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import {
  adminCandidateStatusSchema,
  adminCandidatesQuerySchema,
  adminCsvImportSchema,
  adminIdParamSchema,
  adminJobBodySchema,
  adminJobBulkSchema,
  adminJobStatusPatchSchema,
  adminJobsQuerySchema,
  adminMasterBodySchema,
  adminMasterIdParamSchema,
  adminMasterQuerySchema,
  adminMasterResourceParamSchema,
  adminOrganisationBodySchema,
  adminOrganisationQuerySchema,
} from "../validators/admin-panel.validator.js";

export interface AdminPanelRouterDependencies {
  controller?: AdminPanelController;
  authMiddleware?: RequestHandler;
  roleMiddleware?: RequestHandler;
}

export function createAdminPanelRouter(
  dependencies: AdminPanelRouterDependencies = {},
): ExpressRouter {
  const router: ExpressRouter = Router();

  const controller = dependencies.controller ?? adminPanelController;
  const authMiddleware = dependencies.authMiddleware ?? authenticateAdmin;
  const roleMiddleware = dependencies.roleMiddleware ?? requireAdminRole("super_admin");
  const protectedMiddlewares: RequestHandler[] = [
    (_req, res, next) => {
      res.setHeader(
        "Cache-Control",
        "no-store, no-cache, must-revalidate, private",
      );
      next();
    },
    authMiddleware,
    roleMiddleware,
  ];

  // Dashboard
  router.get("/admin/dashboard", ...protectedMiddlewares, controller.getDashboard);

  // Organisations CRUD
  router.get(
    "/admin/organisations",
    ...protectedMiddlewares,
    validate({ query: adminOrganisationQuerySchema }),
    controller.listOrganisations,
  );
  router.post(
    "/admin/organisations",
    ...protectedMiddlewares,
    validate({ body: adminOrganisationBodySchema }),
    controller.createOrganisation,
  );
  router.put(
    "/admin/organisations/:id",
    ...protectedMiddlewares,
    validate({ params: adminIdParamSchema, body: adminOrganisationBodySchema }),
    controller.updateOrganisation,
  );
  router.delete(
    "/admin/organisations/:id",
    ...protectedMiddlewares,
    validate({ params: adminIdParamSchema }),
    controller.deleteOrganisation,
  );

  // Jobs CRUD
  router.get(
    "/admin/jobs",
    ...protectedMiddlewares,
    validate({ query: adminJobsQuerySchema }),
    controller.listJobs,
  );
  router.get(
    "/admin/jobs/:id",
    ...protectedMiddlewares,
    validate({ params: adminIdParamSchema }),
    controller.getJob,
  );
  router.post(
    "/admin/jobs/bulk",
    ...protectedMiddlewares,
    validate({ body: adminJobBulkSchema }),
    controller.bulkJobAction,
  );
  router.post(
    "/admin/jobs",
    ...protectedMiddlewares,
    validate({ body: adminJobBodySchema }),
    controller.createJob,
  );
  router.put(
    "/admin/jobs/:id",
    ...protectedMiddlewares,
    validate({ params: adminIdParamSchema, body: adminJobBodySchema }),
    controller.updateJob,
  );
  router.patch(
    "/admin/jobs/:id/status",
    ...protectedMiddlewares,
    validate({ params: adminIdParamSchema, body: adminJobStatusPatchSchema }),
    controller.patchJobStatus,
  );
  router.post(
    "/admin/jobs/:id/duplicate",
    ...protectedMiddlewares,
    validate({ params: adminIdParamSchema }),
    controller.duplicateJob,
  );
  router.delete(
    "/admin/jobs/:id",
    ...protectedMiddlewares,
    validate({ params: adminIdParamSchema }),
    controller.deleteJob,
  );

  // CSV Bulk Import
  router.get(
    "/admin/csv-imports/template",
    ...protectedMiddlewares,
    controller.downloadCsvTemplate,
  );
  router.get(
    "/admin/csv-imports",
    ...protectedMiddlewares,
    controller.listCsvImports,
  );
  router.post(
    "/admin/csv-imports",
    ...protectedMiddlewares,
    validate({ body: adminCsvImportSchema }),
    controller.importCsv,
  );

  router.get("/admin/csv-imports/:id", ...protectedMiddlewares, controller.getCsvImport);
  router.get(
    "/admin/csv-imports/:id/errors",
    ...protectedMiddlewares,
    controller.downloadCsvImportErrors,
  );

  // Candidates Directory
  router.get(
    "/admin/candidates",
    ...protectedMiddlewares,
    validate({ query: adminCandidatesQuerySchema }),
    controller.listCandidates,
  );
  router.get(
    "/admin/candidates/export",
    ...protectedMiddlewares,
    validate({ query: adminCandidatesQuerySchema }),
    controller.exportCandidates,
  );
  router.get("/admin/candidates/:id", ...protectedMiddlewares, controller.getCandidateDetail);
  router.delete(
    "/admin/candidates/:id",
    ...protectedMiddlewares,
    validate({ params: adminIdParamSchema }),
    controller.deleteCandidate,
  );
  router.patch(
    "/admin/candidates/:id/status",
    ...protectedMiddlewares,
    validate({ params: adminIdParamSchema, body: adminCandidateStatusSchema }),
    controller.updateCandidateStatus,
  );
  router.get(
    "/admin/candidates/:id/resume",
    ...protectedMiddlewares,
    validate({ params: adminIdParamSchema }),
    controller.getCandidateResume,
  );

  // Master Data CRUD (skills, certifications, job roles, states, cities,
  // categories, qualification levels, degrees, specialisations, org types)
  router.get(
    "/admin/master/:resource",
    ...protectedMiddlewares,
    validate({
      params: adminMasterResourceParamSchema,
      query: adminMasterQuerySchema,
    }),
    controller.listMasterItems,
  );
  router.post(
    "/admin/master/:resource",
    ...protectedMiddlewares,
    validate({ params: adminMasterResourceParamSchema, body: adminMasterBodySchema }),
    controller.createMasterItem,
  );
  router.put(
    "/admin/master/:resource/:id",
    ...protectedMiddlewares,
    validate({
      params: adminMasterIdParamSchema,
      body: adminMasterBodySchema,
    }),
    controller.updateMasterItem,
  );
  router.delete(
    "/admin/master/:resource/:id",
    ...protectedMiddlewares,
    validate({ params: adminMasterIdParamSchema }),
    controller.deleteMasterItem,
  );

  return router;
}

export const adminPanelRouter: ExpressRouter = createAdminPanelRouter();
