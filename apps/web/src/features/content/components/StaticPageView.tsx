"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Mail, ShieldCheck } from "lucide-react";
import { Navbar } from "@/components/common/Navbar";
import { Footer } from "@/components/common/Footer";
import { getAuthApiBaseUrl } from "@/features/auth/services/auth.service";

export type StaticPageSlug =
  | "about"
  | "privacy"
  | "terms"
  | "disclaimer"
  | "contact";

interface PageData {
  slug: StaticPageSlug;
  title: string;
  content: string;
  meta_description: string | null;
}

interface SiteConfig {
  site_name: string;
  support_email: string;
  disclaimer_text: string;
}

const FALLBACK_PAGES: Record<StaticPageSlug, PageData> = {
  about: {
    slug: "about",
    title: "About Job Setu",
    meta_description:
      "Learn how Job Setu helps candidates discover verified Government, PSU, and Public Sector Bank IT jobs across India.",
    content:
      "<p><strong>Job Setu</strong> is an independent Indian Government IT Job Discovery Platform built to help software developers, network engineers, cybersecurity analysts, and IT officers discover verified public-sector recruitment drives in one place.</p><p>Notifications are sourced from official Central and State recruitment portals (.gov.in / .nic.in), Public Sector Undertakings (PSUs), and Public Sector Banks with direct official links.</p>",
  },
  privacy: {
    slug: "privacy",
    title: "Privacy Policy",
    meta_description:
      "How Job Setu handles candidate personal data in compliance with DPDP Act 2023.",
    content:
      "<p>Job Setu collects candidate profile details, education records, and resumes solely to evaluate job eligibility and deliver requested alerts.</p><p>Resumes are stored privately using short-lived signed downloads. Per the Digital Personal Data Protection (DPDP) Act 2023, you can manage or delete your account anytime from your Profile page.</p>",
  },
  terms: {
    slug: "terms",
    title: "Terms of Service",
    meta_description: "Terms of using the Job Setu platform.",
    content:
      "<p>By using Job Setu, you agree to enter accurate profile and eligibility information and always verify recruitment dates and requirements on the official hiring department website before applying.</p>",
  },
  disclaimer: {
    slug: "disclaimer",
    title: "Official Sources & Disclaimer",
    meta_description:
      "Job Setu is an independent platform not affiliated with any government department.",
    content:
      "<p><strong>Disclaimer:</strong> Job Setu is an independent platform and is <strong>not affiliated with any Central or State Government ministry, department, PSU, or recruitment commission</strong>.</p><p>Candidates should verify every official recruitment PDF and deadline directly on the hiring organisation's official portal.</p>",
  },
  contact: {
    slug: "contact",
    title: "Contact Us",
    meta_description: "Contact the Job Setu team for corrections or data privacy queries.",
    content:
      "<p>Have feedback, a broken official notification link, or a DPDP data request? Reach our support desk via the email below and our team will respond promptly.</p>",
  },
};

export default function StaticPageView({ slug }: { slug: StaticPageSlug }) {
  const [page, setPage] = useState<PageData>(FALLBACK_PAGES[slug]);
  const [config, setConfig] = useState<SiteConfig>({
    site_name: "Job Setu",
    support_email: "support@jobsetu.in",
    disclaimer_text:
      "Job Setu is an independent platform and is not affiliated with any government department.",
  });
  useEffect(() => {
    let active = true;
    const baseUrl = getAuthApiBaseUrl();
    if (!baseUrl) {
      return;
    }

    Promise.all([
      fetch(`${baseUrl}/api/v1/pages/${slug}`).then((r) => (r.ok ? r.json() : null)),
      fetch(`${baseUrl}/api/v1/config`).then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([pageRes, cfgRes]) => {
        if (!active) return;
        if (pageRes?.data?.title) {
          setPage(pageRes.data as PageData);
        }
        if (cfgRes?.data?.site_name) {
          setConfig(cfgRes.data as SiteConfig);
        }
      })
      .catch(() => {
        // Keep fallback copy visible if API is unreachable
      });

    return () => {
      active = false;
    };
  }, [slug]);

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

          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0866F5]">
            <ShieldCheck className="h-4 w-4" />
            <span>{config.site_name}</span>
          </div>

          <h1 className="font-display mt-2 text-2xl font-extrabold tracking-tight text-[#102B55] sm:text-4xl">
            {page.title}
          </h1>

          <div
            className="prose prose-slate mt-6 max-w-none space-y-4 text-sm leading-relaxed text-slate-700 sm:text-base [&_p]:leading-7 [&_strong]:text-[#102B55] [&_a]:text-[#0866F5] [&_a]:underline"
            dangerouslySetInnerHTML={{ __html: page.content }}
          />

          {slug === "contact" && (
            <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#DCE6F5] bg-[#EFF7FF]/70 p-5">
              <div>
                <p className="text-sm font-bold text-[#102B55]">
                  Support &amp; Official Corrections Desk
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  Response time: 1–2 business days
                </p>
              </div>
              <a
                href={`mailto:${config.support_email}`}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#0866F5] px-5 text-sm font-bold text-white transition hover:bg-[#0654CC]"
              >
                <Mail className="h-4 w-4" />
                <span>{config.support_email}</span>
              </a>
            </div>
          )}
        </article>
      </main>

      <Footer />
    </div>
  );
}
