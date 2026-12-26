"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Bookmark,
  BriefcaseBusiness,
  Building2,
  Clock,
  MapPin,
  Users,
} from "lucide-react";
import type { JobListing } from "@/data/home-data";
import {
  normalizeJobRecord,
  saveJobById,
  unsaveJobById,
} from "@/services/stats.service";
import {
  AuthApiError,
  getAuthApiBaseUrl,
} from "@/features/auth/services/auth.service";

type ShowcaseTab = "latest" | "closing_soon" | "featured";

export interface HomeJobsInitialData {
  latest: unknown;
  closing_soon: unknown;
  featured: unknown;
}

const API = getAuthApiBaseUrl() ?? "";

function toJobs(rows: unknown): JobListing[] {
  return Array.isArray(rows)
    ? (rows as Record<string, unknown>[]).map(normalizeJobRecord)
    : [];
}

function formatDeadlineCountdown(job: JobListing): {
  label: string;
  urgent: boolean;
} {
  if (typeof job.daysLeft === "number") {
    if (job.daysLeft < 0) {
      return { label: "Closed", urgent: true };
    }
    if (job.daysLeft === 0) {
      return { label: `${job.lastDate} · Today`, urgent: true };
    }
    return {
      label: `${job.lastDate} · ${job.daysLeft}d left`,
      urgent: job.daysLeft <= 10,
    };
  }
  return { label: `Last Date: ${job.lastDate}`, urgent: Boolean(job.isClosingSoon) };
}

