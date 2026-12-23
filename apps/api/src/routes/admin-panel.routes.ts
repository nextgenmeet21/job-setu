import { Router } from "express";
import type { RequestHandler, Router as ExpressRouter } from "express";
import { z } from "zod";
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
  const roleMiddleware =
    dependencies.roleMiddleware ?? requireAdminRole("super_admin", "editor");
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
  router.post(
    "/admin/candidates",
    ...protectedMiddlewares,
    validate({
      body: z.object({
        name: z.string().trim().min(2).max(120),
        email: z.email().max(180),
        phone: z.string().trim().max(25).nullable().optional(),
        domicile_state_id: z.string().trim().nullable().optional(),
        category_id: z.string().trim().nullable().optional(),
        gender: z.enum(["male", "female", "other"]).nullable().optional(),
        status: z.enum(["active", "blocked"]).default("active"),
      }),
    }),
    controller.createCandidate,
  );
  router.put(
    "/admin/candidates/:id",
    ...protectedMiddlewares,
    validate({
      params: adminIdParamSchema,
      body: z.object({
        name: z.string().trim().min(2).max(120),
        email: z.email().max(180),
        phone: z.string().trim().max(25).nullable().optional(),
        domicile_state_id: z.string().trim().nullable().optional(),
        category_id: z.string().trim().nullable().optional(),
        gender: z.enum(["male", "female", "other"]).nullable().optional(),
        status: z.enum(["active", "blocked"]).default("active"),
      }),
    }),
    controller.updateCandidate,
  );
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

  // Notifications Broadcast & History (AD6)
  router.get("/admin/notifications", ...protectedMiddlewares, controller.listNotifications);
  router.post(
    "/admin/notifications",
    ...protectedMiddlewares,
    validate({
      body: z.object({
        title: z.string().trim().min(2).max(160),
        message: z.string().trim().min(2).max(2000),
        channels: z.array(z.enum(["push", "email"])).min(1).max(2),
        audience: z.enum(["all", "filtered"]).default("all"),
        filters: z
          .object({
            state_id: z.string().nullable().optional(),
            degree_id: z.string().nullable().optional(),
            job_role_id: z.string().nullable().optional(),
          })
          .nullable()
          .optional(),
        setting_type: z
          .enum(["job_alerts", "deadline_reminders", "announcements", "marketing"])
          .optional(),
      }),
    }),
    controller.createBroadcast,
  );
  router.delete(
    "/admin/notifications/:id",
    ...protectedMiddlewares,
    validate({ params: adminIdParamSchema }),
    controller.deleteNotification,
  );

  // Site Settings & Static Pages (AD8)
  router.get("/admin/settings", ...protectedMiddlewares, controller.getSettings);
  router.put(
    "/admin/settings",
    ...protectedMiddlewares,
    validate({
      body: z.object({
        site_name: z.string().trim().min(2).max(80),
        logo_url: z.string().trim().max(500).default("/job-setu-logo.png"),
        tagline: z.string().trim().max(200),
        support_email: z.email().max(160),
        disclaimer_text: z.string().trim().max(1000),
        social_links: z.object({
          facebook: z.string().trim().max(300).default(""),
          twitter: z.string().trim().max(300).default(""),
          linkedin: z.string().trim().max(300).default(""),
          telegram: z.string().trim().max(300).default(""),
          instagram: z.string().trim().max(300).default(""),
          youtube: z.string().trim().max(300).default(""),
        }),
        pages_copy: z
          .object({
            home: z
              .object({
                hero_badge: z.string().trim().max(160).default(""),
                hero_subtitle: z.string().trim().max(500).default(""),
                hero_primary_cta: z.string().trim().max(60).default(""),
                hero_secondary_cta: z.string().trim().max(60).default(""),
                alerts_heading: z.string().trim().max(160).default(""),
                alerts_subtitle: z.string().trim().max(400).default(""),
                cta_heading: z.string().trim().max(160).default(""),
                cta_subtitle: z.string().trim().max(400).default(""),
              })
              .optional(),
            jobs: z
              .object({
                heading: z.string().trim().max(120).default(""),
                subtitle: z.string().trim().max(300).default(""),
              })
              .optional(),
            login: z
              .object({
                badge: z.string().trim().max(120).default(""),
                heading: z.string().trim().max(120).default(""),
                subtitle: z.string().trim().max(240).default(""),
                security_title: z.string().trim().max(120).default(""),
                security_description: z.string().trim().max(300).default(""),
              })
              .optional(),
          })
          .optional(),
      }),
    }),
    controller.updateSettings,
  );
  router.post(
    "/admin/settings/test-email",
    ...protectedMiddlewares,
    validate({ body: z.object({ to: z.email() }) }),
    controller.sendTestEmail,
  );
  router.get("/admin/pages", ...protectedMiddlewares, controller.listPages);
  router.put(
    "/admin/pages/:slug",
    ...protectedMiddlewares,
    validate({
      body: z.object({
        title: z.string().trim().min(2).max(160),
        badge_label: z.string().trim().max(120).nullable().optional(),
        subtitle: z.string().trim().max(300).nullable().optional(),
        content: z.string().max(40000),
        meta_title: z.string().trim().max(180).nullable().optional(),
        meta_description: z.string().trim().max(350).nullable().optional(),
        contact_details: z
          .object({
            email: z.string().trim().max(160).optional(),
            phone: z.string().trim().max(60).optional(),
            address: z.string().trim().max(300).optional(),
            response_time: z.string().trim().max(120).optional(),
          })
          .nullable()
          .optional(),
        status: z.enum(["draft", "published"]).default("published"),
      }),
    }),
    controller.updatePage,
  );
  router.delete(
    "/admin/pages/:slug",
    ...protectedMiddlewares,
    controller.resetPage,
  );

  return router;
}

export const adminPanelRouter: ExpressRouter = createAdminPanelRouter();
