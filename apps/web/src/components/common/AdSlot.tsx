"use client";

import { useEffect, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, Megaphone, Sparkles } from "lucide-react";
import {
  sanitizePublicImageUrl,
  sanitizePublicUrl,
  useSiteConfig,
  type AdPlacementSlot,
  type PublicAdSlotConfig,
} from "@/features/content/components/SiteConfigContext";

declare global {
  interface Window {
    adsbygoogle?: Array<Record<string, unknown>>;
  }
}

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

function getClientConsent(): string | null {
  try {
    return window.localStorage.getItem(CONSENT_KEY);
  } catch {
    return null;
  }
}

function getServerConsent(): string | null {
  return null;
}

function splitAdUnit(adUnitId: string): { client: string | null; slot: string | null } {
  const trimmed = adUnitId.trim();
  if (trimmed.includes("/")) {
    const [client, slot] = trimmed.split("/");
    return {
      client: client?.startsWith("ca-pub-") ? client : null,
      slot: slot || null,
    };
  }
  return { client: null, slot: trimmed || null };
}

function normalizePathToken(path: string): string {
  const clean = path.trim().toLowerCase();
  if (clean.length > 1 && clean.endsWith("/")) {
    return clean.slice(0, -1);
  }
  return clean;
}

function matchRoutePattern(
  pattern: string | null,
  pathname: string,
): "exact" | "wildcard" | null {
  if (!pattern) return null;
  const cleanPath = normalizePathToken(pathname);
  const tokens = pattern
    .split(",")
    .map((t) => normalizePathToken(t))
    .filter(Boolean);

  let matchedWildcard = false;
  for (const token of tokens) {
    if (token === "*") {
      matchedWildcard = true;
      continue;
    }
    if (token.endsWith("/*")) {
      const prefix = token.slice(0, -1);
      if (cleanPath.startsWith(prefix)) {
        matchedWildcard = true;
      }
      continue;
    }
    if (token === cleanPath) {
      return "exact";
    }
  }
  return matchedWildcard ? "wildcard" : null;
}

function resolveAdForContext(
  placement: AdPlacementSlot,
  pathname: string,
  ads: ReturnType<typeof useSiteConfig>["ads"],
  adItems: PublicAdSlotConfig[] | undefined,
): PublicAdSlotConfig | null {
  if (adItems?.length) {
    const exactMatch = adItems.find(
      (item) => item.is_enabled && matchRoutePattern(item.page_path, pathname) === "exact",
    );
    if (exactMatch) return exactMatch;

    const wildcardMatch = adItems.find(
      (item) =>
        item.is_enabled && matchRoutePattern(item.page_path, pathname) === "wildcard",
    );
    if (wildcardMatch) return wildcardMatch;
  }

  const slotMatch = ads?.[placement];
  if (!slotMatch?.is_enabled) return null;
  if (slotMatch.page_path?.trim()) {
    return matchRoutePattern(slotMatch.page_path, pathname) ? slotMatch : null;
  }
  return slotMatch;
}

