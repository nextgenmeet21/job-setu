"use client";

import { useEffect, useState } from "react";
import { Activity, Loader2, X } from "lucide-react";
import {
  fetchAdminJobActivity,
  type AdminJobActivityItem,
} from "@/features/admin/services/admin.service";
import {
  formatActionBadge,
  formatActivityTimestamp,
} from "@/features/admin/utils/formatters";

interface JobActivityModalProps {
  job: { id: string; title: string };
  onClose: () => void;
}

/** Modal listing the admin actions recorded against a single job. */
export function JobActivityModal({ job, onClose }: JobActivityModalProps) {
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<AdminJobActivityItem[]>([]);
  const [lastPage, setLastPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchAdminJobActivity(job.id, page)
      .then((res) => {
        if (!active) return;
        setItems(res.items);
        setLastPage(res.meta.last_page);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load job activity.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [job.id, page]);

  const goTo = (next: number) => {
    setLoading(true);
    setPage(next);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Activity for ${job.title}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#EFF6FF] text-[#2563EB]">
              <Activity className="h-4 w-4" aria-hidden="true" />
            </span>
            <h2 className="text-base font-bold text-[#0B192C]">{job.title} — Activity</h2>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="rounded-full border border-slate-300 p-1.5 text-slate-600 hover:bg-slate-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-600">
              <Loader2 className="h-4 w-4 animate-spin text-[#2563EB]" />
              Loading activity...
            </div>
          ) : error ? (
            <p role="alert" className="py-8 text-center text-xs font-semibold text-red-600">
              {error}
            </p>
          ) : items.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-500">
              No activity recorded for this job yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-2 pr-4">Action</th>
                    <th className="py-2 pr-4">Description</th>
                    <th className="py-2 pr-4">Admin</th>
                    <th className="py-2 text-right">Time (IST)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((item) => {
                    const badge = formatActionBadge(item.action);
                    const time = formatActivityTimestamp(item.created_at);
                    return (
                      <tr key={item.id}>
                        <td className="py-2.5 pr-4 align-top">
                          <span
                            className={`inline-flex min-w-[60px] justify-center rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${badge.cls}`}
                          >
                            {badge.label}
                          </span>
                        </td>
                        <td className="py-2.5 pr-4 align-top font-medium text-[#0B192C]">
                          {item.description || item.action}
                        </td>
                        <td className="py-2.5 pr-4 align-top text-slate-600">
                          {item.admin_name || "—"}
                        </td>
                        <td className="py-2.5 text-right align-top text-slate-600 tabular-nums">
                          <time dateTime={item.created_at ?? undefined}>{time.fullIst}</time>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {lastPage > 1 && (
          <div className="flex items-center justify-between border-t border-slate-200 px-5 py-3 text-xs text-slate-600">
            <span>
              Page {page} of {lastPage}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={loading || page <= 1}
                onClick={() => goTo(page - 1)}
                className="rounded-full border border-slate-300 px-3 py-1 font-semibold disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={loading || page >= lastPage}
                onClick={() => goTo(page + 1)}
                className="rounded-full border border-slate-300 px-3 py-1 font-semibold disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
