"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Bell,
  Check,
  CheckCircle2,
  Loader2,
  Mail,
  Moon,
  Save,
} from "lucide-react";
import { AmbientBackground } from "@/components/common/AmbientBackground";
import { SmartBackButton } from "@/components/common/SmartBackButton";
import {
  AuthApiError,
  markCandidatePortalActive,
} from "@/features/auth/services/auth.service";
import { CandidatePortalShell } from "@/features/profile/components/CandidatePortalShell";
import {
  fetchCandidateProfile,
  type HydratedCandidateProfile,
} from "@/features/profile/services/profile.service";
import {
  fetchCandidateNotifications,
  fetchNotificationSettings,
  markCandidateNotificationRead,
  updateNotificationSettings,
  type CandidateNotificationItem,
  type CandidateNotificationPreference,
} from "@/features/notifications/services/notifications.service";

export default function NotificationSettingsView() {
  const router = useRouter();
  const [profile, setProfile] = useState<HydratedCandidateProfile | null>(null);
  const [settings, setSettings] = useState<CandidateNotificationPreference[]>([]);
  const [quietHours, setQuietHours] = useState("22:00 – 07:00 IST");
  const [quietActive, setQuietActive] = useState(false);
  const [inbox, setInbox] = useState<CandidateNotificationItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    fetchCandidateProfile()
      .then(async (prof) => {
        if (!active) return;
        if (!prof.user.onboarding_completed) {
          router.replace("/onboarding");
          return;
        }
        const [cfg, notifs] = await Promise.all([
          fetchNotificationSettings(),
          fetchCandidateNotifications(1).catch(() => ({ items: [], unread_count: 0 })),
        ]);
        if (!active) return;
        markCandidatePortalActive();
        setProfile(prof);
        setSettings(cfg.settings);
        setQuietHours(cfg.quiet_hours_ist);
        setQuietActive(cfg.quiet_hours_active_now);
        setInbox(notifs.items);
        setIsLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof AuthApiError && err.status === 401) {
          router.replace("/login?next=dashboard");
          return;
        }
        setError(err instanceof Error ? err.message : "Failed to load settings.");
        setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [router]);

  const toggleChannel = (idx: number, channel: "push" | "email") => {
    setSettings((prev) =>
      prev.map((item, i) =>
        i === idx ? { ...item, [channel]: !item[channel] } : item,
      ),
    );
  };

  const handleSave = async () => {
    setStatusMsg(null);
    setIsSaving(true);
    try {
      const updated = await updateNotificationSettings(
        settings.map((s) => ({
          type: s.type,
          push: s.push,
          email: s.email,
        })),
      );
      setSettings(updated.settings);
      setStatusMsg({ type: "ok", text: "Notification preferences saved." });
    } catch (err) {
      setStatusMsg({
        type: "err",
        text: err instanceof Error ? err.message : "Could not update settings.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleMarkRead = async (id: string) => {
    try {
      await markCandidateNotificationRead(id);
      setInbox((prev) =>
        prev.map((n) =>
          n.id === id ? { ...n, read_at: new Date().toISOString() } : n,
        ),
      );
    } catch {
      // ignore non-critical error
    }
  };

  if (isLoading) {
    return (
      <div className="relative flex min-h-dvh items-center justify-center px-4">
        <AmbientBackground />
        <div className="surface w-full max-w-md p-14 text-center">
          <Loader2 className="mx-auto h-9 w-9 animate-spin text-[#2563EB]" />
          <p className="mt-4 text-sm font-bold text-[#0B192C]">
            Loading notification settings...
          </p>
        </div>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="relative flex min-h-dvh items-center justify-center px-4">
        <AmbientBackground />
        <div className="surface w-full max-w-md p-8 text-center">
          <AlertCircle className="mx-auto h-9 w-9 text-red-500" />
          <h1 className="font-display mt-3 text-xl font-extrabold text-[#0B192C]">
            Unable to Load Settings
          </h1>
          <p className="mt-2 text-sm text-slate-600">{error}</p>
          <Link
            href="/dashboard"
            className="mt-5 inline-flex min-h-[44px] items-center rounded-full bg-[#2563EB] px-6 text-sm font-bold text-white"
          >
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <CandidatePortalShell
      activeNav="settings"
      userName={profile.user.name}
      subtitleLabel={profile.user.email}
    >
      <div className="space-y-5">
        <section className="animate-rise surface relative isolate overflow-hidden p-4 sm:p-6">
          <span
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#F97316] via-[#2563EB]/30 to-[#10B981]"
          />
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="mb-1 text-[11px] font-bold uppercase tracking-[0.14em] text-[#2563EB]">
                Job Setu Candidate
              </p>
              <h1 className="text-xl font-extrabold tracking-tight text-[#0B192C] sm:text-[26px]">
                Notification Settings
              </h1>
              <p className="mt-1.5 text-xs text-slate-600 sm:text-[13px]">
                Choose how you receive job alerts, deadline reminders, and announcements.
              </p>
            </div>

            <SmartBackButton
              fallbackHref="/dashboard"
              label="Back"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border-2 border-[#2563EB] bg-white/60 px-4 py-2 text-xs font-bold text-[#2563EB] transition hover:bg-[#2563EB] hover:text-white"
            />
          </div>
        </section>

        {statusMsg && (
          <div
            role="status"
            className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-semibold sm:text-sm ${
              statusMsg.type === "ok"
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-red-200 bg-red-50 text-red-800"
            }`}
          >
            {statusMsg.type === "ok" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#047857]" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{statusMsg.text}</span>
          </div>
        )}

        {/* Quiet Hours Banner */}
        <section className="surface flex flex-wrap items-center justify-between gap-3 p-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#EFF6FF] text-[#2563EB]">
              <Moon className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-bold text-[#0B192C]">
                Automatic Push Quiet Hours ({quietHours})
              </p>
              <p className="text-xs text-slate-600">
                Push notifications apply to the Job Setu mobile app (not web
                push) and are paused overnight so you are not disturbed. Email
                alerts apply on both web and mobile.
              </p>
            </div>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-xs font-bold ${
              quietActive
                ? "bg-amber-100 text-amber-800"
                : "bg-emerald-50 text-emerald-700"
            }`}
          >
            {quietActive ? "Quiet Hours Active" : "Push Active"}
          </span>
        </section>

        {/* Per-Type Channel Preferences */}
        <section className="surface overflow-hidden">
          <div className="border-b border-slate-100 px-5 py-4">
            <h2 className="text-sm font-bold text-[#0B192C]">
              Channel Preferences
            </h2>
          </div>

          <ul className="divide-y divide-slate-100">
            {settings.map((item, idx) => (
              <li
                key={item.type}
                className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#0B192C]">{item.label}</p>
                  <p className="mt-0.5 text-xs text-slate-600">
                    {item.description}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => toggleChannel(idx, "push")}
                    aria-pressed={item.push}
                    className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition ${
                      item.push
                        ? "border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]"
                        : "border-slate-200 bg-white text-slate-500"
                    }`}
                  >
                    <Bell className="h-3.5 w-3.5" />
                    <span>Push: {item.push ? "On" : "Off"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleChannel(idx, "email")}
                    aria-pressed={item.email}
                    className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition ${
                      item.email
                        ? "border-[#10B981] bg-emerald-50 text-emerald-700"
                        : "border-slate-200 bg-white text-slate-500"
                    }`}
                  >
                    <Mail className="h-3.5 w-3.5" />
                    <span>Email: {item.email ? "On" : "Off"}</span>
                  </button>
                </div>
              </li>
            ))}
          </ul>

          <div className="border-t border-slate-100 bg-slate-50/50 px-5 py-4 flex justify-end">
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={isSaving}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#0B192C] px-6 text-xs font-bold text-white transition hover:bg-[#2563EB] disabled:opacity-60"
            >
              {isSaving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              <span>{isSaving ? "Saving..." : "Save Notification Settings"}</span>
            </button>
          </div>
        </section>

        {/* Recent Delivered Alerts */}
        <section className="surface overflow-hidden">
          <div className="border-b border-slate-100 px-5 py-4">
            <h2 className="text-sm font-bold text-[#0B192C]">
              Recent Alert History
            </h2>
          </div>

          {inbox.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No alert deliveries recorded yet.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {inbox.map((n) => (
                <li
                  key={n.id}
                  className="flex flex-wrap items-start justify-between gap-3 px-5 py-3.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-[#0B192C]">
                        {n.title}
                      </span>
                      <span className="rounded-full bg-[#EFF6FF] px-2 py-0.5 text-[10px] font-bold uppercase text-[#2563EB]">
                        {n.channel}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">{n.message}</p>
                  </div>

                  {n.read_at ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                      <Check className="h-3.5 w-3.5" /> Read
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleMarkRead(n.id)}
                      className="rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-bold text-[#2563EB] hover:bg-[#EFF6FF]"
                    >
                      Mark Read
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </CandidatePortalShell>
  );
}
