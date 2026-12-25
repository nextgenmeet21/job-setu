import { describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";
import { BgJob } from "../../models/bg-job.model.js";
import { Broadcast } from "../../models/broadcast.model.js";
import { ActivityLog } from "../../models/activity-log.model.js";
import {
  createSubscriberUnsubscribeToken,
  createUnsubscribeToken,
  isPushQuietHoursIst,
  notificationsService,
  verifySubscriberUnsubscribeToken,
  verifyUnsubscribeToken,
} from "./notifications.service.js";
import {
  renderDeadlineReminderEmail,
  renderNotificationEmail,
} from "../email/email-template.js";

describe("NotificationsService helpers", () => {
  it("enforces IST quiet hours between 22:00 and 07:00 IST", () => {
    // 23:30 IST = 18:00 UTC
    expect(isPushQuietHoursIst(new Date("2026-12-23T18:00:00.000Z"))).toBe(true);
    // 06:30 IST = 01:00 UTC
    expect(isPushQuietHoursIst(new Date("2026-12-23T01:00:00.000Z"))).toBe(true);
    // 10:00 IST = 04:30 UTC
    expect(isPushQuietHoursIst(new Date("2026-12-23T04:30:00.000Z"))).toBe(false);
    // 21:30 IST = 16:00 UTC
    expect(isPushQuietHoursIst(new Date("2026-12-23T16:00:00.000Z"))).toBe(false);
  });

  it("signs and verifies one-click unsubscribe HMAC tokens cleanly", () => {
    const uid = "676926f41b2c3d4e5f607182";
    const token = createUnsubscribeToken(uid, "marketing");
    const verified = verifyUnsubscribeToken(token);
    expect(verified).toEqual({ uid, type: "marketing" });

    // Tampered token fails verification
    expect(verifyUnsubscribeToken(`${token}tampered`)).toBeNull();
  });

  it("renders notification & deadline reminder HTML emails with unsubscribe links", () => {
    const broadcastTpl = renderNotificationEmail({
      title: "NIC Recruitment <Update>",
      message: "Deadline extended.",
      actionUrl: "https://jobsetu.in/jobs/nic-scientist-b",
      unsubscribeUrl: "https://api.jobsetu.in/api/v1/notification-settings/unsubscribe?token=abc",
    });
    expect(broadcastTpl.html).toContain("NIC Recruitment &lt;Update&gt;");
    expect(broadcastTpl.html).toContain("One-click unsubscribe");

    const reminderTpl = renderDeadlineReminderEmail({
      jobTitle: "Scientist B",
      organisation: "NIC",
      daysLeft: 3,
      lastDateText: "2026-12-26",
      detailUrl: "https://jobsetu.in/jobs/scientist-b",
    });
    expect(reminderTpl.subject).toContain("Closes in 3 Days");
    expect(reminderTpl.text).toContain("2026-12-26");
  });

  it("signs and verifies public job-alert subscriber unsubscribe tokens", () => {
    const token = createSubscriberUnsubscribeToken("user@example.com", "software-developer");
    expect(verifySubscriberUnsubscribeToken(token)).toEqual({
      email: "user@example.com",
      category: "software-developer",
    });
    expect(verifySubscriberUnsubscribeToken(`${token}x`)).toBeNull();
  });

  it("deletes queued BgJobs using payload.broadcast_id", async () => {
    const broadcastId = new Types.ObjectId().toString();
    const adminId = new Types.ObjectId().toString();
    vi.spyOn(Broadcast, "findOneAndDelete").mockReturnValue({
      lean: async () => ({ _id: broadcastId, title: "Test" }),
    } as never);
    const deleteMany = vi.spyOn(BgJob, "deleteMany").mockResolvedValue({} as never);
    vi.spyOn(ActivityLog, "create").mockResolvedValue({} as never);

    await notificationsService.deleteBroadcast(adminId, broadcastId);
    expect(deleteMany).toHaveBeenCalledWith({
      type: "broadcast_send",
      "payload.broadcast_id": broadcastId,
    });
    vi.restoreAllMocks();
  });
});
