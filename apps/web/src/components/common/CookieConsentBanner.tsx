"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { useLanguage } from "@/features/content/components/LanguageContext";

const CONSENT_KEY = "job_setu_cookie_consent";
const CONSENT_EVENT = "jobsetu:cookie-consent";

function subscribeConsent(onStoreChange: () => void): () => void {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(CONSENT_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(CONSENT_EVENT, onStoreChange);
  };
}

function getClientConsentState(): "pending" | "set" {
  try {
    return window.localStorage.getItem(CONSENT_KEY) ? "set" : "pending";
  } catch {
    return "set";
  }
}

function getServerConsentState(): "pending" | "set" {
  // Stay hidden during SSR so hydration always matches until client inspects storage.
  return "set";
}

export function CookieConsentBanner() {
  const { t } = useLanguage();
  const state = useSyncExternalStore(
    subscribeConsent,
    getClientConsentState,
    getServerConsentState,
  );

  const choose = (choice: "all" | "essential") => {
    try {
      window.localStorage.setItem(CONSENT_KEY, choice);
      window.dispatchEvent(new Event(CONSENT_EVENT));
    } catch {
      // Ignore storage errors.
    }
  };

  if (state !== "pending") return null;

  return (
    <div
      role="dialog"
      aria-label={t("cookies.title")}
      className="fixed right-4 bottom-20 left-4 z-50 mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white/95 p-4 shadow-xl backdrop-blur-md lg:right-6 lg:bottom-5 lg:left-auto"
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-[#EFF7FF] text-[#0866F5]">
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1 space-y-2">
          <p className="text-xs font-extrabold text-[#102B55]">
            {t("cookies.title")}
          </p>
          <p className="text-xs leading-relaxed text-slate-600">
            {t("cookies.body")}{" "}
            <Link href="/privacy" className="font-semibold text-[#0866F5] hover:underline">
              Privacy Policy
            </Link>
            .
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => choose("all")}
              className="rounded-full bg-[#102B55] px-4 py-1.5 text-xs font-bold text-white transition hover:bg-[#0866F5]"
            >
              {t("cookies.accept")}
            </button>
            <button
              type="button"
              onClick={() => choose("essential")}
              className="rounded-full border border-slate-200 bg-white px-4 py-1.5 text-xs font-bold text-[#102B55] transition hover:bg-slate-50"
            >
              {t("cookies.essential")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