function ShowcaseJobCard({ job }: { job: JobListing }) {
  const router = useRouter();
  const [savedOverride, setSavedOverride] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);

  const isSaved = savedOverride ?? Boolean(job.isSaved);
  const deadline = formatDeadlineCountdown(job);
  const hasLogo = Boolean(
    job.orgLogo &&
      (job.orgLogo.startsWith("http://") ||
        job.orgLogo.startsWith("https://") ||
        job.orgLogo.startsWith("/")),
  );

  const handleToggleSave = async () => {
    setSaving(true);
    try {
      if (isSaved) {
        await unsaveJobById(job.id);
        setSavedOverride(false);
      } else {
        await saveJobById(job.id);
        setSavedOverride(true);
      }
    } catch (err) {
      if (err instanceof AuthApiError && err.status === 401) {
        router.push("/login?next=saved");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <article className="group relative flex h-full cursor-pointer flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 transition-colors duration-200 hover:border-[#2563EB]/60">
      <div>
        {/* Top Row: Org Logo + Org Name + Save Button */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            {hasLogo && job.orgLogo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={job.orgLogo}
                alt={`${job.organization} logo`}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="h-11 w-11 shrink-0 rounded-xl border border-slate-200/80 bg-white object-contain p-1"
              />
            ) : (
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-[#EFF6FF] text-[#2563EB]">
                <Building2 className="h-5 w-5" aria-hidden="true" />
              </div>
            )}

            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-[#0B192C]">
                {job.organization}
              </p>
              <span className="mt-0.5 inline-block rounded-full bg-[#EFF6FF] px-2 py-0.5 text-[10.5px] font-bold text-[#2563EB]">
                {job.orgType}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleToggleSave()}
            disabled={saving}
            aria-label={isSaved ? `Remove ${job.title} from saved jobs` : `Save ${job.title}`}
            className={`relative z-10 grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full border transition ${
              isSaved
                ? "border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]"
                : "border-slate-200/80 bg-white text-slate-400 hover:border-[#2563EB]/40 hover:text-[#2563EB]"
            }`}
          >
            <Bookmark className={`h-4 w-4 ${isSaved ? "fill-current" : ""}`} />
          </button>
        </div>

        {/* Job Title */}
        <h3 className="mt-4 line-clamp-2 font-display text-lg font-extrabold leading-snug text-[#0B192C] transition-colors group-hover:text-[#2563EB]">
          <Link
            href={job.detailUrl}
            className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none"
          >
            {job.title}
          </Link>
        </h3>

        {/* Metadata Pills: Location & Deadline Countdown */}
        <div className="mt-3.5 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-[#F8FAFC] px-3 py-1 text-xs font-semibold text-[#0B192C]">
            <MapPin className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
            <span className="truncate max-w-[160px]">{job.location}</span>
          </span>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
              deadline.urgent
                ? "bg-amber-50 text-[#C2410C] border border-amber-200/80"
                : "bg-[#EFF6FF] text-[#0B192C] border border-blue-200/60"
            }`}
          >
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{deadline.label}</span>
          </span>
        </div>
      </div>

      {/* Bottom Row: Vacancies & View Details */}
      <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0B192C]">
          <Users className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
          <span>
            {typeof job.vacancies === "number"
              ? `${job.vacancies} Vacancies`
              : "Check notification"}
          </span>
        </span>

        <Link
          href={job.detailUrl}
          className="relative z-10 inline-flex items-center gap-1.5 rounded-full bg-[#2563EB] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#0B192C]"
        >
          <span>View Details</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}

export function HomeJobsShowcaseSection({
  initial,
}: {
  initial?: HomeJobsInitialData;
}) {
  const [activeTab, setActiveTab] = useState<ShowcaseTab>("latest");
  const [latest, setLatest] = useState<JobListing[]>(() => toJobs(initial?.latest));
  const [closingSoon, setClosingSoon] = useState<JobListing[]>(() =>
    toJobs(initial?.closing_soon),
  );
  const [featured, setFeatured] = useState<JobListing[]>(() =>
    toJobs(initial?.featured),
  );

  useEffect(() => {
    let active = true;
    void fetch(`${API}/api/v1/home`, {
      credentials: "include",
      cache: "no-store",
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((body) => {
        if (!active || !body?.data) return;
        setLatest(toJobs(body.data.latest));
        setClosingSoon(toJobs(body.data.closing_soon));
        setFeatured(toJobs(body.data.featured));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const tabs: Array<{ key: ShowcaseTab; label: string; count: number }> = [
    { key: "latest", label: "Latest", count: latest.length },
    { key: "closing_soon", label: "Closing Soon", count: closingSoon.length },
    { key: "featured", label: "Featured", count: featured.length },
  ];

  const activeJobs =
    activeTab === "closing_soon"
      ? closingSoon
      : activeTab === "featured"
        ? featured
        : latest;

  return (
    <section
      id="latest-jobs"
      className="border-y border-slate-200/80 bg-[#F8FAFC] py-14 sm:py-16"
    >
      <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12">
        {/* Section Header + 3-Tab Switcher */}
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-slate-200/80 bg-white px-4 py-1.5 text-xs font-bold text-[#2563EB] sm:text-sm">
              <BriefcaseBusiness className="h-4 w-4" aria-hidden="true" />
              <span>Live Official Notifications</span>
            </div>

            <h2 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-[#0B192C] sm:text-4xl">
              Live Jobs Highlights
            </h2>

            <p className="mt-2 text-base font-medium leading-relaxed text-slate-600">
              Browse newly published drives, urgent closing deadlines, and featured public sector IT openings.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div
              role="tablist"
              aria-label="Live job highlights filter"
              className="inline-flex rounded-full border border-slate-200/80 bg-white p-1"
            >
              {tabs.map((tab) => {
                const isSelected = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setActiveTab(tab.key)}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition-colors sm:text-sm ${
                      isSelected
                        ? "bg-[#0B192C] text-white"
                        : "text-slate-600 hover:text-[#0B192C]"
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] tabular-nums ${
                        isSelected
                          ? "bg-white/15 text-white"
                          : "bg-[#F8FAFC] text-slate-600"
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            <Link
              href="/jobs"
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#2563EB] bg-white px-5 text-xs font-bold text-[#2563EB] transition-colors hover:bg-[#2563EB] hover:text-white sm:text-sm"
            >
              <span>All Jobs</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {/* Job Grid or Empty State */}
        {activeJobs.length > 0 ? (
          <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {activeJobs.slice(0, 6).map((job) => (
              <ShowcaseJobCard key={job.id} job={job} />
            ))}
          </div>
        ) : (
          <div className="mt-8 rounded-2xl border border-slate-200/80 bg-white p-10 text-center">
            <BriefcaseBusiness
              className="mx-auto h-9 w-9 text-[#2563EB]"
              aria-hidden="true"
            />
            <h3 className="mt-3 font-display text-lg font-extrabold text-[#0B192C]">
              No Notifications in This Tab Right Now
            </h3>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600">
              Switch tabs above or open the full jobs directory to search all verified Government IT openings.
            </p>
            <Link
              href="/jobs"
              className="mt-5 inline-flex h-11 items-center gap-2 rounded-full bg-[#2563EB] px-6 text-sm font-bold text-white transition-colors hover:bg-[#0B192C]"
            >
              <span>Browse All Jobs</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
