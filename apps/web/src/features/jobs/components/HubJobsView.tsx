"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, BriefcaseBusiness, Loader2 } from "lucide-react";
import { Navbar } from "@/components/common/Navbar";
import { Breadcrumbs } from "@/components/common/Breadcrumbs";
import { Footer } from "@/components/common/Footer";
import { AdSlot } from "@/components/common/AdSlot";
import { JobCard } from "@/components/ui/JobCard";
import type { JobListing } from "@/data/home-data";
import { fetchLookups } from "@/features/profile/services/profile.service";
import { getAuthApiBaseUrl } from "@/features/auth/services/auth.service";
import { pickHubOptions, type HubInitialData } from "@/features/jobs/hub-options";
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

export default function HubJobsView({
  kind,
  slug,
  initial = null,
}: {
  kind: HubKind;
  slug: string;
  initial?: HubInitialData | null;
}) {
  const cfg = HUB_CONFIG[kind];
  const [title, setTitle] = useState(initial?.title ?? humanizeSlug(slug));
  const [jobs, setJobs] = useState<JobListing[]>(initial?.jobs ?? []);
  const [relatedHubs, setRelatedHubs] = useState<
    Array<{ name: string; slug: string }>
  >(initial?.relatedHubs ?? []);
  const [loading, setLoading] = useState(!initial);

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
        // A failed refresh must not wipe what the server already rendered.
        if (lookups) {
          const picked = pickHubOptions(kind, slug, lookups);
          if (picked.title) setTitle(picked.title);
          setRelatedHubs(picked.relatedHubs);
        }
        if (Array.isArray(jobsRes?.data)) {
          setJobs((jobsRes.data as Record<string, unknown>[]).map(normalizeJobRecord));
        }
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
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-[#EFF6FF] via-[#F8FAFC] to-white text-[#0B192C] pb-[calc(4.75rem+env(safe-area-inset-bottom))] lg:pb-0">
      <Navbar />

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8 sm:px-8">
        <Breadcrumbs
          items={[
            { label: "Home", href: "/" },
            { label: "Jobs", href: "/jobs" },
            { label: cfg.sectionLabel, href: "/features#browse-hubs" },
            { label: title },
          ]}
        />

        <section className="relative overflow-hidden rounded-[26px] border border-[#2563EB]/15 bg-white p-6 shadow-xs sm:p-8">
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#F97316] via-[#2563EB] to-[#10B981]"
          />
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
            {cfg.sectionLabel} Hub
          </p>
          <h1 className="font-display mt-1.5 text-2xl font-extrabold text-[#0B192C] sm:text-3xl">
            Government IT Jobs — {title}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            Explore verified official recruitment notifications filtered for {title}.
          </p>
        </section>

        {loading ? (
          <div className="rounded-[24px] border border-slate-200 bg-white p-12 text-center">
            <Loader2 className="mx-auto h-8 w-8 animate-spin text-[#2563EB]" />
            <p className="mt-3 text-sm font-semibold text-slate-600">
              Loading notifications for {title}...
            </p>
          </div>
        ) : jobs.length === 0 ? (
          <div className="rounded-[24px] border border-dashed border-slate-200 bg-white p-10 text-center">
            <BriefcaseBusiness className="mx-auto h-9 w-9 text-[#2563EB]" />
            <h2 className="font-display mt-3 text-lg font-extrabold text-[#0B192C]">
              No Active Openings Listed for {title}
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Check all active public-sector IT drives across India or browse another category below.
            </p>
            <Link
              href="/#latest-jobs"
              className="mt-5 inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#2563EB] px-5 text-sm font-bold text-white hover:bg-[#1D4ED8]"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Browse All IT Jobs</span>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {jobs.map((job) => (
              <JobCard key={job.id} job={job} />
            ))}
          </div>
        )}

        <AdSlot placement="hub" />

        {relatedHubs.length > 0 && (
          <section className="rounded-[24px] border border-slate-200/80 bg-white p-6">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#0B192C]">
              Explore More {cfg.sectionLabel}
            </h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {relatedHubs.map((hub) => (
                <Link
                  key={hub.slug}
                  href={`${cfg.basePath}/${hub.slug}`}
                  className="rounded-full border border-slate-200 bg-[#F8FAFC] px-3.5 py-1.5 text-xs font-semibold text-[#0B192C] transition hover:border-[#2563EB] hover:bg-[#EFF6FF] hover:text-[#2563EB]"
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
