"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, BriefcaseBusiness, ChevronRight, Loader2 } from "lucide-react";
import { Navbar } from "@/components/common/Navbar";
import { Footer } from "@/components/common/Footer";
import { AdSlot } from "@/components/common/AdSlot";
import { JobCard } from "@/components/ui/JobCard";
import type { JobListing } from "@/data/home-data";
import { fetchLookups, type MasterLookups } from "@/features/profile/services/profile.service";
import { getAuthApiBaseUrl } from "@/features/auth/services/auth.service";
import { normalizeJobRecord } from "@/services/stats.service";

export type HubKind = "state" | "qualification" | "role" | "organisation-type";

interface HubMeta {
  sectionLabel: string;
  queryParam: "location" | "qualification" | "category" | "organization";
  basePath: string;
}

const HUB_CONFIG: Record<HubKind, HubMeta> = {
  state: {
    sectionLabel: "States & UTs",
    queryParam: "location",
    basePath: "/states",
  },
  qualification: {
    sectionLabel: "Qualifications",
    queryParam: "qualification",
    basePath: "/qualifications",
  },
  role: {
    sectionLabel: "IT Job Roles",
    queryParam: "category",
    basePath: "/roles",
  },
  "organisation-type": {
    sectionLabel: "Organisation Sectors",
    queryParam: "organization",
    basePath: "/organisation-types",
  },
};

function humanizeSlug(slug: string): string {
  return decodeURIComponent(slug)
    .split("-")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function resolveHubOptions(
  kind: HubKind,
  lookups: MasterLookups | null,
): Array<{ name: string; slug: string }> {
  if (!lookups) return [];
  if (kind === "state") return lookups.states;
  if (kind === "qualification") return lookups.degrees;
  if (kind === "role") return lookups.job_roles;
  return lookups.organisation_types;
}

export default function HubJobsView({
  kind,
  slug,
}: {
  kind: HubKind;
  slug: string;
}) {
  const cfg = HUB_CONFIG[kind];
  const [title, setTitle] = useState(humanizeSlug(slug));
  const [jobs, setJobs] = useState<JobListing[]>([]);
  const [relatedHubs, setRelatedHubs] = useState<
    Array<{ name: string; slug: string }>
  >([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const baseUrl = getAuthApiBaseUrl();
    const normalizedSlug = slug.toLowerCase().trim();

    Promise.all([
      fetchLookups().catch(() => null),
      baseUrl
        ? fetch(
            `${baseUrl}/api/v1/jobs?${cfg.queryParam}=${encodeURIComponent(
              normalizedSlug,
            )}&per_page=30`,
            { credentials: "include", cache: "no-store" },
          ).then((r) => (r.ok ? r.json() : null))
        : Promise.resolve(null),
    ])
      .then(([lookups, jobsRes]) => {
        if (!active) return;
        const options = resolveHubOptions(kind, lookups);
        const matched = options.find(
          (o) =>
            o.slug.toLowerCase() === normalizedSlug ||
            o.name.toLowerCase() === normalizedSlug,
        );
        if (matched) {
          setTitle(matched.name);
        }
        setRelatedHubs(
          options.filter((o) => o.slug.toLowerCase() !== normalizedSlug).slice(0, 10),
        );
        const rawList = Array.isArray(jobsRes?.data)
          ? (jobsRes.data as Record<string, unknown>[])
          : [];
        setJobs(rawList.map(normalizeJobRecord));
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [cfg.queryParam, kind, slug]);

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-[#EFF7FF] via-[#F5F7FA] to-white text-[#102B55] pb-[calc(4.75rem+env(safe-area-inset-bottom))] lg:pb-0">
      <Navbar />

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8 sm:px-8">
        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-slate-500"
        >
          <Link href="/" className="text-[#0866F5] hover:underline">
            Home
          </Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <Link href="/#latest-jobs" className="hover:text-[#0866F5]">
            {cfg.sectionLabel}
          </Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <span className="text-[#102B55]">{title}</span>
        </nav>

        <section className="relative overflow-hidden rounded-[26px] border border-[#0866F5]/15 bg-white p-6 shadow-xs sm:p-8">
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#FF8A00] via-[#0866F5] to-[#12B76A]"
          />
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#0866F5]">
            {cfg.sectionLabel} Hub
          </p>
          <h1 className="font-display mt-1.5 text-2xl font-extrabold text-[#102B55] sm:text-3xl">
            Government IT Jobs — {title}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            Explore verified official recruitment notifications filtered for {title}.
          </p>
        </section>

        {loading ? (
          <div className="rounded-[24px] border border-slate-200 bg-white p-12 text-center">
            <Loader2 className="mx-auto h-8 w-8 animate-spin text-[#0866F5]" />
            <p className="mt-3 text-sm font-semibold text-slate-600">
              Loading notifications for {title}...
            </p>
          </div>
        ) : jobs.length === 0 ? (
          <div className="rounded-[24px] border border-dashed border-slate-200 bg-white p-10 text-center">
            <BriefcaseBusiness className="mx-auto h-9 w-9 text-[#0866F5]" />
            <h2 className="font-display mt-3 text-lg font-extrabold text-[#102B55]">
              No Active Openings Listed for {title}
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Check all active public-sector IT drives across India or browse another category below.
            </p>
            <Link
              href="/#latest-jobs"
              className="mt-5 inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#0866F5] px-5 text-sm font-bold text-white hover:bg-[#0654CC]"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Browse All IT Jobs</span>
            </Link>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {jobs.map((job) => (
              <JobCard key={job.id} job={job} />
            ))}
          </div>
        )}

        <AdSlot placement="hub" />

        {relatedHubs.length > 0 && (
          <section className="rounded-[24px] border border-slate-200/80 bg-white p-6">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#102B55]">
              Explore More {cfg.sectionLabel}
            </h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {relatedHubs.map((hub) => (
                <Link
                  key={hub.slug}
                  href={`${cfg.basePath}/${hub.slug}`}
                  className="rounded-full border border-slate-200 bg-[#F5F7FA] px-3.5 py-1.5 text-xs font-semibold text-[#102B55] transition hover:border-[#0866F5] hover:bg-[#EFF7FF] hover:text-[#0866F5]"
                >
                  {hub.name}
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>

      <Footer />
    </div>
  );
}
