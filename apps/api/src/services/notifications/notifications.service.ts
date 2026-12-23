import crypto from "node:crypto";
import { Types } from "mongoose";
import {
  ActivityLog,
  BgJob,
  Broadcast,
  CandidateEducation,
  CandidatePreference,
  CandidateProfile,
  Device,
  Job,
  Notification,
  NotificationSetting,
  Organisation,
  SavedJob,
  User,
} from "../../models/index.js";
import { mailerService } from "../email/mailer.service.js";
import {
  renderDeadlineReminderEmail,
  renderNotificationEmail,
} from "../email/email-template.js";
import { logger } from "../../utils/logger.js";
import { sendFcmPushBatch } from "./fcm.service.js";

export const NOTIFICATION_TYPES = [
  "job_alerts",
  "deadline_reminders",
  "announcements",
  "marketing",
] as const;

export type NotificationTypeKey = (typeof NOTIFICATION_TYPES)[number];

export interface NotificationPreferenceItem {
  type: NotificationTypeKey;
  label: string;
  description: string;
  push: boolean;
  email: boolean;
}

const TYPE_META: Record<
  NotificationTypeKey,
  { label: string; description: string }
> = {
  job_alerts: {
    label: "Job Match Alerts",
    description: "New Government IT notifications matching your saved profile & preferences.",
  },
  deadline_reminders: {
    label: "Saved Job Deadline Reminders",
    description: "Reminders 3 days and 1 day before closing dates on bookmarked drives.",
  },
  announcements: {
    label: "Platform Announcements",
    description: "Important exam date changes, corrigendums, and recruitment updates.",
  },
  marketing: {
    label: "Career Tips & Digest",
    description: "Weekly summaries and guidance newsletters (includes one-click unsubscribe).",
  },
};

function getUnsubscribeSecret(): string {
  return (
    process.env.OTP_HMAC_SECRET ||
    process.env.JWT_SECRET ||
    "jobsetu-dev-unsubscribe-secret-key"
  );
}

/** Returns true during IST quiet hours (22:00 – 07:00 Asia/Kolkata) when push delivery pauses. */
export function isPushQuietHoursIst(now: Date = new Date()): boolean {
  const istHour = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      hour12: false,
    }).format(now),
  );
  return istHour >= 22 || istHour < 7;
}

export function createUnsubscribeToken(
  userId: string,
  type: NotificationTypeKey = "marketing",
): string {
  const payload = Buffer.from(JSON.stringify({ uid: userId, type })).toString(
    "base64url",
  );
  const sig = crypto
    .createHmac("sha256", getUnsubscribeSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyUnsubscribeToken(
  token: string,
): { uid: string; type: NotificationTypeKey } | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", getUnsubscribeSecret())
    .update(payload)
    .digest("base64url");
  if (sig.length !== expectedSig.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) {
    return null;
  }
  try {
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    ) as { uid?: string; type?: string };
    if (
      parsed.uid &&
      Types.ObjectId.isValid(parsed.uid) &&
      NOTIFICATION_TYPES.includes(parsed.type as NotificationTypeKey)
    ) {
      return { uid: parsed.uid, type: parsed.type as NotificationTypeKey };
    }
    return null;
  } catch {
    return null;
  }
}

function buildUnsubscribeUrl(userId: string, type: NotificationTypeKey): string | null {
  const apiPublic =
    process.env.PUBLIC_API_URL?.trim() ||
    process.env.API_PUBLIC_URL?.trim() ||
    null;
  if (!apiPublic) return null;
  const token = createUnsubscribeToken(userId, type);
  return `${apiPublic.replace(/\/+$/, "")}/api/v1/notification-settings/unsubscribe?token=${encodeURIComponent(token)}`;
}

function buildWebDetailUrl(path: string): string {
  const webOrigin = (process.env.WEB_ORIGIN || "http://localhost:3000")
    .split(",")[0]
    .trim()
    .replace(/\/+$/, "");
  return `${webOrigin}${path}`;
}

