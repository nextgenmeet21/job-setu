"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Building2,
  MapPin,
  GraduationCap,
  Briefcase,
  Clock,
  ExternalLink,
  ShieldCheck,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  BriefcaseBusiness,
  Search,
  RotateCcw,
  AlertCircle,
  Bell,
  Loader2,
  FileSearch,
} from "lucide-react";
import {
  JOB_CATEGORIES,
  ORGANIZATION_GROUPS,
  JOB_FILTER_EVENT,
  type JobFilterParams,
  type JobListing,
} from "@/data/home-data";
import {
  fetchPublicJobs,
  type PublicJobsResult,
} from "@/services/stats.service";

interface JobCardProps {
  job: JobListing;
}

export function JobCard({ job }: JobCardProps) {
  return (
    <article className="group flex h-full flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_6px_24px_-16px_rgba(16,43,85,0.2)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0866F5]/60 hover:shadow-md sm:p-6">
      <div>
        {/* Organization Header */}
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EFF7FF] text-[#0866F5]">
              <Building2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h4 className="truncate text-xs font-bold text-[#102B55]">
                {job.organization}
              </h4>
              {job.department && (
                <p className="truncate text-[11px] font-medium text-slate-500">
                  {job.department}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-full bg-[#EFF7FF] px-2.5 py-0.5 text-[11px] font-bold text-[#0866F5]">
              {job.orgType}
            </span>
            {job.isVerified && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#12B76A]/10 px-2 py-0.5 text-[11px] font-bold text-[#12B76A]">
                <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                Verified
              </span>
            )}
          </div>
        </div>

        {/* Job Title */}
        <h3 className="mt-4 line-clamp-2 font-display text-lg font-extrabold text-[#102B55] transition-colors group-hover:text-[#0866F5]">
          {job.title}
        </h3>

        {/* Structured Details */}
        <div className="mt-4 grid grid-cols-1 gap-2.5 border-y border-slate-100 py-3.5 text-xs text-slate-600 sm:grid-cols-2">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-[#0866F5]" aria-hidden="true" />
            <span className="truncate">{job.location}</span>
          </div>

          <div className="flex items-center gap-2">
            <GraduationCap
              className="h-4 w-4 shrink-0 text-[#0866F5]"
              aria-hidden="true"
            />
            <span className="truncate" title={job.qualification}>
              {job.qualification}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Briefcase className="h-4 w-4 shrink-0 text-[#0866F5]" aria-hidden="true" />
            <span className="truncate">{job.experience}</span>
          </div>

          <div className="flex items-center gap-2">
            <BadgeCheck className="h-4 w-4 shrink-0 text-[#12B76A]" aria-hidden="true" />
            <span className="truncate font-semibold text-[#102B55]">
              {job.employmentType}
            </span>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
          <span className="rounded-lg bg-[#F5F7FA] px-2.5 py-1 font-semibold text-slate-700">
            {job.category}
          </span>
          {typeof job.vacancies === "number" && (
            <span className="font-bold text-[#102B55]">
              {job.vacancies} Vacancies
            </span>
          )}
        </div>
      </div>

      {/* Footer Actions */}
      <div className="mt-5 flex flex-col justify-between gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-1.5 text-xs">
          <Clock
            className={`h-3.5 w-3.5 ${
              job.isClosingSoon ? "text-[#FF8A00]" : "text-slate-400"
            }`}
            aria-hidden="true"
          />
          <span className="text-slate-500">Last date:</span>
          <span
            className={`font-semibold ${
              job.isClosingSoon ? "text-[#FF8A00]" : "text-[#102B55]"
            }`}
          >
            {job.lastDate}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <a
            href={job.officialNotificationUrl}
            target={
              job.officialNotificationUrl.startsWith("http")
                ? "_blank"
                : undefined
            }
            rel={
              job.officialNotificationUrl.startsWith("http")
                ? "noopener noreferrer"
                : undefined
            }
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-[#F5F7FA] px-3 text-xs font-bold text-[#102B55] transition-colors hover:border-[#0866F5] hover:bg-[#EFF7FF] hover:text-[#0866F5]"
          >
            <span>Official Notification</span>
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </a>

          <a
            href={job.detailUrl}
            className="inline-flex h-9 items-center justify-center gap-1 rounded-xl bg-[#0866F5] px-3.5 text-xs font-bold text-white transition-colors hover:bg-[#0654cc]"
          >
            <span>View Details</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>
    </article>
  );
}

const LOCATION_OPTIONS = [
  "All",
  "Pan India",
  "New Delhi",
  "Bengaluru",
  "Mumbai",
  "Hyderabad",
  "Pune",
  "Chennai",
  "Ahmedabad",
];

const QUALIFICATION_OPTIONS = [
  "All",
  "B.E. / B.Tech (CS/IT)",
  "MCA",
  "M.Sc (CS/IT)",
  "B.Sc (CS/IT) / BCA",
  "Diploma in CS/IT",
];

const EMPLOYMENT_TYPES = [
  "All",
  "Permanent / Regular",
  "Contractual",
  "Deputation",
  "Apprenticeship",
];

const INITIAL_FILTERS: JobFilterParams = {
  search: "",
  organization: "All",
  location: "All",
  qualification: "All",
  category: "All",
  employmentType: "All",
};

export function LatestJobsSection() {
  const [filters, setFilters] = useState<JobFilterParams>(INITIAL_FILTERS);
  const [reloadToken, setReloadToken] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [result, setResult] = useState<PublicJobsResult>({
    jobs: [],
    status: "empty",
    categoryCounts: {},
  });

  const updateFilters = useCallback(
    (updater: (prev: JobFilterParams) => JobFilterParams) => {
      setIsLoading(true);
      setFilters(updater);
    },
    [],
  );

  const handleRetry = useCallback(() => {
    setIsLoading(true);
    setReloadToken((prev) => prev + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let isActive = true;

    fetchPublicJobs(filters, controller.signal)
      .then((response) => {
        if (!isActive) return;
        setResult(response);
        setIsLoading(false);
      })
      .catch((err: unknown) => {
        if (!isActive) return;
        if (err instanceof DOMException && err.name === "AbortError") return;
        setResult({
          jobs: [],
          status: "error",
          categoryCounts: {},
          errorMessage: "Failed to load government IT notifications.",
        });
        setIsLoading(false);
      });

    return () => {
      isActive = false;
      controller.abort();
    };
  }, [filters, reloadToken]);

  useEffect(() => {
    const handleExternalFilter = (event: Event) => {
      const customEvent = event as CustomEvent<JobFilterParams>;
      if (!customEvent.detail) return;
      updateFilters((prev) => ({
        ...prev,
        ...customEvent.detail,
      }));
    };

    window.addEventListener(JOB_FILTER_EVENT, handleExternalFilter);
    return () => {
      window.removeEventListener(JOB_FILTER_EVENT, handleExternalFilter);
    };
  }, [updateFilters]);

  const hasActiveFilters =
    Boolean(filters.search?.trim()) ||
    filters.organization !== "All" ||
    filters.location !== "All" ||
    filters.qualification !== "All" ||
    filters.category !== "All" ||
    filters.employmentType !== "All";

  const resetFilters = () => updateFilters(() => INITIAL_FILTERS);

  return (
    <section id="latest-jobs" className="bg-white py-16 sm:py-20">
      <div className="mx-auto max-w-[1640px] px-4 sm:px-8 lg:px-12">
        {/* Section Header */}
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#EFF7FF] px-4 py-1.5 text-xs font-bold text-[#0866F5] sm:text-sm">
              <BriefcaseBusiness className="h-4 w-4" aria-hidden="true" />
              <span>Live Official Notifications</span>
            </div>

            <h2 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-[#102B55] sm:text-4xl">
              Latest Government IT Jobs
            </h2>

            <p className="mt-2.5 text-base font-medium leading-relaxed text-slate-600">
              Search and filter verified public sector IT notifications across
              Central, State, PSU, and Banking boards.
            </p>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex h-10 items-center gap-2 rounded-full border border-slate-200 bg-[#F5F7FA] px-4 text-xs font-bold text-[#102B55] transition-colors hover:border-[#0866F5] hover:bg-[#EFF7FF] hover:text-[#0866F5]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear Filters</span>
            </button>
          )}
        </div>

        {/* Discovery Filter Bar */}
        <div className="mt-8 rounded-3xl border border-slate-200/90 bg-[#F5F7FA] p-4 shadow-xs sm:p-6">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
            {/* Search Input */}
            <div className="lg:col-span-2">
              <label
                htmlFor="jobs-filter-search"
                className="mb-1.5 block text-xs font-bold text-[#102B55]"
              >
                Search Jobs
              </label>
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 focus-within:border-[#0866F5] focus-within:ring-2 focus-within:ring-[#0866F5]/15">
                <Search
                  className="h-4 w-4 shrink-0 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="jobs-filter-search"
                  type="text"
                  value={filters.search ?? ""}
                  onChange={(e) =>
                    updateFilters((prev) => ({ ...prev, search: e.target.value }))
                  }
                  placeholder="Role, organization, or skill..."
                  className="w-full min-w-0 bg-transparent text-sm text-[#102B55] outline-none placeholder:text-slate-400"
                />
              </div>
            </div>

            {/* Location Filter */}
            <div>
              <label
                htmlFor="jobs-filter-location"
                className="mb-1.5 block text-xs font-bold text-[#102B55]"
              >
                Location
              </label>
              <select
                id="jobs-filter-location"
                value={filters.location ?? "All"}
                onChange={(e) =>
                  updateFilters((prev) => ({
                    ...prev,
                    location: e.target.value,
                  }))
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-[#102B55] outline-none focus:border-[#0866F5] focus:ring-2 focus:ring-[#0866F5]/15"
              >
                {LOCATION_OPTIONS.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc === "All" ? "All Locations" : loc}
                  </option>
                ))}
              </select>
            </div>

            {/* Organization Filter */}
            <div>
              <label
                htmlFor="jobs-filter-org"
                className="mb-1.5 block text-xs font-bold text-[#102B55]"
              >
                Organization
              </label>
              <select
                id="jobs-filter-org"
                value={filters.organization ?? "All"}
                onChange={(e) =>
                  updateFilters((prev) => ({
                    ...prev,
                    organization: e.target.value,
                  }))
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-[#102B55] outline-none focus:border-[#0866F5] focus:ring-2 focus:ring-[#0866F5]/15"
              >
                <option value="All">All Organizations</option>
                {ORGANIZATION_GROUPS.map((org) => (
                  <option key={org.id} value={org.title}>
                    {org.title}
                  </option>
                ))}
              </select>
            </div>

            {/* Job Category Filter */}
            <div>
              <label
                htmlFor="jobs-filter-category"
                className="mb-1.5 block text-xs font-bold text-[#102B55]"
              >
                Job Category
              </label>
              <select
                id="jobs-filter-category"
                value={filters.category ?? "All"}
                onChange={(e) =>
                  updateFilters((prev) => ({
                    ...prev,
                    category: e.target.value,
                  }))
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-[#102B55] outline-none focus:border-[#0866F5] focus:ring-2 focus:ring-[#0866F5]/15"
              >
                <option value="All">All Categories</option>
                {JOB_CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.title}>
                    {cat.title}
                  </option>
                ))}
              </select>
            </div>

            {/* Qualification Filter */}
            <div>
              <label
                htmlFor="jobs-filter-qualification"
                className="mb-1.5 block text-xs font-bold text-[#102B55]"
              >
                Qualification
              </label>
              <select
                id="jobs-filter-qualification"
                value={filters.qualification ?? "All"}
                onChange={(e) =>
                  updateFilters((prev) => ({
                    ...prev,
                    qualification: e.target.value,
                  }))
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-[#102B55] outline-none focus:border-[#0866F5] focus:ring-2 focus:ring-[#0866F5]/15"
              >
                {QUALIFICATION_OPTIONS.map((qual) => (
                  <option key={qual} value={qual}>
                    {qual === "All" ? "All Qualifications" : qual}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Employment Type Chips + Clear Action */}
          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 pt-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-slate-500">
                Employment Type:
              </span>
              {EMPLOYMENT_TYPES.map((type) => {
                const isActive = (filters.employmentType ?? "All") === type;
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() =>
                      updateFilters((prev) => ({
                        ...prev,
                        employmentType: type,
                      }))
                    }
                    className={`rounded-full px-3.5 py-1 text-xs font-semibold transition-colors ${
                      isActive
                        ? "bg-[#0866F5] text-white shadow-xs"
                        : "border border-slate-200 bg-white text-slate-600 hover:border-[#0866F5] hover:text-[#0866F5]"
                    }`}
                  >
                    {type === "All" ? "All Types" : type}
                  </button>
                );
              })}
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs font-bold text-[#0866F5] hover:underline"
              >
                Clear all filters
              </button>
            )}
          </div>
        </div>

        {/* Results / Loading / Error / Polished Empty State */}
        <div className="mt-8">
          {isLoading ? (
            <div
              className="flex flex-col items-center justify-center rounded-3xl border border-slate-200 bg-[#F5F7FA]/70 px-6 py-16 text-center"
              aria-live="polite"
            >
              <Loader2
                className="h-8 w-8 animate-spin text-[#0866F5]"
                aria-hidden="true"
              />
              <p className="mt-3 text-sm font-bold text-[#102B55]">
                Checking live government IT notifications...
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Querying verified public sector listings.
              </p>
            </div>
          ) : result.status === "error" ? (
            <div
              role="alert"
              className="flex flex-col items-center justify-center rounded-3xl border border-amber-200 bg-amber-50/70 px-6 py-14 text-center"
            >
              <AlertCircle
                className="h-8 w-8 text-[#FF8A00]"
                aria-hidden="true"
              />
              <h3 className="mt-3 font-display text-lg font-extrabold text-[#102B55]">
                Unable to Load Notifications
              </h3>
              <p className="mt-1.5 max-w-md text-sm text-slate-600">
                {result.errorMessage ??
                  "Please retry shortly or subscribe to email alerts below."}
              </p>
              <button
                type="button"
                onClick={handleRetry}
                className="mt-5 inline-flex h-10 items-center gap-2 rounded-full bg-[#0866F5] px-6 text-xs font-bold text-white transition-colors hover:bg-[#0654cc]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Retry</span>
              </button>
            </div>
          ) : result.jobs.length > 0 ? (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {result.jobs.map((job) => (
                <JobCard key={job.id} job={job} />
              ))}
            </div>
          ) : (
            <div className="relative overflow-hidden rounded-3xl border border-blue-200/80 bg-gradient-to-br from-[#EFF7FF] via-white to-[#F5F7FA] p-8 shadow-[0_20px_50px_-32px_rgba(16,43,85,0.2)] sm:p-10">
              <div
                aria-hidden="true"
                className="grid-bg pointer-events-none absolute inset-0 opacity-60"
              />
              <div className="relative grid items-center gap-8 lg:grid-cols-[1.2fr_0.8fr]">
                <div>
                  <div className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1 text-xs font-bold text-[#0866F5] shadow-xs">
                    <FileSearch className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Verified Registry Status</span>
                  </div>

                  <h3 className="mt-4 font-display text-2xl font-extrabold text-[#102B55]">
                    {hasActiveFilters
                      ? "No Matching Government IT Jobs Found"
                      : "No Published Notifications Currently Available"}
                  </h3>

                  <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
                    {hasActiveFilters
                      ? "No active official IT notifications match your selected filters right now. Try clearing or broadening your filters, or enable job alerts for this criteria."
                      : "Job Setu strictly displays verified recruitment notifications synced from our live database—never placeholder or synthetic vacancies. Complete your free profile or subscribe to email alerts to get notified immediately when official drives go live."}
                  </p>

                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    {hasActiveFilters && (
                      <button
                        type="button"
                        onClick={resetFilters}
                        className="inline-flex h-11 items-center gap-2 rounded-full border border-slate-300 bg-white px-5 text-xs font-bold text-[#102B55] transition-colors hover:border-[#0866F5] hover:text-[#0866F5] sm:text-sm"
                      >
                        <RotateCcw className="h-4 w-4" aria-hidden="true" />
                        <span>Clear Filters</span>
                      </button>
                    )}

                    <Link
                      href="/login"
                      className="group/btn inline-flex h-11 items-center gap-2.5 rounded-full bg-[#102B55] pr-1.5 pl-5 text-xs font-bold text-white shadow-xs transition-colors duration-300 hover:bg-[#0866F5] sm:text-sm"
                    >
                      <Bell className="h-4 w-4" aria-hidden="true" />
                      <span>Create Profile &amp; Get Alerts</span>
                      <span
                        aria-hidden="true"
                        className="grid h-8 w-8 place-items-center rounded-full bg-[#0866F5] text-white transition-all duration-500 group-hover/btn:rotate-45 group-hover/btn:bg-white group-hover/btn:text-[#0866F5]"
                      >
                        <ArrowUpRight className="h-4 w-4" />
                      </span>
                    </Link>

                    <a
                      href="#categories"
                      className="inline-flex h-11 items-center gap-2 rounded-full border border-[#0866F5]/30 bg-white px-6 text-xs font-bold text-[#0866F5] transition-colors hover:bg-[#EFF7FF] sm:text-sm"
                    >
                      <span>Browse Categories</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </a>
                  </div>
                </div>

                {/* Right Discovery Readiness Checklist Card */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
                  <p className="font-display text-sm font-extrabold text-[#102B55]">
                    Prepare Ahead for Upcoming Notifications
                  </p>
                  <ul className="mt-4 space-y-3 text-xs text-slate-600 sm:text-sm">
                    <li className="flex items-start gap-2.5">
                      <ShieldCheck
                        className="mt-0.5 h-4 w-4 shrink-0 text-[#12B76A]"
                        aria-hidden="true"
                      />
                      <span>
                        Save your degree, specialization, and age category once
                        for instant eligibility checks.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <Bell
                        className="mt-0.5 h-4 w-4 shrink-0 text-[#FF8A00]"
                        aria-hidden="true"
                      />
                      <span>
                        Receive verified email alerts when Central, PSU, or Bank
                        IT notifications are published.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <ExternalLink
                        className="mt-0.5 h-4 w-4 shrink-0 text-[#0866F5]"
                        aria-hidden="true"
                      />
                      <span>
                        Every live card links directly to the official{" "}
                        <span className="font-semibold">.gov.in</span> or{" "}
                        <span className="font-semibold">.nic.in</span> gazette.
                      </span>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
