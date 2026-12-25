import { BgJob } from "../../models/bg-job.model.js";
import { Broadcast } from "../../models/broadcast.model.js";
import { CsvImport } from "../../models/csv-import.model.js";
import { AdminPanelService } from "../admin/admin-panel.service.js";
import { recomputeMatchesForJob } from "../jobs/matching.service.js";
import {
  isPushQuietHoursIst,
  notificationsService,
} from "../notifications/notifications.service.js";
import { logger } from "../../utils/logger.js";

const STALE_AFTER_MS = 10 * 60 * 1000;
const HEARTBEAT_MS = 60 * 1000;
const POLL_MS = 5000;

/** A job whose worker died is failed, not retried: re-running a CSV or broadcast can duplicate delivery. */
async function failStaleJobs(): Promise<void> {
  for (;;) {
    const stale = await BgJob.findOneAndUpdate(
      { status: "running", locked_at: { $lt: new Date(Date.now() - STALE_AFTER_MS) } },
      { $set: { status: "failed", error: "Worker stopped before finishing.", payload: null } },
    ).lean();
    if (!stale) return;
    const payload = stale.payload as { import_id?: string; broadcast_id?: string } | null;
    if (payload?.import_id) {
      await CsvImport.updateOne({ _id: payload.import_id }, { $set: { status: "failed" } });
    }
    if (payload?.broadcast_id) {
      await Broadcast.updateOne({ _id: payload.broadcast_id }, { $set: { status: "failed" } });
    }
  }
}

/** Claims and runs the oldest eligible queued job. Returns false when nothing runnable is queued. */
export async function processNextBgJob(
  service: AdminPanelService = new AdminPanelService(),
): Promise<boolean> {
  await failStaleJobs();

  // Hold quiet-hours deferred push deliveries until IST daytime (>= 07:00 IST)
  const claimFilter: Record<string, unknown> = isPushQuietHoursIst()
    ? { status: "queued", type: { $ne: "deferred_push" } }
    : { status: "queued" };

  const job = await BgJob.findOneAndUpdate(
    claimFilter,
    { $set: { status: "running", locked_at: new Date() } },
    { sort: { createdAt: 1 }, returnDocument: "after" },
  ).lean();
  if (!job) return false;

  const heartbeat = setInterval(() => {
    void BgJob.updateOne({ _id: job._id }, { $set: { locked_at: new Date() } }).catch(() => {});
  }, HEARTBEAT_MS);

  try {
    if (job.type === "broadcast_send") {
      await notificationsService.runQueuedBroadcast(
        job.payload as Parameters<typeof notificationsService.runQueuedBroadcast>[0],
      );
    } else if (job.type === "deadline_reminders") {
      await notificationsService.runDeadlineReminders();
    } else if (job.type === "deferred_push") {
      await notificationsService.runDeferredPushBatch(
        job.payload as Parameters<typeof notificationsService.runDeferredPushBatch>[0],
      );
    } else if (job.type === "job_alerts_dispatch") {
      const { job_id } = (job.payload ?? {}) as { job_id?: string };
      if (job_id) await notificationsService.dispatchNewJobAlerts(job_id);
    } else if (job.type === "job_match_recompute") {
      const { job_id } = (job.payload ?? {}) as { job_id?: string };
      if (job_id) await recomputeMatchesForJob(job_id);
    } else {
      await service.runQueuedCsvImport(
        job.payload as Parameters<AdminPanelService["runQueuedCsvImport"]>[0],
      );
    }
    await BgJob.updateOne({ _id: job._id }, { $set: { status: "completed", payload: null } });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    logger.error({ context: "BG_JOBS", err: message }, "Background job failed");
    const payload = job.payload as { broadcast_id?: string } | null;
    if (payload?.broadcast_id) {
      await Broadcast.updateOne({ _id: payload.broadcast_id }, { $set: { status: "failed" } });
    }
    await BgJob.updateOne(
      { _id: job._id },
      { $set: { status: "failed", error: message, payload: null } },
    );
  } finally {
    clearInterval(heartbeat);
  }
  return true;
}

export function startBgWorker(): void {
  let busy = false;
  setInterval(async () => {
    if (busy) return;
    busy = true;
    try {
      while (await processNextBgJob());
    } catch (err) {
      logger.warn(
        { context: "BG_JOBS", err: err instanceof Error ? err.message : String(err) },
        "Background worker poll failed",
      );
    } finally {
      busy = false;
    }
  }, POLL_MS).unref();
}
