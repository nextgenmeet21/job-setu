"use client";

import { useState } from "react";
import {
  getAuthApiBaseUrl,
  parseAuthErrorResponse,
} from "@/features/auth/services/auth.service";

export function DataExportSection() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDownload = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`${getAuthApiBaseUrl()}/api/v1/profile/export`, {
        credentials: "include",
        cache: "no-store",
        headers: { Accept: "application/json" },
      });
      if (!res.ok) {
        throw await parseAuthErrorResponse(res);
      }
      const url = URL.createObjectURL(await res.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = `jobsetu-my-data-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not download your data.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="surface p-5 sm:p-8">
      <h2 className="text-base font-extrabold text-[#102B55]">Download my data</h2>
      <p className="mt-1.5 text-xs text-slate-600">
        Get a copy of your account, profile, saved jobs and notification data as
        a JSON file.
      </p>
      {error && (
        <p role="alert" className="mt-2 text-xs font-bold text-red-600">
          {error}
        </p>
      )}
      <button
        type="button"
        onClick={() => void handleDownload()}
        disabled={busy}
        className="mt-4 inline-flex min-h-[44px] items-center rounded-full bg-[#0866F5] px-6 text-sm font-bold text-white disabled:opacity-50"
      >
        {busy ? "Preparing..." : "Download my data"}
      </button>
    </section>
  );
}