export function AdSlot({
  placement,
  className = "",
}: {
  placement: AdPlacementSlot;
  className?: string;
}) {
  const pathname = usePathname() || "/";
  const { ads, ad_items } = useSiteConfig();
  const consentChoice = useSyncExternalStore(
    subscribeConsent,
    getClientConsent,
    getServerConsent,
  );

  const config = resolveAdForContext(placement, pathname, ads, ad_items);
  const isNetworkAd = Boolean(
    config?.is_enabled && config.provider !== "manual",
  );
  const { client, slot } =
    isNetworkAd && config?.ad_unit_id
      ? splitAdUnit(config.ad_unit_id)
      : { client: null, slot: null };
  const allowPersonalizedAds = consentChoice !== "essential";

  useEffect(() => {
    if (!isNetworkAd || !client || !slot) return;
    if (
      !document.querySelector(
        `script[src*="pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"]`,
      )
    ) {
      const s = document.createElement("script");
      s.async = true;
      s.crossOrigin = "anonymous";
      s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(client)}`;
      document.head.appendChild(s);
    }
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      // Ignore AdSense initialization errors when blocked by ad blockers.
    }
  }, [isNetworkAd, client, slot]);

  if (!config?.is_enabled) return null;

  if (config.provider === "manual") {
    const safeImage = config.image_url ? sanitizePublicImageUrl(config.image_url) : null;
    const safeTarget = config.target_url ? sanitizePublicUrl(config.target_url) : null;
    const ctaText = config.cta_text?.trim() || "Explore Now";

    return (
      <aside
        aria-label="Sponsored banner"
        className={`mx-auto my-6 w-full max-w-[1280px] px-4 sm:px-6 lg:px-0 ${className}`}
      >
        <div className="relative overflow-hidden rounded-[26px] border border-slate-200/90 bg-white shadow-[0_20px_50px_-32px_rgba(11,25,44,0.28)] transition-all duration-300 hover:-translate-y-0.5 hover:border-[#2563EB]/35 hover:shadow-[0_24px_55px_-28px_rgba(37,99,235,0.22)]">
          <div
            aria-hidden="true"
            className="h-[3px] w-full bg-gradient-to-r from-[#F97316] via-[#2563EB] to-[#10B981]"
          />

          <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-center">
              {safeImage ? (
                <div className="shrink-0 overflow-hidden rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-1 shadow-xs">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={safeImage}
                    alt={config.title ?? "Sponsored"}
                    referrerPolicy="no-referrer"
                    className="h-28 w-full rounded-xl object-cover sm:h-20 sm:w-32"
                  />
                </div>
              ) : (
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-[#2563EB]/15 bg-[#EFF6FF] text-[#2563EB] shadow-xs sm:h-16 sm:w-16">
                  <Sparkles className="h-6 w-6 sm:h-7 sm:w-7" aria-hidden="true" />
                </div>
              )}

              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-slate-600">
                    <Megaphone className="h-3 w-3 text-[#2563EB]" aria-hidden="true" />
                    Advertisement
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#2563EB]/20 bg-[#EFF6FF] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-[#2563EB]">
                    Sponsored
                  </span>
                </div>

                <h3 className="font-display text-base font-extrabold leading-snug text-[#0B192C] sm:text-lg">
                  {config.title || "Featured Career Resource"}
                </h3>

                {config.description && (
                  <p className="max-w-2xl text-xs leading-relaxed text-slate-600 sm:text-sm">
                    {config.description}
                  </p>
                )}
              </div>
            </div>

            {safeTarget && (
              <div className="shrink-0 border-t border-slate-100 pt-3 sm:border-t-0 sm:border-l sm:border-slate-100 sm:pt-0 sm:pl-6">
                {safeTarget.startsWith("/") ? (
                  <Link
                    href={safeTarget}
                    className="group/btn inline-flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-full bg-[#0B192C] pr-1.5 pl-5 text-xs font-bold text-white shadow-xs transition-colors duration-300 hover:bg-[#2563EB] sm:w-auto sm:text-sm"
                  >
                    <span>{ctaText}</span>
                    <span
                      aria-hidden="true"
                      className="grid h-8 w-8 place-items-center rounded-full bg-[#2563EB] text-white transition-all duration-500 group-hover/btn:rotate-45 group-hover/btn:bg-white group-hover/btn:text-[#2563EB]"
                    >
                      <ArrowUpRight className="h-4 w-4" />
                    </span>
                  </Link>
                ) : (
                  <a
                    href={safeTarget}
                    target="_blank"
                    rel="noopener noreferrer sponsored"
                    className="group/btn inline-flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-full bg-[#0B192C] pr-1.5 pl-5 text-xs font-bold text-white shadow-xs transition-colors duration-300 hover:bg-[#2563EB] sm:w-auto sm:text-sm"
                  >
                    <span>{ctaText}</span>
                    <span
                      aria-hidden="true"
                      className="grid h-8 w-8 place-items-center rounded-full bg-[#2563EB] text-white transition-all duration-500 group-hover/btn:rotate-45 group-hover/btn:bg-white group-hover/btn:text-[#2563EB]"
                    >
                      <ArrowUpRight className="h-4 w-4" />
                    </span>
                  </a>
                )}
              </div>
            )}
          </div>
        </div>
      </aside>
    );
  }

  return (
    <aside
      aria-label="Sponsored advertisement"
      className={`mx-auto my-6 w-full max-w-[1280px] px-4 sm:px-6 lg:px-0 ${className}`}
    >
      <div className="rounded-[24px] border border-slate-200/90 bg-white p-4 shadow-[0_14px_34px_-26px_rgba(11,25,44,0.22)] sm:p-5">
        <div className="mb-2.5 flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-slate-500">
            <Megaphone className="h-3 w-3 text-[#2563EB]" aria-hidden="true" />
            Advertisement
          </span>
        </div>

        {client && slot ? (
          <ins
            className="adsbygoogle block min-h-[90px]"
            style={{ display: "block" }}
            data-ad-client={client}
            data-ad-slot={slot}
            data-ad-format="auto"
            data-full-width-responsive="true"
            data-npa={allowPersonalizedAds ? undefined : "1"}
          />
        ) : (
          <div className="flex min-h-[84px] flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-slate-200 bg-[#F8FAFC] px-4 py-3 text-center">
            <p className="text-xs font-bold text-[#0B192C]">
              {config.provider === "admob" ? "Google AdMob" : "Google AdSense"} Placement Active ({config.placement})
            </p>
            <p className="text-[11px] text-slate-500">
              {config.ad_unit_id
                ? `Unit: ${config.ad_unit_id}`
                : "Add your Publisher / Slot ID or switch to Manual Banner in Admin Ads Studio."}
            </p>
          </div>
        )}
      </div>
    </aside>
  );
}