function formatIstYmd(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export class NotificationsService {
  public async getCandidateSettings(userId: Types.ObjectId | string) {
    const uid = new Types.ObjectId(userId);
    const rows = await NotificationSetting.find({
      user_id: uid,
      deleted_at: null,
    }).lean();

    const byType = new Map(rows.map((r) => [r.type, r]));
    const settings: NotificationPreferenceItem[] = NOTIFICATION_TYPES.map(
      (type) => {
        const saved = byType.get(type);
        return {
          type,
          label: TYPE_META[type].label,
          description: TYPE_META[type].description,
          push: saved ? Boolean(saved.push) : true,
          email: saved ? Boolean(saved.email) : true,
        };
      },
    );

    return {
      settings,
      quiet_hours_ist: "22:00 – 07:00 IST",
      quiet_hours_active_now: isPushQuietHoursIst(),
    };
  }

  public async updateCandidateSettings(
    userId: Types.ObjectId | string,
    items: Array<{ type: NotificationTypeKey; push: boolean; email: boolean }>,
  ) {
    const uid = new Types.ObjectId(userId);
    for (const item of items) {
      await NotificationSetting.findOneAndUpdate(
        { user_id: uid, type: item.type, deleted_at: null },
        { $set: { push: item.push, email: item.email, deleted_at: null } },
        { upsert: true, returnDocument: "after" },
      ).exec();
    }
    return this.getCandidateSettings(uid);
  }

  public async unsubscribeByToken(token: string): Promise<{
    ok: boolean;
    type?: NotificationTypeKey;
  }> {
    const decoded = verifyUnsubscribeToken(token);
    if (!decoded) return { ok: false };

    await NotificationSetting.findOneAndUpdate(
      {
        user_id: new Types.ObjectId(decoded.uid),
        type: decoded.type,
        deleted_at: null,
      },
      { $set: { email: false, deleted_at: null }, $setOnInsert: { push: true } },
      { upsert: true },
    ).exec();

    return { ok: true, type: decoded.type };
  }

  public async registerDevice(
    userId: Types.ObjectId | string,
    input: { platform: "android" | "ios"; fcm_token: string; device_name?: string | null },
  ) {
    const uid = new Types.ObjectId(userId);
    const doc = await Device.findOneAndUpdate(
      { fcm_token: input.fcm_token.trim() },
      {
        $set: {
          user_id: uid,
          platform: input.platform,
          device_name: input.device_name?.trim() || null,
          last_seen_at: new Date(),
          deleted_at: null,
        },
      },
      { upsert: true, returnDocument: "after" },
    ).lean();

    return {
      id: doc._id.toString(),
      platform: doc.platform,
      last_seen_at: doc.last_seen_at,
    };
  }

  public async removeDevice(
    userId: Types.ObjectId | string,
    fcmToken: string,
  ): Promise<void> {
    await Device.updateOne(
      {
        user_id: new Types.ObjectId(userId),
        fcm_token: fcmToken.trim(),
        deleted_at: null,
      },
      { $set: { deleted_at: new Date() } },
    ).exec();
  }

  public async listCandidateNotifications(
    userId: Types.ObjectId | string,
    page = 1,
    perPage = 20,
  ) {
    const uid = new Types.ObjectId(userId);
    const filter = { user_id: uid, deleted_at: null };
    const [total, unreadCount, rows] = await Promise.all([
      Notification.countDocuments(filter),
      Notification.countDocuments({ ...filter, read_at: null }),
      Notification.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * perPage)
        .limit(perPage)
        .lean(),
    ]);

    return {
      items: rows.map((r) => ({
        id: r._id.toString(),
        type: r.type,
        title: r.title,
        message: r.message,
        channel: r.channel ?? "in_app",
        data: r.data ?? null,
        read_at: r.read_at ? r.read_at.toISOString() : null,
        created_at: r.createdAt ? r.createdAt.toISOString() : null,
      })),
      unread_count: unreadCount,
      meta: {
        current_page: page,
        per_page: perPage,
        total,
        last_page: Math.max(1, Math.ceil(total / perPage)),
      },
    };
  }

  public async markNotificationRead(
    userId: Types.ObjectId | string,
    notificationId: string,
  ) {
    if (!Types.ObjectId.isValid(notificationId)) return false;
    const res = await Notification.updateOne(
      {
        _id: new Types.ObjectId(notificationId),
        user_id: new Types.ObjectId(userId),
        deleted_at: null,
      },
      { $set: { read_at: new Date() } },
    ).exec();
    return res.matchedCount > 0;
  }

  /**
   * Resolves candidate users matching optional broadcast segment filters.
   */
  private async resolveBroadcastAudience(filters?: {
    state_id?: string | null;
    degree_id?: string | null;
    job_role_id?: string | null;
  }) {
    let candidateIds: Types.ObjectId[] | null = null;

    const intersectIds = (nextIds: Types.ObjectId[]) => {
      if (candidateIds === null) {
        candidateIds = nextIds;
      } else {
        const set = new Set(nextIds.map((id) => id.toString()));
        candidateIds = candidateIds.filter((id) => set.has(id.toString()));
      }
    };

    if (filters?.state_id && Types.ObjectId.isValid(filters.state_id)) {
      const profiles = await CandidateProfile.find({
        domicile_state_id: new Types.ObjectId(filters.state_id),
        deleted_at: null,
      })
        .select("user_id")
        .lean();
      intersectIds(profiles.map((p) => p.user_id));
    }

    if (filters?.degree_id && Types.ObjectId.isValid(filters.degree_id)) {
      const edus = await CandidateEducation.find({
        degree_id: new Types.ObjectId(filters.degree_id),
        deleted_at: null,
      })
        .select("user_id")
        .lean();
      intersectIds(edus.map((e) => e.user_id));
    }

    if (filters?.job_role_id && Types.ObjectId.isValid(filters.job_role_id)) {
      const prefs = await CandidatePreference.find({
        job_role_ids: new Types.ObjectId(filters.job_role_id),
        deleted_at: null,
      })
        .select("user_id")
        .lean();
      intersectIds(prefs.map((p) => p.user_id));
    }

    const userFilter: Record<string, unknown> = {
      deleted_at: null,
      status: "active",
    };
    if (candidateIds !== null) {
      userFilter._id = { $in: candidateIds };
    }

    return User.find(userFilter).select("_id email name").lean();
  }

  public async listBroadcasts(page = 1, perPage = 20) {
    const todayStartIst = new Date(`${formatIstYmd(new Date())}T00:00:00+05:30`);
    const [total, items, emailSentToday, pushSentToday, failedToday] =
      await Promise.all([
        Broadcast.countDocuments({ deleted_at: null }),
        Broadcast.find({ deleted_at: null })
          .sort({ createdAt: -1 })
          .skip((page - 1) * perPage)
          .limit(perPage)
          .lean(),
        Notification.countDocuments({
          deleted_at: null,
          channel: "email",
          delivery_status: "sent",
          createdAt: { $gte: todayStartIst },
        }),
        Notification.countDocuments({
          deleted_at: null,
          channel: "push",
          delivery_status: "sent",
          createdAt: { $gte: todayStartIst },
        }),
        Notification.countDocuments({
          deleted_at: null,
          delivery_status: "failed",
          createdAt: { $gte: todayStartIst },
        }),
      ]);

    return {
      items: items.map((b) => ({
        id: b._id.toString(),
        title: b.title,
        message: b.message,
        channels: b.channels,
        audience: b.audience,
        filters: b.filters ?? null,
        status: b.status,
        delivery_counts: b.delivery_counts ?? {
          targeted: 0,
          email_sent: 0,
          email_failed: 0,
          push_sent: 0,
          push_failed: 0,
          skipped_quiet_hours: 0,
        },
        sent_at: b.sent_at ? b.sent_at.toISOString() : null,
        created_at: b.createdAt ? b.createdAt.toISOString() : null,
      })),
      today_summary: {
        email_sent: emailSentToday,
        push_sent: pushSentToday,
        failed: failedToday,
      },
      meta: {
        current_page: page,
        per_page: perPage,
        total,
        last_page: Math.max(1, Math.ceil(total / perPage)),
      },
    };
  }

  public async createAndQueueBroadcast(
    adminId: Types.ObjectId | string,
    input: {
      title: string;
      message: string;
      channels: Array<"push" | "email">;
      audience: "all" | "filtered";
      filters?: {
        state_id?: string | null;
        degree_id?: string | null;
        job_role_id?: string | null;
      } | null;
      setting_type?: NotificationTypeKey;
    },
  ) {
    const broadcast = await Broadcast.create({
      title: input.title.trim(),
      message: input.message.trim(),
      channels: input.channels,
      audience: input.audience,
      filters: input.audience === "filtered" ? input.filters ?? null : null,
      status: "queued",
      delivery_counts: {
        targeted: 0,
        email_sent: 0,
        email_failed: 0,
        push_sent: 0,
        push_failed: 0,
        skipped_quiet_hours: 0,
      },
    });

    await BgJob.create({
      type: "broadcast_send",
      payload: {
        broadcast_id: broadcast._id.toString(),
        setting_type: input.setting_type ?? "announcements",
      },
      status: "queued",
    });

    await ActivityLog.create({
      admin_id: new Types.ObjectId(adminId),
      action: "create",
      subject_type: "Broadcast",
      subject_id: broadcast._id,
      description: `Queued ${input.channels.join("+")} broadcast "${broadcast.title}" (${input.audience})`,
    });

    return {
      id: broadcast._id.toString(),
      title: broadcast.title,
      status: broadcast.status,
    };
  }

  public async runQueuedBroadcast(payload: {
    broadcast_id: string;
    setting_type?: NotificationTypeKey;
  }): Promise<void> {
    const broadcast = await Broadcast.findOne({
      _id: payload.broadcast_id,
      deleted_at: null,
    }).exec();
    if (!broadcast) return;

    await Broadcast.updateOne(
      { _id: broadcast._id },
      { $set: { status: "processing" } },
    ).exec();

    const settingType: NotificationTypeKey =
      payload.setting_type && NOTIFICATION_TYPES.includes(payload.setting_type)
        ? payload.setting_type
        : "announcements";

    const filters =
      broadcast.audience === "filtered"
        ? (broadcast.filters as {
            state_id?: string | null;
            degree_id?: string | null;
            job_role_id?: string | null;
          } | null) ?? undefined
        : undefined;

    const users = await this.resolveBroadcastAudience(filters);
    const userIds = users.map((u) => u._id);

    const [settingRows, deviceRows] = await Promise.all([
      userIds.length > 0
        ? NotificationSetting.find({
            user_id: { $in: userIds },
            type: settingType,
            deleted_at: null,
          }).lean()
        : Promise.resolve([]),
      userIds.length > 0 && broadcast.channels.includes("push")
        ? Device.find({
            user_id: { $in: userIds },
            deleted_at: null,
          }).lean()
        : Promise.resolve([]),
    ]);

    const settingByUser = new Map(
      settingRows.map((s) => [s.user_id.toString(), s]),
    );
    const devicesByUser = new Map<string, string[]>();
    for (const d of deviceRows) {
      const uid = d.user_id.toString();
      const arr = devicesByUser.get(uid) ?? [];
      arr.push(d.fcm_token);
      devicesByUser.set(uid, arr);
    }

    const quietNow = isPushQuietHoursIst();
    const wantsEmail = broadcast.channels.includes("email");
    const wantsPush = broadcast.channels.includes("push");

    let emailSent = 0;
    let emailFailed = 0;
    let pushSent = 0;
    let pushFailed = 0;
    let skippedQuietHours = 0;

    for (const user of users) {
      const uid = user._id.toString();
      const pref = settingByUser.get(uid);
      const allowEmail = pref ? Boolean(pref.email) : true;
      const allowPush = pref ? Boolean(pref.push) : true;

      if (wantsEmail && allowEmail) {
        const unsubscribeUrl = buildUnsubscribeUrl(uid, settingType);
        const tpl = renderNotificationEmail({
          title: broadcast.title,
          message: broadcast.message,
          actionUrl: buildWebDetailUrl("/dashboard"),
          actionLabel: "Open Candidate Dashboard",
          unsubscribeUrl,
        });
        try {
          await mailerService.sendEmail({
            to: user.email,
            subject: tpl.subject,
            html: tpl.html,
            text: tpl.text,
          });
          emailSent++;
          await Notification.create({
            user_id: user._id,
            type: settingType,
            title: broadcast.title,
            message: broadcast.message,
            channel: "email",
            delivery_status: "sent",
            data: { broadcast_id: broadcast._id.toString() },
          });
        } catch (err) {
          emailFailed++;
          await Notification.create({
            user_id: user._id,
            type: settingType,
            title: broadcast.title,
            message: broadcast.message,
            channel: "email",
            delivery_status: "failed",
            data: {
              broadcast_id: broadcast._id.toString(),
              error: err instanceof Error ? err.message : "Email dispatch failed",
            },
          });
        }
      }

      if (wantsPush && allowPush) {
        const tokens = devicesByUser.get(uid) ?? [];
        if (quietNow) {
          skippedQuietHours += tokens.length > 0 ? 1 : 0;
        } else if (tokens.length > 0) {
          const pushRes = await sendFcmPushBatch({
            tokens,
            title: broadcast.title,
            body: broadcast.message,
            data: { type: settingType, broadcast_id: broadcast._id.toString() },
          });
          pushSent += pushRes.sent;
          pushFailed += pushRes.failed;
          if (pushRes.invalidTokens.length > 0) {
            await Device.updateMany(
              { fcm_token: { $in: pushRes.invalidTokens } },
              { $set: { deleted_at: new Date() } },
            ).exec();
          }
          await Notification.create({
            user_id: user._id,
            type: settingType,
            title: broadcast.title,
            message: broadcast.message,
            channel: "push",
            delivery_status: pushRes.sent > 0 ? "sent" : "failed",
            data: {
              broadcast_id: broadcast._id.toString(),
              fcm_configured: pushRes.configured,
            },
          });
        }
      }
    }

    await Broadcast.updateOne(
      { _id: broadcast._id },
      {
        $set: {
          status: "completed",
          sent_at: new Date(),
          delivery_counts: {
            targeted: users.length,
            email_sent: emailSent,
            email_failed: emailFailed,
            push_sent: pushSent,
            push_failed: pushFailed,
            skipped_quiet_hours: skippedQuietHours,
          },
        },
      },
    ).exec();
  }

  /**
   * Dispatches 3-day and 1-day deadline reminder emails/pushes for Saved Jobs.
   */
  public async runDeadlineReminders(): Promise<{
    checked_saved: number;
    reminders_sent: number;
    reminders_failed: number;
  }> {
    const now = new Date();
    const todayIst = formatIstYmd(now);
    const in1DayIst = formatIstYmd(new Date(now.getTime() + 1 * 86_400_000));
    const in3DaysIst = formatIstYmd(new Date(now.getTime() + 3 * 86_400_000));
    const windowEnd = new Date(`${in3DaysIst}T23:59:59+05:30`);
    const windowStart = new Date(`${todayIst}T00:00:00+05:30`);

    const closingJobs = await Job.find({
      deleted_at: null,
      status: "published",
      last_date: { $gte: windowStart, $lte: windowEnd },
    })
      .select("_id title slug organisation_id last_date")
      .lean();

    const matchedTargets = closingJobs
      .map((j) => {
        if (!j.last_date) return null;
        const jobYmd = formatIstYmd(j.last_date);
        const daysLeft = jobYmd === in1DayIst ? 1 : jobYmd === in3DaysIst ? 3 : null;
        return daysLeft ? { job: j, daysLeft, lastDateText: jobYmd } : null;
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    if (matchedTargets.length === 0) {
      return { checked_saved: 0, reminders_sent: 0, reminders_failed: 0 };
    }

    const jobIds = matchedTargets.map((t) => t.job._id);
    const orgIds = [...new Set(matchedTargets.map((t) => t.job.organisation_id))];

    const [savedRows, orgDocs] = await Promise.all([
      SavedJob.find({ job_id: { $in: jobIds }, deleted_at: null }).lean(),
      Organisation.find({ _id: { $in: orgIds }, deleted_at: null })
        .select("_id name")
        .lean(),
    ]);

    if (savedRows.length === 0) {
      return { checked_saved: 0, reminders_sent: 0, reminders_failed: 0 };
    }

    const orgMap = new Map(orgDocs.map((o) => [o._id.toString(), o.name]));
    const targetByJobId = new Map(
      matchedTargets.map((t) => [t.job._id.toString(), t]),
    );
    const userIds = [...new Set(savedRows.map((s) => s.user_id))];

    const [users, settings, devices, existingReminders] = await Promise.all([
      User.find({ _id: { $in: userIds }, deleted_at: null, status: "active" })
        .select("_id email name")
        .lean(),
      NotificationSetting.find({
        user_id: { $in: userIds },
        type: "deadline_reminders",
        deleted_at: null,
      }).lean(),
      Device.find({ user_id: { $in: userIds }, deleted_at: null }).lean(),
      Notification.find({
        user_id: { $in: userIds },
        type: "deadline_reminders",
        deleted_at: null,
        "data.job_id": { $in: jobIds.map((id) => id.toString()) },
      })
        .select("user_id data")
        .lean(),
    ]);

    const userMap = new Map(users.map((u) => [u._id.toString(), u]));
    const settingMap = new Map(settings.map((s) => [s.user_id.toString(), s]));
    const devicesByUser = new Map<string, string[]>();
    for (const d of devices) {
      const uid = d.user_id.toString();
      const arr = devicesByUser.get(uid) ?? [];
      arr.push(d.fcm_token);
      devicesByUser.set(uid, arr);
    }

    const sentKeys = new Set(
      existingReminders.map((n) => {
        const data = (n.data ?? {}) as { job_id?: string; days_left?: number };
        return `${n.user_id.toString()}:${data.job_id ?? ""}:${data.days_left ?? ""}`;
      }),
    );

    const quietNow = isPushQuietHoursIst(now);
    let remindersSent = 0;
    let remindersFailed = 0;

    for (const saved of savedRows) {
      const uid = saved.user_id.toString();
      const user = userMap.get(uid);
      const target = targetByJobId.get(saved.job_id.toString());
      if (!user || !target) continue;

      const dedupeKey = `${uid}:${target.job._id.toString()}:${target.daysLeft}`;
      if (sentKeys.has(dedupeKey)) continue;
      sentKeys.add(dedupeKey);

      const pref = settingMap.get(uid);
      const allowEmail = pref ? Boolean(pref.email) : true;
      const allowPush = pref ? Boolean(pref.push) : true;
      const orgName =
        orgMap.get(target.job.organisation_id.toString()) ??
        "Government Organization";
      const detailUrl = buildWebDetailUrl(`/jobs/${target.job.slug}`);

      if (allowEmail) {
        const tpl = renderDeadlineReminderEmail({
          jobTitle: target.job.title,
          organisation: orgName,
          daysLeft: target.daysLeft,
          lastDateText: target.lastDateText,
          detailUrl,
          unsubscribeUrl: buildUnsubscribeUrl(uid, "deadline_reminders"),
        });

        try {
          await mailerService.sendEmail({
            to: user.email,
            subject: tpl.subject,
            html: tpl.html,
            text: tpl.text,
          });
          remindersSent++;
          await Notification.create({
            user_id: user._id,
            type: "deadline_reminders",
            title: tpl.subject,
            message: `${target.job.title} closes in ${target.daysLeft} day(s).`,
            channel: "email",
            delivery_status: "sent",
            data: {
              job_id: target.job._id.toString(),
              days_left: target.daysLeft,
            },
          });
        } catch (err) {
          remindersFailed++;
          logger.warn(
            { context: "REMINDERS", err: err instanceof Error ? err.message : String(err) },
            "Failed to send deadline reminder email",
          );
          await Notification.create({
            user_id: user._id,
            type: "deadline_reminders",
            title: tpl.subject,
            message: `${target.job.title} closes in ${target.daysLeft} day(s).`,
            channel: "email",
            delivery_status: "failed",
            data: {
              job_id: target.job._id.toString(),
              days_left: target.daysLeft,
            },
          });
        }
      }

      if (allowPush && !quietNow) {
        const tokens = devicesByUser.get(uid) ?? [];
        if (tokens.length > 0) {
          const pushRes = await sendFcmPushBatch({
            tokens,
            title: `Deadline in ${target.daysLeft} day${target.daysLeft === 1 ? "" : "s"}`,
            body: `${target.job.title} (${orgName}) closes on ${target.lastDateText}.`,
            data: {
              type: "deadline_reminders",
              job_slug: target.job.slug,
            },
          });
          remindersSent += pushRes.sent;
          remindersFailed += pushRes.failed;
          await Notification.create({
            user_id: user._id,
            type: "deadline_reminders",
            title: `Deadline in ${target.daysLeft}d: ${target.job.title}`,
            message: `Closes on ${target.lastDateText}`,
            channel: "push",
            delivery_status: pushRes.sent > 0 ? "sent" : "failed",
            data: {
              job_id: target.job._id.toString(),
              days_left: target.daysLeft,
            },
          });
        }
      }
    }

    return {
      checked_saved: savedRows.length,
      reminders_sent: remindersSent,
      reminders_failed: remindersFailed,
    };
  }

  public async deleteBroadcast(
    adminId: Types.ObjectId | string,
    broadcastId: string,
  ): Promise<{ deleted: true; id: string }> {
    const oid = new Types.ObjectId(broadcastId);
    const deleted = await Broadcast.findOneAndDelete({ _id: oid }).lean();
    if (!deleted) {
      throw new Error("Broadcast not found.");
    }

    await BgJob.deleteMany({
      type: "broadcast_send",
      "payload.broadcastId": broadcastId,
    });

    await ActivityLog.create({
      admin_id: new Types.ObjectId(adminId),
      action: "delete",
      subject_type: "Broadcast",
      subject_id: oid,
      description: `Deleted broadcast "${deleted.title}"`,
    });

    return { deleted: true, id: broadcastId };
  }
}

export const notificationsService = new NotificationsService();
