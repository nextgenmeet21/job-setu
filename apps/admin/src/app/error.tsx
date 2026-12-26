"use client";

import { AlertCircle, RotateCcw } from "lucide-react";

export default function AdminError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F8FAFC] px-4 py-12">
      <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-[#F97316]">
          <AlertCircle className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="font-display mt-4 text-xl font-extrabold text-[#0B192C]">
          Admin Console Error
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          An unexpected error occurred while loading this view. Retry to reload
          the console safely.
        </p>
        <button
          type="button"
          onClick={() => reset()}
          className="mt-6 inline-flex h-11 cursor-pointer items-center gap-2 rounded-full bg-[#2563EB] px-6 text-sm font-bold text-white transition hover:bg-[#1D4ED8]"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          <span>Retry</span>
        </button>
      </div>
    </main>
  );
}
