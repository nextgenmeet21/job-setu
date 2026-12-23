"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Bell, Loader2, Mail, RefreshCw, Send, Trash2, Users } from "lucide-react";
import { AuthApiError, type MasterLookups } from "@/lib/api-client";
import { ConfirmDialog } from "./ConfirmDialog";
import {
  createAdminBroadcast,
  deleteAdminBroadcast,
  fetchAdminBroadcasts,
  type AdminBroadcastItem,
} from "@/features/admin/services/admin.service";

interface AdminNotificationsManagerProps {
  lookups: MasterLookups;
  onNotify: (msg: { type: "ok" | "err"; text: string }) => void;
}

export function AdminNotificationsManager({
  lookups,
  onNotify,
}: AdminNotificationsManagerProps) {
  const [items, setItems] = useState<AdminBroadcastItem[]>([]);
  const [summary, setSummary] = useState({
    email_sent: 0,
    push_sent: 0,
    failed: 0,
  });
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<AdminBroadcastItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [sendEmail, setSendEmail] = useState(true);
  const [sendPush, setSendPush] = useState(true);
  const [audience, setAudience] = useState<"all" | "filtered">("all");
  const [stateId, setStateId] = useState("");
  const [degreeId, setDegreeId] = useState("");
  const [roleId, setRoleId] = useState("");
  const [settingType, setSettingType] = useState<
    "announcements" | "job_alerts" | "marketing"
  >("announcements");

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchAdminBroadcasts(1);
      setItems(res.items);
      setSummary(res.today_summary);
    } catch (err) {
      onNotify({
        type: "err",
        text: err instanceof AuthApiError ? err.message : "Failed to load broadcast history.",
      });
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    let active = true;
    fetchAdminBroadcasts(1)
      .then((res) => {
        if (!active) return;
        setItems(res.items);
        setSummary(res.today_summary);
      })
      .catch((err) => {
        if (!active) return;
        onNotify({
          type: "err",
          text: err instanceof AuthApiError ? err.message : "Failed to load broadcast history.",
        });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [onNotify]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const channels: Array<"email" | "push"> = [];
    if (sendEmail) channels.push("email");
    if (sendPush) channels.push("push");

    if (!title.trim() || !message.trim()) {
      onNotify({ type: "err", text: "Title and message are required." });
      return;
    }
    if (channels.length === 0) {
      onNotify({ type: "err", text: "Select at least Email or Push channel." });
      return;
    }

    setSending(true);
    try {
      await createAdminBroadcast({
        title: title.trim(),
        message: message.trim(),
        channels,
        audience,
        filters:
          audience === "filtered"
            ? {
                state_id: stateId || null,
                degree_id: degreeId || null,
                job_role_id: roleId || null,
              }
            : null,
        setting_type: settingType,
      });
      setTitle("");
      setMessage("");
      onNotify({
        type: "ok",
        text: "Broadcast queued for background delivery.",
      });
      await loadHistory();
    } catch (err) {
      onNotify({
        type: "err",
        text: err instanceof AuthApiError ? err.message : "Failed to queue broadcast.",
      });
    } finally {
      setSending(false);
    }
  }

  async function handleConfirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteAdminBroadcast(pendingDelete.id);
      onNotify({ type: "ok", text: `Deleted broadcast "${pendingDelete.title}".` });
      setPendingDelete(null);
      await loadHistory();
    } catch (err) {
      onNotify({
        type: "err",
        text: err instanceof AuthApiError ? err.message : "Failed to delete broadcast.",
      });
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Today Delivery Metrics */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="surface p-4">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-600">
            <span>Emails Sent Today</span>
            <Mail className="h-4 w-4 text-[#0866F5]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#102B55] tabular-nums">
            {summary.email_sent.toLocaleString("en-IN")}
          </p>
        </div>

        <div className="surface p-4">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-600">
            <span>Push Sent Today</span>
            <Bell className="h-4 w-4 text-[#12B76A]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#102B55] tabular-nums">
            {summary.push_sent.toLocaleString("en-IN")}
          </p>
        </div>

        <div className="surface p-4">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-600">
            <span>Delivery Failures Today</span>
            <Users className="h-4 w-4 text-amber-700" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#102B55] tabular-nums">
            {summary.failed.toLocaleString("en-IN")}
          </p>
        </div>
      </div>

      {/* Compose Broadcast + History */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_1.15fr] lg:items-start">
        <form onSubmit={handleSubmit} className="surface space-y-4 p-5 sm:p-6">
          <h2 className="text-base font-extrabold text-[#102B55]">
            Compose Broadcast
          </h2>
          <p className="text-xs text-slate-600">
            Respects candidate email/push opt-outs and pauses push notifications during
            quiet hours (10 PM – 7 AM IST).
          </p>

          <label className="block space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wide text-[#102B55]">
              Title *
            </span>
            <input
              type="text"
              required
              maxLength={160}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., NIC Scientist-B Last Date Extended"
              className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-[#102B55] outline-none focus:border-[#0866F5]"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wide text-[#102B55]">
              Message *
            </span>
            <textarea
              required
              rows={4}
              maxLength={2000}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Enter notification message for candidates..."
              className="w-full rounded-xl border border-slate-200 bg-white p-3.5 text-sm text-[#102B55] outline-none focus:border-[#0866F5]"
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wide text-[#102B55]">
                Preference Category
              </span>
              <select
                value={settingType}
                onChange={(e) =>
                  setSettingType(
                    e.target.value as "announcements" | "job_alerts" | "marketing",
                  )
                }
                className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-[#102B55]"
              >
                <option value="announcements">Platform Announcements</option>
                <option value="job_alerts">Job Match Alerts</option>
                <option value="marketing">Career Tips & Digest</option>
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wide text-[#102B55]">
                Target Audience
              </span>
              <select
                value={audience}
                onChange={(e) =>
                  setAudience(e.target.value === "filtered" ? "filtered" : "all")
                }
                className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-[#102B55]"
              >
                <option value="all">All Active Candidates</option>
                <option value="filtered">Filtered Segment</option>
              </select>
            </label>
          </div>

          {audience === "filtered" && (
            <div className="grid gap-3 rounded-xl border border-slate-200 bg-[#F5F7FA] p-3 sm:grid-cols-3">
              <label className="block space-y-1">
                <span className="text-[10px] font-bold uppercase text-slate-600">
                  Domicile State
                </span>
                <select
                  value={stateId}
                  onChange={(e) => setStateId(e.target.value)}
                  className="min-h-[38px] w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-[#102B55]"
                >
                  <option value="">All States</option>
                  {lookups.states.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-[10px] font-bold uppercase text-slate-600">
                  Degree
                </span>
                <select
                  value={degreeId}
                  onChange={(e) => setDegreeId(e.target.value)}
                  className="min-h-[38px] w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-[#102B55]"
                >
                  <option value="">All Degrees</option>
                  {lookups.degrees.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-[10px] font-bold uppercase text-slate-600">
                  Preferred Role
                </span>
                <select
                  value={roleId}
                  onChange={(e) => setRoleId(e.target.value)}
                  className="min-h-[38px] w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-[#102B55]"
                >
                  <option value="">All Roles</option>
                  {lookups.job_roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-4 pt-1">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-[#102B55]">
              <input
                type="checkbox"
                checked={sendEmail}
                onChange={(e) => setSendEmail(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#0866F5]"
              />
              Email
            </label>

            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-[#102B55]">
              <input
                type="checkbox"
                checked={sendPush}
                onChange={(e) => setSendPush(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#0866F5]"
              />
              Push (FCM)
            </label>
          </div>

          <button
            type="submit"
            disabled={sending}
            className="inline-flex items-center gap-2 rounded-full bg-[#102B55] px-6 py-2.5 text-xs font-bold text-white transition hover:bg-[#0866F5] disabled:opacity-60"
          >
            {sending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            <span>{sending ? "Queueing..." : "Send Broadcast"}</span>
          </button>
        </form>

        {/* Delivery History */}
        <section className="surface overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h2 className="text-sm font-bold text-[#102B55]">
              Broadcast Delivery History
            </h2>
            <button
              type="button"
              onClick={() => void loadHistory()}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-[#102B55] hover:bg-slate-50"
            >
              <RefreshCw className="h-3 w-3" />
              Refresh
            </button>
          </div>

          {loading ? (
            <div className="p-8 text-center text-xs text-slate-500">
              Loading broadcast history...
            </div>
          ) : items.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No broadcasts queued yet.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {items.map((item) => (
                <li key={item.id} className="space-y-2 px-5 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[#102B55]">
                      {item.title}
                    </span>
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                          item.status === "completed"
                            ? "bg-emerald-100 text-emerald-800"
                            : item.status === "failed"
                              ? "bg-red-100 text-red-800"
                              : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {item.status}
                      </span>
                      <button
                        type="button"
                        aria-label={`Delete broadcast ${item.title}`}
                        title="Delete broadcast"
                        onClick={() => setPendingDelete(item)}
                        className="rounded-lg border border-slate-200 p-1.5 text-red-600 transition hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="line-clamp-2 text-xs text-slate-600">
                    {item.message}
                  </p>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-medium text-slate-500">
                    <span>Channels: {item.channels.join(", ")}</span>
                    <span>Audience: {item.audience}</span>
                    <span>Targeted: {item.delivery_counts.targeted}</span>
                    <span>
                      Email: {item.delivery_counts.email_sent} sent /{" "}
                      {item.delivery_counts.email_failed} failed
                    </span>
                    <span>
                      Push: {item.delivery_counts.push_sent} sent /{" "}
                      {item.delivery_counts.push_failed} failed
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={pendingDelete !== null}
        busy={deleting}
        title="Delete broadcast?"
        message={
          pendingDelete
            ? `"${pendingDelete.title}" will be permanently removed from broadcast history.`
            : ""
        }
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
