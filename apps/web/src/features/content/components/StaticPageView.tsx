"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Mail, MapPin, Phone, ShieldCheck } from "lucide-react";
import { Navbar } from "@/components/common/Navbar";
import { Footer } from "@/components/common/Footer";
import { AdSlot } from "@/components/common/AdSlot";
import { getAuthApiBaseUrl } from "@/features/auth/services/auth.service";
import { useSiteConfig } from "@/features/content/components/SiteConfigContext";

export type StaticPageSlug =
  | "about"
  | "privacy"
  | "terms"
  | "disclaimer"
  | "contact";

interface ContactDetails {
  email: string;
  phone: string;
  address: string;
  response_time: string;
}

interface PageData {
  slug: StaticPageSlug;
  title: string;
  badge_label: string | null;
  subtitle: string | null;
  content: string;
  meta_title: string | null;
  meta_description: string | null;
  contact_details: ContactDetails;
}

const FALLBACK_PAGES: Record<StaticPageSlug, PageData> = {
  about: {
    slug: "about",
    title: "About Job Setu",
    badge_label: "About Platform",
    subtitle:
      "Connecting software developers, cybersecurity analysts, and IT engineers with verified public-sector tech roles across India.",
    meta_title: "About Job Setu",
    meta_description:
      "Learn how Job Setu helps candidates discover verified Government, PSU, and Public Sector Bank IT jobs across India.",
    contact_details: { email: "", phone: "", address: "", response_time: "1–2 business days" },
    content:
      "<p><strong>Job Setu</strong> is an independent Indian Government IT Job Discovery Platform built to help software developers, network engineers, cybersecurity analysts, and IT officers discover verified public-sector recruitment drives in one place.</p><p>Notifications are sourced from official Central and State recruitment portals (.gov.in / .nic.in), Public Sector Undertakings (PSUs), and Public Sector Banks with direct official links.</p>",
  },
  privacy: {
    slug: "privacy",
    title: "Privacy Policy",
    badge_label: "DPDP Act 2023 Compliant",
    subtitle:
      "How candidate personal details, educational qualifications, and resumes are protected and managed.",
    meta_title: "Privacy Policy",
    meta_description:
      "How Job Setu handles candidate personal data in compliance with DPDP Act 2023.",
    contact_details: { email: "", phone: "", address: "", response_time: "1–2 business days" },
    content:
      "<p>Job Setu collects candidate profile details, education records, and resumes solely to evaluate job eligibility and deliver requested alerts.</p><p>Resumes are stored privately using short-lived signed downloads. Per the Digital Personal Data Protection (DPDP) Act 2023, you can manage or delete your account anytime from your Profile page.</p>",
  },
  terms: {
    slug: "terms",
    title: "Terms of Service",
    badge_label: "Platform Terms",
    subtitle:
      "Rules and candidate responsibilities when discovering public-sector IT notifications on Job Setu.",
    meta_title: "Terms of Service",
    meta_description: "Terms of using the Job Setu platform.",
    contact_details: { email: "", phone: "", address: "", response_time: "1–2 business days" },
    content:
      "<p>By using Job Setu, you agree to enter accurate profile and eligibility information and always verify recruitment dates and requirements on the official hiring department website before applying.</p>",
  },
  disclaimer: {
    slug: "disclaimer",
    title: "Official Sources & Disclaimer",
    badge_label: "Independence Notice",
    subtitle:
      "Clear disclosure of non-affiliation with government agencies and verification guidance.",
    meta_title: "Official Sources & Disclaimer",
    meta_description:
      "Job Setu is an independent platform not affiliated with any government department.",
    contact_details: { email: "", phone: "", address: "", response_time: "1–2 business days" },
    content:
      "<p><strong>Disclaimer:</strong> Job Setu is an independent platform and is <strong>not affiliated with any Central or State Government ministry, department, PSU, or recruitment commission</strong>.</p><p>Candidates should verify every official recruitment PDF and deadline directly on the hiring organisation's official portal.</p>",
  },
  contact: {
    slug: "contact",
    title: "Contact Us",
    badge_label: "Support & Corrections Desk",
    subtitle:
      "Report broken official links, request DPDP data actions, or reach the Job Setu support team.",
    meta_title: "Contact Us",
    meta_description: "Contact the Job Setu team for corrections or data privacy queries.",
    contact_details: { email: "", phone: "", address: "", response_time: "1–2 business days" },
    content:
      "<p>Have feedback, a broken official notification link, or a DPDP data request? Reach our support desk using the contact card below and our team will respond promptly.</p>",
  },
};

export default function StaticPageView({ slug }: { slug: StaticPageSlug }) {
  const config = useSiteConfig();
  const [page, setPage] = useState<PageData>(FALLBACK_PAGES[slug]);
  const [isUnpublished, setIsUnpublished] = useState(false);

  useEffect(() => {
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
          const incoming = res.data as PageData;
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
  }, [slug, config.site_name]);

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
