import type { NextFunction, Request, Response } from "express";
import { extractClientIp } from "../middleware/rate-limit.middleware.js";
import {
  AdminPanelError,
  CSV_TEMPLATE_HEADER,
  CSV_TEMPLATE_SAMPLE_ROW,
  adminPanelService,
  type AdminPanelService,
  type AuditContext,
} from "../services/admin/admin-panel.service.js";
import { processNextBgJob } from "../services/background/bg-worker.js";
import { notificationsService } from "../services/notifications/notifications.service.js";
import {
  settingsService,
  STATIC_PAGE_SLUGS,
  type StaticPageSlug,
} from "../services/settings/settings.service.js";
import { profileService } from "../services/profile/index.js";
import type { AuthenticatedAdminRequest } from "../types/express.js";
import {
  sendCreated,
  sendError,
  sendPaginatedSuccess,
  sendSuccess,
} from "../utils/api-response.js";

function getAuditContext(req: Request): AuditContext {
  const authReq = req as AuthenticatedAdminRequest;
  return {
    adminId: authReq.admin._id,
    ip: extractClientIp(req),
    userAgent:
      typeof req.headers["user-agent"] === "string"
        ? req.headers["user-agent"]
        : null,
  };
}

function getBaseApiUrl(req: Request): string {
  const host = req.get("host");
  const protocol = req.protocol || "http";
  return host ? `${protocol}://${host}` : "http://localhost:5000";
}

function handleAdminPanelError(
  error: unknown,
  res: Response,
  next: NextFunction,
): void {
  if (error instanceof AdminPanelError) {
    sendError(
      res,
      error.message,
      error.field
        ? [{ field: error.field, code: "ADMIN_PANEL_ERROR", message: error.message }]
        : [],
      error.statusCode,
    );
    return;
  }
  next(error);
}

export class AdminPanelController {
  constructor(private readonly service: AdminPanelService = adminPanelService) {}

