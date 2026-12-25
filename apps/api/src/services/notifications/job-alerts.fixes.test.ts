import { afterEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";
import * as M from "../../models/index.js";
import * as matching from "../jobs/matching.service.js";
import { mailerService } from "../email/mailer.service.js";
import { notificationsService } from "./notifications.service.js";

const chain = (value: unknown) => ({
  select: () => ({ lean: async () => value }),
  lean: async () => value,
});

function mockSend() {
  return vi.spyOn(mailerService, "sendEmail").mockResolvedValue(undefined as never);
}

afterEach(() => vi.restoreAllMocks());

describe("welcome email", () => {
  it("only looks up users who finished onboarding", async () => {
    const find = vi.spyOn(M.User, "findOne").mockReturnValue(chain(null) as never);
    const send = mockSend();
    await notificationsService.sendWelcomeEmail(new Types.ObjectId());
    expect(find.mock.calls[0][0]).toMatchObject({ onboarding_completed_at: { $ne: null } });
    expect(send).not.toHaveBeenCalled();
  });
});

describe("new job alerts", () => {
  function setup() {
    const claims = new Set<string>();
    vi.spyOn(M.JobAlertDelivery, "create").mockImplementation((async (doc: { _id: string }) => {
      if (claims.has(doc._id)) throw Object.assign(new Error("dup"), { code: 11000 });
      claims.add(doc._id);
    }) as never);
    vi.spyOn(M.JobAlertDelivery, "deleteOne").mockImplementation((async (f: { _id: string }) => {
      claims.delete(f._id);
    }) as never);
    vi.spyOn(M.Job, "findOne").mockReturnValue(
      chain({ _id: new Types.ObjectId(), slug: "x", title: "T", organisation_id: new Types.ObjectId() }) as never,
    );
    vi.spyOn(M.Organisation, "findOne").mockReturnValue(chain({ name: "Org" }) as never);
    vi.spyOn(M.JobRoleLink, "find").mockReturnValue(chain([]) as never);
    vi.spyOn(matching, "loadEvaluableJob").mockResolvedValue(null as never);
    vi.spyOn(matching, "getDefaultRelaxationMap").mockResolvedValue(new Map() as never);
    vi.spyOn(M.JobAlertSubscription, "find").mockReturnValue(
      chain([{ email: "s@x.com", category: "all" }]) as never,
    );
  }

  it("emails a subscriber once across concurrent and repeated runs", async () => {
    setup();
    const send = mockSend();
    const id = new Types.ObjectId().toString();
    await Promise.all([
      notificationsService.dispatchNewJobAlerts(id),
      notificationsService.dispatchNewJobAlerts(id),
    ]);
    await notificationsService.dispatchNewJobAlerts(id);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("retries an address whose send failed", async () => {
    setup();
    const send = mockSend().mockRejectedValueOnce(new Error("smtp down"));
    const id = new Types.ObjectId().toString();
    await notificationsService.dispatchNewJobAlerts(id);
    await notificationsService.dispatchNewJobAlerts(id);
    expect(send).toHaveBeenCalledTimes(2);
  });
});

describe("profile reminders", () => {
  it("skips users who turned off marketing email", async () => {
    const userId = new Types.ObjectId();
    vi.spyOn(M.User, "find").mockReturnValue(
      chain([{ _id: userId, email: "a@b.com", createdAt: new Date(0) }]) as never,
    );
    vi.spyOn(M.NotificationSetting, "find").mockReturnValue(chain([{ user_id: userId }]) as never);
    vi.spyOn(M.Job, "find").mockReturnValue(chain([]) as never);
    const send = mockSend();
    const result = await notificationsService.runDailyDigestAndProfileNudges();
    expect(send).not.toHaveBeenCalled();
    expect(result.nudges_sent).toBe(0);
  });
});
