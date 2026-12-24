"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { JobCard } from "@/components/ui/JobCard";
import { useLanguage } from "@/features/content/components/LanguageContext";
import type { JobListing } from "@/data/home-data";
import { normalizeJobRecord } from "@/services/stats.service";
import { getAuthApiBaseUrl } from "@/features/auth/services/auth.service";

// Own origin when deployed, so the session cookie is sent (see rewrites in next.config.ts).
const API = getAuthApiBaseUrl() ?? "";

type State = { name: string; slug: string };

function toJobs(rows: unknown): JobListing[] {
  return Array.isArray(rows) ? (rows as Record<string, unknown>[]).map(normalizeJobRecord) : [];
}

function JobRow({ title, jobs }: { title: string; jobs: JobListing[] }) {
  if (jobs.length === 0) return null;
  return (
    <section aria-label={title}>
      <h2 className="mb-4 text-2xl font-extrabold text-[#102B55]">{title}</h2>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {jobs.map((job) => (
          <JobCard key={job.id} job={job} />
        ))}
      </div>
    </section>
  );
}

type Initial = { closing_soon: unknown; featured: unknown; states: State[] };

export function HomeHighlightsSection({ initial }: { initial?: Initial }) {
  const { t } = useLanguage();
  const [closingSoon, setClosingSoon] = useState<JobListing[]>(() => toJobs(initial?.closing_soon));
  const [featured, setFeatured] = useState<JobListing[]>(() => toJobs(initial?.featured));
  const [states, setStates] = useState<State[]>(initial?.states ?? []);

  useEffect(() => {
    void fetch(API + "/api/v1/home", { credentials: "include", cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((body) => {
        if (!body) return;
        setClosingSoon(toJobs(body?.data?.closing_soon));
        setFeatured(toJobs(body?.data?.featured));
      })
      .catch(() => {});
    void fetch(API + "/api/v1/lookups")
      .then((res) => (res.ok ? res.json() : null))
      .then((body) => {
        if (body) setStates(body.data?.states ?? []);
      })
      .catch(() => {});
  }, []);

  if (!closingSoon.length && !featured.length && !states.length) return null;

  return (
    <div className="mx-auto w-full max-w-[1640px] space-y-10 px-4 sm:px-8 lg:px-12 py-10">
      <JobRow title={t("home.closingSoon")} jobs={closingSoon} />
      <JobRow title={t("home.featured")} jobs={featured} />
      {states.length > 0 && (
        <section aria-label={t("home.byState")}>
          <h2 className="mb-4 text-2xl font-extrabold text-[#102B55]">{t("home.byState")}</h2>
          <ul className="flex flex-wrap gap-2">
            {states.map((state) => (
              <li key={state.slug}>
                <Link
                  href={`/states/${state.slug}`}
                  className="inline-flex min-h-[44px] items-center rounded-full border border-slate-200 bg-white px-4 text-sm font-bold text-[#102B55] hover:border-[#0866F5] hover:text-[#0866F5]"
                >
                  {state.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
