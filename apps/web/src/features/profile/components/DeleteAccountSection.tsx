"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { deleteCandidateAccount } from "@/features/auth/services/auth.service";

export function DeleteAccountSection() {
  const router = useRouter();
  const [confirmText, setConfirmText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDelete = async () => {
    setBusy(true);
    setError(null);
    try {
      await deleteCandidateAccount();
      router.replace("/");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete your account.");
      setBusy(false);
    }
  };

  return (
    <section className="surface border border-red-200 p-5 sm:p-8">
      <h2 className="text-base font-extrabold text-red-700">Delete account</h2>
      <p className="mt-1.5 text-xs text-slate-600">
        Your resume is removed now and your account is permanently deleted after 30
        days. Sign in with Email OTP within 30 days to restore your account.
      </p>
      <label className="mt-4 block text-xs font-bold text-[#102B55]">
        Type DELETE to confirm
        <input
          value={confirmText}
          onChange={(event) => setConfirmText(event.target.value)}
          className="mt-1.5 block min-h-[44px] w-full max-w-xs rounded-xl border border-slate-200 px-3 text-sm"
        />
      </label>
      {error && (
        <p role="alert" className="mt-2 text-xs font-bold text-red-600">
          {error}
        </p>
      )}
      <button
        type="button"
        onClick={() => void handleDelete()}
        disabled={busy || confirmText !== "DELETE"}
        className="mt-4 inline-flex min-h-[44px] items-center rounded-full bg-red-600 px-6 text-sm font-bold text-white disabled:opacity-50"
      >
        {busy ? "Deleting..." : "Delete my account"}
      </button>
    </section>
  );
}
