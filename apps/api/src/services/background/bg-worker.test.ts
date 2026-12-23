import { afterEach, describe, expect, it, vi } from "vitest";
import { BgJob } from "../../models/bg-job.model.js";
import type { AdminPanelService } from "../admin/admin-panel.service.js";
import { processNextBgJob } from "./bg-worker.js";

const lean = (value: unknown) => ({ lean: async () => value }) as never;

describe("background worker", () => {
  afterEach(() => vi.restoreAllMocks());

  it("does nothing when the queue is empty", async () => {
    vi.spyOn(BgJob, "findOneAndUpdate").mockReturnValue(lean(null));
    const runQueuedCsvImport = vi.fn();
    const ran = await processNextBgJob({ runQueuedCsvImport } as unknown as AdminPanelService);
    expect(ran).toBe(false);
    expect(runQueuedCsvImport).not.toHaveBeenCalled();
  });

  it("marks a job failed when the import throws", async () => {
    vi.spyOn(BgJob, "findOneAndUpdate")
      .mockReturnValueOnce(lean(null)) // no stale jobs
      .mockReturnValueOnce(lean({ _id: "1", payload: {} }));
    const update = vi.spyOn(BgJob, "updateOne").mockResolvedValue({} as never);
    const service = { runQueuedCsvImport: vi.fn().mockRejectedValue(new Error("boom")) };
    await processNextBgJob(service as unknown as AdminPanelService);
    expect(update).toHaveBeenCalledWith(
      { _id: "1" },
      { $set: { status: "failed", error: "boom", payload: null } },
    );
  });
});
