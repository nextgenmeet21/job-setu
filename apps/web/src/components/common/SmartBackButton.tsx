"use client";

import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

export function SmartBackButton({
  fallbackHref,
  label = "Back",
  className = "",
}: {
  fallbackHref: string;
  label?: string;
  className?: string;
}) {
  const router = useRouter();

  const handleBack = () => {
    if (typeof window !== "undefined") {
      const hasSameOriginReferrer = (() => {
        try {
          if (!document.referrer) return false;
          return new URL(document.referrer).origin === window.location.origin;
        } catch {
          return false;
        }
      })();

      if (window.history.length > 1 && (hasSameOriginReferrer || !document.referrer)) {
        router.back();
        return;
      }
    }
    router.push(fallbackHref);
  };

  return (
    <button
      type="button"
      onClick={handleBack}
      className={
        className ||
        "inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-1.5 text-xs font-bold text-[#0B192C] shadow-xs transition hover:border-[#2563EB] hover:bg-[#EFF6FF] hover:text-[#2563EB]"
      }
    >
      <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}