  public getDashboard = async (
    _req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const data = await this.service.getDashboardStats();
      sendSuccess(res, { data, message: "Admin dashboard metrics loaded." }, 200);
    } catch (error) {
      handleAdminPanelError(error, res, next);
    }
  };

  public listOrganisations = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const result = await this.service.listOrganisations(
        req.query as unknown as Parameters<AdminPanelService["listOrganisations"]>[0],
      );
      sendPaginatedSuccess(
        res,
        result.items,
        result.meta,
        "Organisations fetched.",
      );
    } catch (error) {
      handleAdminPanelError(error, res, next);
    }
  };

  public createOrganisation = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const data = await this.service.createOrganisation(
        req.body,
        getAuditContext(req),
      );
      sendCreated(res, { data, message: "Organisation created successfully." });
    } catch (error) {
      handleAdminPanelError(error, res, next);
    }
  };

  public updateOrganisation = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const data = await this.service.updateOrganisation(
        String(req.params.id),
        req.body,
        getAuditContext(req),
      );
      sendSuccess(
        res,
        { data, message: "Organisation updated successfully." },
        200,
      );
    } catch (error) {
      handleAdminPanelError(error, res, next);
    }
  };

  public deleteOrganisation = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const data = await this.service.deleteOrganisation(
        String(req.params.id),
        getAuditContext(req),
      );
      sendSuccess(
        res,
        { data, message: "Organisation removed successfully." },
        200,
      );
    } catch (error) {
      handleAdminPanelError(error, res, next);
    }
  };

  public listJobs = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const result = await this.service.listJobs(
        req.query as unknown as Parameters<AdminPanelService["listJobs"]>[0],
      );
      sendPaginatedSuccess(res, result.items, result.meta, "Jobs fetched.");
    } catch (error) {
      handleAdminPanelError(error, res, next);
    }
  };

  public getJob = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const data = await this.service.getHydratedJob(String(req.params.id));
      sendSuccess(res, { data, message: "Job details fetched." }, 200);
    } catch (error) {
      handleAdminPanelError(error, res, next);
    }
  };

  public createJob = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const data = await this.service.createJob(req.body, getAuditContext(req));
      sendCreated(res, { data, message: "Job created successfully." });
    } catch (error) {
      handleAdminPanelError(error, res, next);
    }
  };

  public updateJob = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const data = await this.service.updateJob(
        String(req.params.id),
        req.body,
        getAuditContext(req),
      );
      sendSuccess(res, { data, message: "Job updated successfully." }, 200);
    } catch (error) {
      handleAdminPanelError(error, res, next);
    }
  };

  public patchJobStatus = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const data = await this.service.updateJobStatus(
        String(req.params.id),
        req.body,
        getAuditContext(req),
      );
      sendSuccess(res, { data, message: "Job status updated." }, 200);
    } catch (error) {
      handleAdminPanelError(error, res, next);
    }
  };

  public bulkJobAction = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const data = await this.service.bulkJobAction(req.body.ids, req.body.action, getAuditContext(req));
      sendSuccess(res, { data, message: `${data.done} job(s) updated.` }, 200);
    } catch (error) {
      next(error);
    }
  };

  public getJobActivity = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const page = Math.max(1, Number.parseInt(String(req.query.page ?? "1"), 10) || 1);
      const { items, meta } = await this.service.getJobActivity(String(req.params.id), page);
      sendSuccess(res, { data: items, meta, message: "Job activity fetched." }, 200);
    } catch (error) {
      handleAdminPanelError(error, res, next);
    }
  };

  public exportJob = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { filename, csv } = await this.service.exportJobCsv(String(req.params.id));
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
      res.status(200).send(`\uFEFF${csv}`);
    } catch (error) {
      handleAdminPanelError(error, res, next);
    }
  };

  public duplicateJob = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const data = await this.service.duplicateJob(
        String(req.params.id),
        getAuditContext(req),
      );
      sendCreated(res, { data, message: "Job duplicated as draft." });
    } catch (error) {
      handleAdminPanelError(error, res, next);
    }
  };

  public deleteJob = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const data = await this.service.deleteJob(
        String(req.params.id),
        getAuditContext(req),
      );
      sendSuccess(res, { data, message: "Job deleted." }, 200);
    } catch (error) {
      handleAdminPanelError(error, res, next);
    }
  };

  public downloadCsvTemplate = async (
    _req: Request,
    res: Response,
  ): Promise<void> => {
    const csv = `${CSV_TEMPLATE_HEADER}\n${CSV_TEMPLATE_SAMPLE_ROW}\n`;
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="job-setu-import-template.csv"',
    );
    res.status(200).send(csv);
  };

  public importCsv = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const data = req.body.preview
        ? await this.service.processCsvImport(req.body, getAuditContext(req))
        : await this.service.queueCsvImport(req.body, getAuditContext(req));
      sendSuccess(
        res,
        {
          data,
          message: req.body.preview
            ? "CSV preview validated."
            : "CSV import queued.",
        },
        req.body.preview ? 200 : 202,
      );
    } catch (error) {
      handleAdminPanelError(error, res, next);
    }
  };

  public listCsvImports = async (
    _req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const items = await this.service.listCsvImports();
      sendSuccess(res, { data: { items }, message: "CSV import history fetched." }, 200);
    } catch (error) {
      handleAdminPanelError(error, res, next);
    }
  };

  public getCsvImport = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      // Serverless has no background worker: run the queued job while the admin polls
      if (process.env.VERCEL) await processNextBgJob();
      const data = await this.service.getCsvImport(String(req.params.id));
      sendSuccess(res, { data, message: "CSV import fetched." }, 200);
    } catch (error) {
      handleAdminPanelError(error, res, next);
    }
  };

  public downloadCsvImportErrors = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const csv = await this.service.getCsvImportErrorReport(String(req.params.id));
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", 'attachment; filename="failed-rows.csv"');
      res.status(200).send(`\uFEFF${csv}`);
    } catch (error) {
      handleAdminPanelError(error, res, next);
    }
  };

  public getCandidateDetail = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const data = await this.service.getCandidateDetail(String(req.params.id));
      sendSuccess(res, { data, message: "Candidate profile fetched." }, 200);
    } catch (error) {
      handleAdminPanelError(error, res, next);
    }
  };

  public listCandidates = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const result = await this.service.listCandidates(
        req.query as unknown as Parameters<AdminPanelService["listCandidates"]>[0],
      );
      sendPaginatedSuccess(
        res,
        result.items,
        result.meta,
        "Candidates fetched.",
      );
    } catch (error) {
      handleAdminPanelError(error, res, next);
    }
  };

  public updateCandidateStatus = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const data = await this.service.updateCandidateStatus(
        String(req.params.id),
        req.body.status,
        getAuditContext(req),
      );
      sendSuccess(res, { data, message: "Candidate status updated." }, 200);
    } catch (error) {
      handleAdminPanelError(error, res, next);
    }
  };

  public deleteCandidate = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const data = await this.service.deleteCandidate(
        String(req.params.id),
        getAuditContext(req),
      );
      sendSuccess(res, { data, message: "Candidate deleted." }, 200);
    } catch (error) {
      handleAdminPanelError(error, res, next);
    }
  };

  public exportCandidates = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const csv = await this.service.exportCandidatesCsv(
        req.query as unknown as Parameters<AdminPanelService["exportCandidatesCsv"]>[0],
      );
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", 'attachment; filename="candidates.csv"');
      res.status(200).send(`\uFEFF${csv}`);
    } catch (error) {
      handleAdminPanelError(error, res, next);
    }
  };

  public createCandidate = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const data = await this.service.createCandidate(req.body, getAuditContext(req));
      sendCreated(res, { data, message: "Candidate created successfully." });
    } catch (error) {
      handleAdminPanelError(error, res, next);
    }
  };

  public updateCandidate = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const data = await this.service.updateCandidate(
        String(req.params.id),
        req.body,
        getAuditContext(req),
      );
      sendSuccess(res, { data, message: "Candidate updated successfully." }, 200);
    } catch (error) {
      handleAdminPanelError(error, res, next);
    }
  };

  public getCandidateResume = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const data = await profileService.getSignedResumeDownload(
        String(req.params.id),
        getBaseApiUrl(req),
      );
      sendSuccess(
        res,
        { data, message: "Candidate signed resume link generated." },
        200,
      );
    } catch (error) {
      if (
        error &&
        typeof error === "object" &&
        "statusCode" in error &&
        typeof error.statusCode === "number" &&
        error instanceof Error
      ) {
        sendError(res, error.message, [], error.statusCode);
        return;
      }
      handleAdminPanelError(error, res, next);
    }
  };

  public listMasterItems = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const result = await this.service.listMasterItems(
        String(req.params.resource),
        req.query as unknown as Parameters<AdminPanelService["listMasterItems"]>[1],
      );
      sendPaginatedSuccess(res, result.items, result.meta, "Master data fetched.");
    } catch (error) {
      handleAdminPanelError(error, res, next);
    }
  };

  public createMasterItem = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const data = await this.service.createMasterItem(
        String(req.params.resource),
        req.body,
        getAuditContext(req),
      );
      sendCreated(res, { data, message: "Master record created successfully." });
    } catch (error) {
      handleAdminPanelError(error, res, next);
    }
  };

  public updateMasterItem = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      await this.service.updateMasterItem(
        String(req.params.resource),
        String(req.params.id),
        req.body,
        getAuditContext(req),
      );
      sendSuccess(res, { data: { ok: true }, message: "Master record updated." }, 200);
    } catch (error) {
      handleAdminPanelError(error, res, next);
    }
  };

  public deleteMasterItem = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      await this.service.deleteMasterItem(
        String(req.params.resource),
        String(req.params.id),
        getAuditContext(req),
      );
      sendSuccess(res, { data: { ok: true }, message: "Master record deleted." }, 200);
    } catch (error) {
      handleAdminPanelError(error, res, next);
    }
  };

  // =========================================================================
  // AD6 Broadcast Notifications
  // =========================================================================
  public listNotifications = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const page = Math.max(1, Number(req.query.page ?? 1));
      const perPage = Math.min(50, Math.max(1, Number(req.query.per_page ?? 20)));
      const result = await notificationsService.listBroadcasts(page, perPage);
      sendPaginatedSuccess(
        res,
        result.items,
        result.meta,
        "Broadcast history fetched.",
        { today_summary: result.today_summary },
      );
    } catch (error) {
      handleAdminPanelError(error, res, next);
    }
  };

  public createBroadcast = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const authReq = req as AuthenticatedAdminRequest;
      const data = await notificationsService.createAndQueueBroadcast(
        authReq.admin._id,
        req.body,
      );
      if (process.env.VERCEL) {
        await processNextBgJob();
      }
      sendCreated(res, {
        data,
        message: "Broadcast queued for background delivery.",
      });
    } catch (error) {
      handleAdminPanelError(error, res, next);
    }
  };

  public deleteNotification = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const authReq = req as AuthenticatedAdminRequest;
      const data = await notificationsService.deleteBroadcast(
        authReq.admin._id,
        String(req.params.id),
      );
      sendSuccess(res, { data, message: "Broadcast deleted." }, 200);
    } catch (error) {
      if (error instanceof Error && error.message === "Broadcast not found.") {
        sendError(res, error.message, [], 404);
        return;
      }
      handleAdminPanelError(error, res, next);
    }
  };

  // =========================================================================
  // AD8 Site Settings & Static Pages
  // =========================================================================
  public getSettings = async (
    _req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const data = await settingsService.getPublicConfig();
      sendSuccess(res, { data, message: "Settings fetched." }, 200);
    } catch (error) {
      handleAdminPanelError(error, res, next);
    }
  };

  public updateSettings = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const authReq = req as AuthenticatedAdminRequest;
      const data = await settingsService.updateAdminSettings(
        authReq.admin._id,
        req.body,
      );
      sendSuccess(res, { data, message: "Site settings updated." }, 200);
    } catch (error) {
      handleAdminPanelError(error, res, next);
    }
  };

  public sendTestEmail = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const authReq = req as AuthenticatedAdminRequest;
      const { to } = req.body as { to: string };
      const data = await settingsService.sendSmtpTestEmail(authReq.admin._id, to);
      sendSuccess(res, { data, message: `Test email sent to ${to}.` }, 200);
    } catch (error) {
      handleAdminPanelError(error, res, next);
    }
  };

  public listPages = async (
    _req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const items = await settingsService.listAdminPages();
      sendSuccess(res, { data: { items }, message: "Static pages fetched." }, 200);
    } catch (error) {
      handleAdminPanelError(error, res, next);
    }
  };

  public updatePage = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const slug = String(req.params.slug).toLowerCase() as StaticPageSlug;
      if (!STATIC_PAGE_SLUGS.includes(slug)) {
        sendError(res, "Invalid static page slug.", [], 404);
        return;
      }
      const authReq = req as AuthenticatedAdminRequest;
      const data = await settingsService.updateAdminPage(
        authReq.admin._id,
        slug,
        req.body,
      );
      sendSuccess(res, { data, message: `Static page "/${slug}" updated.` }, 200);
    } catch (error) {
      handleAdminPanelError(error, res, next);
    }
  };

  public resetPage = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const slug = String(req.params.slug).toLowerCase() as StaticPageSlug;
      if (!STATIC_PAGE_SLUGS.includes(slug)) {
        sendError(res, "Invalid static page slug.", [], 404);
        return;
      }
      const authReq = req as AuthenticatedAdminRequest;
      const data = await settingsService.resetAdminPage(authReq.admin._id, slug);
      sendSuccess(res, { data, message: `Static page "/${slug}" reset to default.` }, 200);
    } catch (error) {
      handleAdminPanelError(error, res, next);
    }
  };

  public regenerateSitemap = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const authReq = req as AuthenticatedAdminRequest;
      const data = await settingsService.regenerateSitemap(authReq.admin._id);
      sendSuccess(res, { data, message: "Sitemap cache regenerated." }, 200);
    } catch (error) {
      handleAdminPanelError(error, res, next);
    }
  };

  public getAdPlacements = async (
    _req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const items = await settingsService.getAdPlacements();
      sendSuccess(res, { data: { items }, message: "Ad placements fetched." }, 200);
    } catch (error) {
      handleAdminPanelError(error, res, next);
    }
  };

  public updateAdPlacements = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const authReq = req as AuthenticatedAdminRequest;
      const items = await settingsService.updateAdPlacements(
        authReq.admin._id,
        req.body.items,
      );
      sendSuccess(res, { data: { items }, message: "Ad placements updated." }, 200);
    } catch (error) {
      handleAdminPanelError(error, res, next);
    }
  };

  public createAdPlacement = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const authReq = req as AuthenticatedAdminRequest;
      const item = await settingsService.createAdPlacement(
        authReq.admin._id,
        req.body,
      );
      sendCreated(res, { data: item, message: "Ad placement created." });
    } catch (error) {
      handleAdminPanelError(error, res, next);
    }
  };

  public updateAdPlacementById = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const authReq = req as AuthenticatedAdminRequest;
      const item = await settingsService.updateAdPlacementById(
        authReq.admin._id,
        String(req.params.id),
        req.body,
      );
      sendSuccess(res, { data: item, message: "Ad placement updated." }, 200);
    } catch (error) {
      handleAdminPanelError(error, res, next);
    }
  };

  public deleteAdPlacementById = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const authReq = req as AuthenticatedAdminRequest;
      const result = await settingsService.deleteAdPlacementById(
        authReq.admin._id,
        String(req.params.id),
      );
      sendSuccess(res, { data: result, message: "Ad placement deleted." }, 200);
    } catch (error) {
      handleAdminPanelError(error, res, next);
    }
  };
}

export const adminPanelController = new AdminPanelController();
