"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Mail, MapPin, Phone, ShieldCheck } from "lucide-react";
import { Navbar } from "@/components/common/Navbar";
import { Footer } from "@/components/common/Footer";
import { AdSlot } from "@/components/common/AdSlot";
import { getAuthApiBaseUrl } from "@/features/auth/services/auth.service";
import { useSiteConfig } from "@/features/content/components/SiteConfigContext";
import {
  STATIC_PAGE_FALLBACKS,
  type StaticPageData,
  type StaticPageSlug,
} from "@/features/content/static-page-fallbacks";

export type { StaticPageSlug, StaticPageData };

export default function StaticPageView({
  slug,
  initial = null,
  initialUnpublished = false,
}: {
  slug: StaticPageSlug;
  initial?: StaticPageData | null;
  initialUnpublished?: boolean;
}) {
  const config = useSiteConfig();
  const [page, setPage] = useState<StaticPageData>(
    initial ?? STATIC_PAGE_FALLBACKS[slug],
  );
  const [isUnpublished, setIsUnpublished] = useState(initialUnpublished);

  useEffect(() => {
    if (initial || initialUnpublished) {
      return;
    }
    let active = true;
    const baseUrl = getAuthApiBaseUrl();
    if (!baseUrl) {
      return;
    }

    fetch(`${baseUrl}/api/v1/pages/${slug}`, { cache: "no-store" })
      .then(async (r) => {
        if (r.status === 404) {
          return { notFound: true, res: null };
        }
        return { notFound: false, res: r.ok ? await r.json() : null };
      })
      .then(({ notFound, res }) => {
        if (!active) return;
        if (notFound) {
          setIsUnpublished(true);
          return;
        }
        if (res?.data?.title) {
          const incoming = res.data as StaticPageData;
          setIsUnpublished(false);
          setPage(incoming);
          if (incoming.meta_title || incoming.title) {
            document.title = `${incoming.meta_title || incoming.title} | ${config.site_name}`;
          }
        }
      })
      .catch(() => {
        // Keep fallback copy visible if API is unreachable
      });

    return () => {
      active = false;
    };
  }, [slug, config.site_name, initial, initialUnpublished]);

  const effectiveEmail =
    page.contact_details?.email?.trim() || config.support_email;
  const effectivePhone = page.contact_details?.phone?.trim() || "";
  const effectiveAddress = page.contact_details?.address?.trim() || "";
  const effectiveResponseTime =
    page.contact_details?.response_time?.trim() || "1–2 business days";

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-[#EFF7FF] via-[#F5F7FA] to-white text-[#102B55] pb-[calc(4.75rem+env(safe-area-inset-bottom))] lg:pb-0">
      <Navbar />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-8 sm:py-12">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0866F5] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Home</span>
        </Link>

        <article className="relative mt-4 overflow-hidden rounded-[28px] border border-[#0866F5]/15 bg-white p-6 shadow-[0_20px_50px_-30px_rgba(16,43,85,0.22)] sm:p-10">
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#FF8A00] via-[#0866F5] to-[#12B76A]"
          />

          {isUnpublished ? (
            <div className="py-10 text-center">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                {config.site_name}
              </p>
              <h1 className="font-display mt-2 text-2xl font-extrabold text-[#102B55]">
                This Page Is Currently Unavailable
              </h1>
              <p className="mt-2 text-sm text-slate-600">
                This page has been temporarily unpublished by the administrator.
              </p>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0866F5]">
                <ShieldCheck className="h-4 w-4" />
                <span>
                  {config.site_name}
                  {page.badge_label ? ` • ${page.badge_label}` : ""}
                </span>
              </div>

              <h1 className="font-display mt-2 text-2xl font-extrabold tracking-tight text-[#102B55] sm:text-4xl">
                {page.title}
              </h1>

              {page.subtitle && (
                <p className="mt-3 text-sm font-medium leading-relaxed text-slate-600 sm:text-base">
                  {page.subtitle}
                </p>
              )}

              <div
                className="prose prose-slate mt-6 max-w-none space-y-4 text-sm leading-relaxed text-slate-700 sm:text-base [&_p]:leading-7 [&_strong]:text-[#102B55] [&_a]:text-[#0866F5] [&_a]:underline"
                dangerouslySetInnerHTML={{ __html: page.content }}
              />

              {slug === "contact" && (
                <div className="mt-8 space-y-4 rounded-2xl border border-[#DCE6F5] bg-[#EFF7FF]/70 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-bold text-[#102B55]">
                        Support &amp; Official Corrections Desk
                      </p>
                      <p className="mt-1 text-xs text-slate-600">
                        Response time: {effectiveResponseTime}
                      </p>
                    </div>
                    <a
                      href={`mailto:${effectiveEmail}`}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#0866F5] px-5 text-sm font-bold text-white transition hover:bg-[#0654CC]"
                    >
                      <Mail className="h-4 w-4" />
                      <span>{effectiveEmail}</span>
                    </a>
                  </div>

                  {(effectivePhone || effectiveAddress) && (
                    <div className="grid gap-3 border-t border-blue-200/60 pt-3 text-xs text-slate-700 sm:grid-cols-2">
                      {effectivePhone && (
                        <div className="flex items-center gap-2">
                          <Phone className="h-4 w-4 text-[#0866F5]" />
                          <span className="font-semibold text-[#102B55]">
                            {effectivePhone}
                          </span>
                        </div>
                      )}
                      {effectiveAddress && (
                        <div className="flex items-start gap-2">
                          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#0866F5]" />
                          <span>{effectiveAddress}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </article>

        <AdSlot placement="static_page" />
      </main>

      <Footer />
    </div>
  );
}
