"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, ShieldAlert } from "lucide-react";
import {
  clearCandidatePortalActive,
  logoutAllCandidates,
  logoutCandidate,
} from "@/features/auth/services/auth.service";
import { clearCandidateProfileCache } from "@/features/profile/services/profile.service";
import { invalidateJobsCaches } from "@/services/stats.service";

export function SessionSecuritySection() {
  const router = useRouter();
  const [confirmingAll, setConfirmingAll] = useState(false);
  const [busy, setBusy] = useState<"single" | "all" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const finishLogout = () => {
    clearCandidatePortalActive();
    clearCandidateProfileCache();
    invalidateJobsCaches();
    router.replace("/");
    router.refresh();
  };

  const handleLogoutSingle = async () => {
    setBusy("single");
    setError(null);
    try {
      await logoutCandidate();
      finishLogout();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign out.");
      setBusy(null);
    }
  };

  const handleLogoutAll = async () => {
    setBusy("all");
    setError(null);
    try {
      await logoutAllCandidates();
      finishLogout();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not log out from all devices.",
      );
      setBusy(null);
    }
  };

  return (
    <section className="surface p-5 sm:p-8">
      <h2 className="text-base font-extrabold text-[#0B192C]">
        Sessions &amp; Sign Out
      </h2>
      <p className="mt-1.5 text-xs text-slate-600">
        Sign out of this browser, or revoke every active Job Setu session on all
        your phones and computers.
      </p>

      {error && (
        <p role="alert" className="mt-3 text-xs font-bold text-red-700">
          {error}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => void handleLogoutSingle()}
          disabled={busy !== null}
          className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full border border-slate-300 bg-white px-5 text-sm font-bold text-[#0B192C] transition hover:border-[#2563EB] hover:text-[#2563EB] disabled:opacity-50"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span>{busy === "single" ? "Signing out..." : "Log out"}</span>
        </button>

        {!confirmingAll ? (
          <button
            type="button"
            onClick={() => setConfirmingAll(true)}
            disabled={busy !== null}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full border border-amber-300 bg-amber-50 px-5 text-sm font-bold text-[#C2410C] transition hover:bg-amber-100 disabled:opacity-50"
          >
            <ShieldAlert className="h-4 w-4" aria-hidden="true" />
            <span>Log out of all devices</span>
          </button>
        ) : (
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-2.5">
            <span className="text-xs font-semibold text-[#0B192C]">
              Revoke all active sessions?
            </span>
            <button
              type="button"
              onClick={() => void handleLogoutAll()}
              disabled={busy !== null}
              className="inline-flex min-h-[40px] cursor-pointer items-center rounded-full bg-[#C2410C] px-4 text-xs font-bold text-white transition hover:bg-[#9A3412] disabled:opacity-50"
            >
              {busy === "all" ? "Revoking..." : "Yes, log out all"}
            </button>
            <button
              type="button"
              onClick={() => setConfirmingAll(false)}
              disabled={busy !== null}
              className="inline-flex min-h-[40px] cursor-pointer items-center rounded-full border border-slate-300 bg-white px-4 text-xs font-bold text-[#0B192C] transition hover:bg-slate-50"
            >
              Cancel
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
