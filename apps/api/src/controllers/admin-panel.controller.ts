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
}

export const adminPanelController = new AdminPanelController();
