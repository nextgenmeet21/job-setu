"use client";

import { Fragment, useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Building2,
  MapPin,
  GraduationCap,
  Briefcase,
  Clock,
  ExternalLink,
  ShieldCheck,
  ArrowRight,
  BadgeCheck,
  BriefcaseBusiness,
  Bookmark,
  CheckCircle2,
  Search,
  RotateCcw,
  AlertCircle,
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
  getApiBaseUrl,
  saveJobById,
  unsaveJobById,
  type PublicJobsResult,
} from "@/services/stats.service";
import { AdSlot } from "@/components/common/AdSlot";
import { AuthApiError } from "@/features/auth/services/auth.service";

export function formatDateOnlyIst(rawDate?: string | null): string {
  if (!rawDate || rawDate === "Refer Notice" || rawDate === "-") {
    return rawDate || "Check PDF";
  }
  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(rawDate.trim());
  const parsed = dateOnlyMatch
    ? new Date(
        Date.UTC(
          Number(dateOnlyMatch[1]),
          Number(dateOnlyMatch[2]) - 1,
          Number(dateOnlyMatch[3]),
          12,
          0,
          0,
        ),
      )
    : new Date(rawDate);

  if (Number.isNaN(parsed.getTime())) return rawDate;
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(parsed);
}

export function formatJobDeadlineIst(
  rawDate?: string | null,
  fallbackDaysLeft?: number | null,
): {
  label: string;
  tone: "normal" | "closing" | "expired";
} {
  const formatIstDate = (date: Date): string =>
    new Intl.DateTimeFormat("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "Asia/Kolkata",
    }).format(date);

  const toIstDayNumber = (date: Date): number => {
    const parts = new Intl.DateTimeFormat("en-CA", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      timeZone: "Asia/Kolkata",
    }).formatToParts(date);
    const y = Number(parts.find((p) => p.type === "year")?.value ?? 0);
    const m = Number(parts.find((p) => p.type === "month")?.value ?? 1);
    const d = Number(parts.find((p) => p.type === "day")?.value ?? 1);
    return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
  };

  if (rawDate && rawDate !== "Refer Notice" && rawDate !== "-") {
    const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(rawDate.trim());
    const parsed = dateOnlyMatch
      ? new Date(
          Date.UTC(
            Number(dateOnlyMatch[1]),
            Number(dateOnlyMatch[2]) - 1,
            Number(dateOnlyMatch[3]),
            12,
            0,
            0,
          ),
        )
      : new Date(rawDate);

    if (!Number.isNaN(parsed.getTime())) {
      const dateStr = formatIstDate(parsed);
      const diffDays = toIstDayNumber(parsed) - toIstDayNumber(new Date());
      if (diffDays < 0) {
        return { label: `${dateStr} · Expired`, tone: "expired" };
      }
      if (diffDays === 0) {
        return { label: `${dateStr} · Today`, tone: "closing" };
      }
      if (diffDays <= 10) {
        return { label: `${dateStr} · ${diffDays}d left`, tone: "closing" };
      }
      return { label: `${dateStr} · ${diffDays}d left`, tone: "normal" };
    }
  }

  if (typeof fallbackDaysLeft === "number") {
    if (fallbackDaysLeft < 0) {
      return { label: "Expired", tone: "expired" };
    }
    if (fallbackDaysLeft === 0) {
      return { label: "Today", tone: "closing" };
    }
    return {
      label: `${fallbackDaysLeft}d left`,
      tone: fallbackDaysLeft <= 10 ? "closing" : "normal",
    };
  }

  return { label: rawDate || "Refer Notice", tone: "normal" };
}

interface JobCardProps {
  job: JobListing;
  onSavedChange?: (jobId: string, saved: boolean) => void;
}

