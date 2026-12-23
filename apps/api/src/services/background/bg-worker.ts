import { BgJob } from "../../models/bg-job.model.js";
import { CsvImport } from "../../models/csv-import.model.js";
import { AdminPanelService } from "../admin/admin-panel.service.js";
import { logger } from "../../utils/logger.js";

const STALE_AFTER_MS = 10 * 60 * 1000;
const HEARTBEAT_MS = 60 * 1000;
const POLL_MS = 5000;

/** A job whose worker died is failed, not retried: re-running a CSV can duplicate rows. */
async function failStaleJobs(): Promise<void> {
  for (;;) {
    const stale = await BgJob.findOneAndUpdate(
      { status: "running", locked_at: { $lt: new Date(Date.now() - STALE_AFTER_MS) } },
      { $set: { status: "failed", error: "Worker stopped before finishing.", payload: null } },
    ).lean();
    if (!stale) return;
    const importId = (stale.payload as { import_id?: string } | null)?.import_id;
    if (importId) await CsvImport.updateOne({ _id: importId }, { $set: { status: "failed" } });
  }
}

/** Claims and runs the oldest queued job. Returns false when the queue is empty. */
export async function processNextBgJob(
  service: AdminPanelService = new AdminPanelService(),
): Promise<boolean> {
  await failStaleJobs();
  const job = await BgJob.findOneAndUpdate(
    { status: "queued" },
    { $set: { status: "running", locked_at: new Date() } },
    { sort: { createdAt: 1 }, returnDocument: "after" },
  ).lean();
  if (!job) return false;

  const heartbeat = setInterval(() => {
    void BgJob.updateOne({ _id: job._id }, { $set: { locked_at: new Date() } }).catch(() => {});
  }, HEARTBEAT_MS);

  try {
    await service.runQueuedCsvImport(
      job.payload as Parameters<AdminPanelService["runQueuedCsvImport"]>[0],
    );
    await BgJob.updateOne({ _id: job._id }, { $set: { status: "completed", payload: null } });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    logger.error({ context: "BG_JOBS", err: message }, "Background job failed");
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
