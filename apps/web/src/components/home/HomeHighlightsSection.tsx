"use client";

import { useEffect, useState } from "react";

import { JobCard } from "@/components/ui/JobCard";
import { useLanguage } from "@/features/content/components/LanguageContext";
import type { JobListing } from "@/data/home-data";
import { normalizeJobRecord } from "@/services/stats.service";
import { getAuthApiBaseUrl } from "@/features/auth/services/auth.service";

// Own origin when deployed, so the session cookie is sent (see rewrites in next.config.ts).
const API = getAuthApiBaseUrl() ?? "";

function toJobs(rows: unknown): JobListing[] {
  return Array.isArray(rows) ? (rows as Record<string, unknown>[]).map(normalizeJobRecord) : [];
}

function JobRow({ title, jobs }: { title: string; jobs: JobListing[] }) {
  if (jobs.length === 0) return null;
  return (
    <section aria-label={title}>
      <h2 className="mb-4 text-2xl font-extrabold text-[#0B192C]">{title}</h2>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {jobs.map((job) => (
          <JobCard key={job.id} job={job} />
        ))}
      </div>
    </section>
  );
}

type Initial = { closing_soon: unknown; featured: unknown };

export function HomeHighlightsSection({ initial }: { initial?: Initial }) {
  const { t } = useLanguage();
  const [closingSoon, setClosingSoon] = useState<JobListing[]>(() => toJobs(initial?.closing_soon));
  const [featured, setFeatured] = useState<JobListing[]>(() => toJobs(initial?.featured));

  useEffect(() => {
    void fetch(API + "/api/v1/home", { credentials: "include", cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((body) => {
        if (!body) return;
        setClosingSoon(toJobs(body?.data?.closing_soon));
        setFeatured(toJobs(body?.data?.featured));
      })
      .catch(() => {});
  }, []);

  if (!closingSoon.length && !featured.length) return null;

  return (
    <div className="mx-auto w-full max-w-[1640px] space-y-10 px-4 sm:px-8 lg:px-12 py-10">
      <JobRow title={t("home.closingSoon")} jobs={closingSoon} />
      <JobRow title={t("home.featured")} jobs={featured} />
    </div>
  );
}