export function JobCard({ job, onSavedChange }: JobCardProps) {
  const router = useRouter();
  const [savedOverride, setSavedOverride] = useState<boolean | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const isSaved = savedOverride ?? Boolean(job.isSaved);
  const deadline = formatJobDeadlineIst(job.lastDate, job.daysLeft);
  const experienceLabel =
    job.experience?.replace(/Freshers Eligible \(0 Years\)/gi, "Freshers eligible") ||
    "As per notification";
  const hasLogo = Boolean(
    job.orgLogo &&
      (job.orgLogo.startsWith("http://") ||
        job.orgLogo.startsWith("https://") ||
        job.orgLogo.startsWith("/")),
  );

  const handleToggleSave = async () => {
    setIsSaving(true);
    try {
      if (isSaved) {
        await unsaveJobById(job.id);
        setSavedOverride(false);
        onSavedChange?.(job.id, false);
      } else {
        await saveJobById(job.id);
        setSavedOverride(true);
        onSavedChange?.(job.id, true);
      }
    } catch (err) {
      if (err instanceof AuthApiError && err.status === 401) {
        router.push("/login?next=saved");
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <article className="group relative flex h-full min-w-0 cursor-pointer flex-col rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_6px_20px_-14px_rgba(11,25,44,0.14)] transition-all duration-200 hover:-translate-y-1 hover:border-[#2563EB]/50 hover:shadow-[0_16px_34px_-20px_rgba(37,99,235,0.22)] sm:p-6">
      {/* Top Organization Row + Save button pinned top-right */}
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
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-blue-100 bg-[#EFF6FF] text-[#2563EB]">
              <Building2 className="h-5 w-5" aria-hidden="true" />
            </div>
          )}
          <div className="min-w-0">
            <h4 className="line-clamp-2 break-words text-sm font-bold leading-snug text-[#0B192C]">
              {job.organization}
            </h4>
            {job.department ? (
              <p className="truncate text-xs font-medium text-slate-500">
                {job.department}
              </p>
            ) : (
              <p className="truncate text-xs font-medium text-slate-400">
                {job.orgType}
              </p>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => void handleToggleSave()}
          disabled={isSaving}
          aria-label={isSaved ? "Remove saved job" : "Save job"}
          className={`relative z-10 grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full border transition ${
            isSaved
              ? "border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]"
              : "border-slate-200 bg-white text-slate-400 hover:border-[#2563EB]/40 hover:text-[#2563EB]"
          }`}
        >
          <Bookmark className={`h-4 w-4 ${isSaved ? "fill-current" : ""}`} />
        </button>
      </div>

      {/* Compact Badges Row */}
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        {job.isEligible && (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-[#047857]">
            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
            Eligible
          </span>
        )}
        <span className="rounded-full bg-[#EFF6FF] px-2.5 py-0.5 text-[11px] font-bold text-[#2563EB]">
          {job.orgType}
        </span>
        {job.isVerified && (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#10B981]/10 px-2.5 py-0.5 text-[11px] font-bold text-[#047857]">
            <ShieldCheck className="h-3 w-3" aria-hidden="true" />
            Verified
          </span>
        )}
      </div>

      {/* Highlighted Job Title (clamped to 2 lines; reserved 2-line height from md up) */}
      <h3 className="mt-3.5 line-clamp-2 break-words font-display text-lg font-extrabold leading-snug text-[#0B192C] transition-colors group-hover:text-[#2563EB] md:min-h-[2.75em] sm:text-xl">
        <Link
          href={job.detailUrl}
          className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none"
        >
          {job.title}
        </Link>
      </h3>

      {/* Metadata & Footer aligned straight across cards in a row */}
      <div className="mt-auto pt-3">
        {/* Highlighted Location & Deadline Strip */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F8FAFC] px-3 py-1 text-xs font-semibold text-[#0B192C]">
            <MapPin className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
            <span className="max-w-[140px] truncate">{job.location}</span>
          </span>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold tabular-nums ${
              deadline.tone === "expired"
                ? "bg-red-50 text-red-700"
                : deadline.tone === "closing"
                  ? "bg-amber-50 text-[#C2410C]"
                  : "bg-[#EFF6FF] text-[#0B192C]"
            }`}
          >
            <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{deadline.label}</span>
          </span>
        </div>

        {/* Qualification, Experience & Employment Type */}
        <div className="mt-4 grid grid-cols-1 gap-2 border-y border-slate-100 py-3.5 text-xs text-slate-600 sm:grid-cols-2">
          <div className="flex min-w-0 items-center gap-2">
            <GraduationCap
              className="h-4 w-4 shrink-0 text-[#2563EB]"
              aria-hidden="true"
            />
            <span className="truncate font-medium text-[#0B192C]" title={job.qualification}>
              {job.qualification}
            </span>
          </div>

          <div className="flex min-w-0 items-center gap-2">
            <BadgeCheck className="h-4 w-4 shrink-0 text-[#047857]" aria-hidden="true" />
            <span className="truncate font-semibold text-[#0B192C]">
              {job.employmentType}
            </span>
          </div>

          <div className="flex min-w-0 items-center gap-2 sm:col-span-2">
            <Briefcase className="h-4 w-4 shrink-0 text-[#2563EB]" aria-hidden="true" />
            <span className="truncate">{experienceLabel}</span>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between gap-2 text-xs text-slate-500">
          <span className="truncate rounded-lg bg-[#F8FAFC] px-2.5 py-1 font-semibold text-slate-700">
            {job.category}
          </span>
          {typeof job.vacancies === "number" && (
            <span className="shrink-0 font-bold text-[#0B192C] tabular-nums">
              {job.vacancies} Vacancies
            </span>
          )}
        </div>

        {/* Action Buttons */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 sm:gap-2.5">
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
          aria-label="Official Notification"
          className="relative z-10 inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-xs font-bold text-[#0B192C] transition-colors hover:border-[#2563EB] hover:bg-[#EFF6FF] hover:text-[#2563EB]"
        >
          <span className="sm:hidden">Notification</span>
          <span className="hidden sm:inline">Official Notification</span>
          <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        </a>

        <Link
          href={job.detailUrl}
          className="relative z-10 inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#2563EB] px-3 text-xs font-bold text-white transition-colors hover:bg-[#1D4ED8]"
        >
          <span>View Details</span>
          <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        </Link>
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

export function LatestJobsSection({
  initialFilters,
}: {
  initialFilters?: Partial<JobFilterParams>;
} = {}) {
  const [filters, setFilters] = useState<JobFilterParams>(() => ({
    ...INITIAL_FILTERS,
    ...initialFilters,
  }));
  const [reloadToken, setReloadToken] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [locationOptions, setLocationOptions] = useState<string[]>(LOCATION_OPTIONS);
  const [qualificationOptions, setQualificationOptions] =
    useState<string[]>(QUALIFICATION_OPTIONS);
  const [categoryOptions, setCategoryOptions] = useState<string[]>(() =>
    JOB_CATEGORIES.map((c) => c.title),
  );
  const [orgOptions, setOrgOptions] = useState<string[]>(() =>
    ORGANIZATION_GROUPS.map((o) => o.title),
  );
  const [result, setResult] = useState<PublicJobsResult>({
    jobs: [],
    status: "empty",
    categoryCounts: {},
  });

  useEffect(() => {
    const apiBase = getApiBaseUrl();
    if (!apiBase) return;
    let active = true;
    void fetch(`${apiBase}/api/v1/lookups`)
      .then((res) => (res.ok ? res.json() : null))
      .then((body) => {
        if (!active || !body?.data) return;
        const d = body.data as {
          states?: Array<{ name?: string }>;
          degrees?: Array<{ name?: string }>;
          job_roles?: Array<{ name?: string }>;
          organisation_types?: Array<{ name?: string }>;
        };
        if (Array.isArray(d.states) && d.states.length > 0) {
          setLocationOptions([
            "All",
            ...d.states.map((s) => s.name).filter((n): n is string => Boolean(n)),
          ]);
        }
        if (Array.isArray(d.degrees) && d.degrees.length > 0) {
          setQualificationOptions([
            "All",
            ...d.degrees.map((g) => g.name).filter((n): n is string => Boolean(n)),
          ]);
        }
        if (Array.isArray(d.job_roles) && d.job_roles.length > 0) {
          setCategoryOptions(
            d.job_roles.map((r) => r.name).filter((n): n is string => Boolean(n)),
          );
        }
        if (Array.isArray(d.organisation_types) && d.organisation_types.length > 0) {
          setOrgOptions(
            d.organisation_types
              .map((o) => o.name)
              .filter((n): n is string => Boolean(n)),
          );
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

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
    <section
      id="latest-jobs"
      className="border-b border-slate-200/80 bg-white py-12 sm:py-16"
    >
      <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12">
        {/* Section Header */}
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#EFF6FF] px-4 py-1.5 text-xs font-bold text-[#2563EB] sm:text-sm">
              <BriefcaseBusiness className="h-4 w-4" aria-hidden="true" />
              <span>Live Official Notifications</span>
            </div>

            <h2 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-[#0B192C] sm:text-4xl">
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
              className="inline-flex h-10 items-center gap-2 rounded-full border border-slate-200 bg-[#F8FAFC] px-4 text-xs font-bold text-[#0B192C] transition-colors hover:border-[#2563EB] hover:bg-[#EFF6FF] hover:text-[#2563EB]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear Filters</span>
            </button>
          )}
        </div>

        {/* Discovery Filter Bar */}
        <div className="mt-8 rounded-2xl border border-slate-200/90 bg-[#F8FAFC] p-4 shadow-xs sm:p-6">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
            {/* Search Input */}
            <div className="lg:col-span-2">
              <label
                htmlFor="jobs-filter-search"
                className="mb-1.5 block text-xs font-bold text-[#0B192C]"
              >
                Search Jobs
              </label>
              <div className="flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 focus-within:border-[#2563EB] focus-within:ring-2 focus-within:ring-[#2563EB]/15">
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
                  className="w-full min-w-0 bg-transparent text-sm text-[#0B192C] outline-none placeholder:text-slate-400"
                />
              </div>
            </div>

            {/* Location Filter */}
            <div>
              <label
                htmlFor="jobs-filter-location"
                className="mb-1.5 block text-xs font-bold text-[#0B192C]"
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
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-[#0B192C] outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
              >
                {locationOptions.map((loc) => (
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
                className="mb-1.5 block text-xs font-bold text-[#0B192C]"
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
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-[#0B192C] outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
              >
                <option value="All">All Organizations</option>
                {orgOptions.map((org) => (
                  <option key={org} value={org}>
                    {org}
                  </option>
                ))}
              </select>
            </div>

            {/* Job Category Filter */}
            <div>
              <label
                htmlFor="jobs-filter-category"
                className="mb-1.5 block text-xs font-bold text-[#0B192C]"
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
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-[#0B192C] outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
              >
                <option value="All">All Categories</option>
                {categoryOptions.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            {/* Qualification Filter */}
            <div>
              <label
                htmlFor="jobs-filter-qualification"
                className="mb-1.5 block text-xs font-bold text-[#0B192C]"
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
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-[#0B192C] outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
              >
                {qualificationOptions.map((qual) => (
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
                        ? "bg-[#2563EB] text-white shadow-xs"
                        : "border border-slate-200 bg-white text-slate-600 hover:border-[#2563EB] hover:text-[#2563EB]"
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
                className="text-xs font-bold text-[#2563EB] hover:underline"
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
              className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3"
              aria-live="polite"
              aria-label="Loading government IT notifications"
            >
              {[0, 1, 2, 3, 4, 5].map((idx) => (
                <div
                  key={idx}
                  className="animate-pulse rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="h-11 w-11 rounded-xl bg-slate-200/80" />
                      <div className="space-y-2">
                        <div className="h-3.5 w-28 rounded bg-slate-200/80" />
                        <div className="h-3 w-20 rounded bg-slate-100" />
                      </div>
                    </div>
                    <div className="h-6 w-16 rounded-full bg-slate-100" />
                  </div>
                  <div className="mt-5 space-y-2">
                    <div className="h-5 w-4/5 rounded bg-slate-200/80" />
                    <div className="h-5 w-3/5 rounded bg-slate-100" />
                  </div>
                  <div className="mt-4 flex gap-2">
                    <div className="h-6 w-24 rounded-full bg-slate-100" />
                    <div className="h-6 w-32 rounded-full bg-slate-100" />
                  </div>
                  <div className="mt-6 flex gap-2.5 border-t border-slate-100 pt-4">
                    <div className="h-10 flex-1 rounded-xl bg-slate-100" />
                    <div className="h-10 flex-1 rounded-xl bg-slate-200/80" />
                  </div>
                </div>
              ))}
            </div>
          ) : result.status === "error" ? (
            <div
              role="alert"
              className="flex flex-col items-center justify-center rounded-3xl border border-amber-200 bg-amber-50/70 px-6 py-14 text-center"
            >
              <AlertCircle
                className="h-8 w-8 text-[#C2410C]"
                aria-hidden="true"
              />
              <h3 className="mt-3 font-display text-lg font-extrabold text-[#0B192C]">
                Unable to Load Notifications
              </h3>
              <p className="mt-1.5 max-w-md text-sm text-slate-600">
                {result.errorMessage ?? "Please retry shortly."}
              </p>
              <button
                type="button"
                onClick={handleRetry}
                className="mt-5 inline-flex h-10 items-center gap-2 rounded-full bg-[#2563EB] px-6 text-xs font-bold text-white transition-colors hover:bg-[#1D4ED8]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Retry</span>
              </button>
            </div>
          ) : result.jobs.length > 0 ? (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {result.jobs.map((job, idx) => (
                <Fragment key={job.id}>
                  <JobCard job={job} />
                  {(idx + 1) % 8 === 0 && (
                    <div className="col-span-full min-h-[90px]">
                      <AdSlot placement="listing" className="!my-1 !px-0" />
                    </div>
                  )}
                </Fragment>
              ))}
            </div>
          ) : (
            <div className="relative overflow-hidden rounded-3xl border border-blue-200/80 bg-gradient-to-br from-[#EFF6FF] via-white to-[#F8FAFC] px-5 py-8 text-center shadow-[0_16px_40px_-28px_rgba(11,25,44,0.2)] sm:px-8 sm:py-10">
              <div
                aria-hidden="true"
                className="grid-bg pointer-events-none absolute inset-0 opacity-50"
              />
              <div className="relative mx-auto max-w-2xl">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-[#2563EB] shadow-xs">
                  <FileSearch className="h-6 w-6" aria-hidden="true" />
                </div>

                <h3 className="mt-4 font-display text-xl font-extrabold text-[#0B192C] sm:text-2xl">
                  {hasActiveFilters
                    ? "No Matching Government IT Jobs Found"
                    : "No Published Notifications Available Yet"}
                </h3>

                <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">
                  {hasActiveFilters
                    ? "No active official IT notifications match your selected filters right now. Clear filters to view all published listings."
                    : "Job Setu only shows verified official recruitment notifications from our live database. Create your free profile to get matched as soon as new drives are published."}
                </p>

                <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="inline-flex h-11 items-center gap-2 rounded-full border border-slate-300 bg-white px-5 text-xs font-bold text-[#0B192C] transition-colors hover:border-[#2563EB] hover:text-[#2563EB] sm:text-sm"
                    >
                      <RotateCcw className="h-4 w-4" aria-hidden="true" />
                      <span>Clear Filters</span>
                    </button>
                  )}

                  <Link
                    href="/login"
                    className="inline-flex h-11 items-center gap-2 rounded-full border border-[#2563EB]/30 bg-white px-5 text-xs font-bold text-[#2563EB] transition-colors hover:bg-[#EFF6FF] sm:text-sm"
                  >
                    <span>Create Free Profile</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
