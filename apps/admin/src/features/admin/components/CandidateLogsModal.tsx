"use client";

import { useEffect, useState } from "react";
import { Activity, Loader2, RefreshCw, X } from "lucide-react";
import {
  fetchAdminActivityLogs,
  type AdminActivityLogItem,
  type AdminCandidateItem,
} from "@/features/admin/services/admin.service";
import {
  formatActionBadge,
  formatActivityTimestamp,
  formatChangedFields,
} from "@/features/admin/utils/formatters";

interface CandidateLogsModalProps {
  candidate: Pick<AdminCandidateItem, "id" | "name" | "email">;
  onClose: () => void;
}

/** Modal displaying activity logs scoped to a single candidate (including IP and timestamps). */
export function CandidateLogsModal({ candidate, onClose }: CandidateLogsModalProps) {
  const [logs, setLogs] = useState<AdminActivityLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchAdminActivityLogs(60, "user", candidate.id)
      .then((items) => {
        if (!active) return;
        setLogs(items);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load user logs.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [candidate.id]);

  const handleRefresh = async () => {
    setLoading(true);
    setError(null);
    try {
      const items = await fetchAdminActivityLogs(60, "user", candidate.id);
      setLogs(items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load user logs.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Activity logs for ${candidate.name || candidate.email}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#EFF7FF] text-[#0866F5]">
              <Activity className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-bold text-[#102B55]">
                {candidate.name || "Unnamed Candidate"} — User Logs
              </h2>
              <p className="text-xs text-slate-500">{candidate.email}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleRefresh()}
              disabled={loading}
              title="Refresh logs"
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#102B55] hover:bg-slate-50 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              aria-label="Close"
              onClick={onClose}
              className="rounded-full border border-slate-300 p-1.5 text-slate-600 hover:bg-slate-50"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-600">
              <Loader2 className="h-4 w-4 animate-spin text-[#0866F5]" />
              Loading user logs...
            </div>
          ) : error ? (
            <p role="alert" className="py-8 text-center text-xs font-semibold text-red-600">
              {error}
            </p>
          ) : logs.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-500">
              No activity logs recorded for this user yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-2 pr-4">Action</th>
                    <th className="py-2 pr-4">Description</th>
                    <th className="py-2 pr-4">Details</th>
                    <th className="py-2 text-right">Time (IST)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {logs.map((item) => {
                    const badge = formatActionBadge(item.action);
                    const changed = formatChangedFields(item.changes);
                    const timeInfo = formatActivityTimestamp(item.created_at);
                    return (
                      <tr key={item.id}>
                        <td className="py-2.5 pr-4 align-top">
                          <span
                            className={`inline-flex min-w-[60px] items-center justify-center rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${badge.cls}`}
                          >
                            {badge.label}
                          </span>
                        </td>
                        <td className="py-2.5 pr-4 align-top font-medium text-[#102B55]">
                          {item.description || item.action}
                          <div className="mt-0.5 text-[11px] font-normal text-slate-500">
                            {item.subject_type}
                            {item.ip_address ? ` · IP ${item.ip_address}` : ""}
                          </div>
                        </td>
                        <td className="py-2.5 pr-4 align-top">
                          {changed.length === 0 ? (
                            <span className="text-slate-400">—</span>
                          ) : (
                            <div className="flex flex-wrap gap-1">
                              {changed.map((f) => (
                                <span
                                  key={f}
                                  className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] text-slate-700"
                                >
                                  {f}
                                </span>
                              ))}
                            </div>
                          )}
                        </td>
                        <td
                          className="cursor-help py-2.5 text-right align-top text-slate-600 tabular-nums"
                          title={timeInfo.fullIst}
                        >
                          <time dateTime={item.created_at ?? undefined}>{timeInfo.relative}</time>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
