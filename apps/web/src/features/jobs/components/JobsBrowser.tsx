"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { RotateCcw, Search, SlidersHorizontal, X } from "lucide-react";
import { AdSlot } from "@/components/common/AdSlot";
import { JobCard } from "@/components/ui/JobCard";
import type { JobListing } from "@/data/home-data";
import { normalizeJobRecord } from "@/services/stats.service";
import {
  getAuthApiBaseUrl,
  getAuthenticatedCandidate,
} from "@/features/auth/services/auth.service";
import { useSiteConfig } from "@/features/content/components/SiteConfigContext";
import { useLanguage } from "@/features/content/components/LanguageContext";

const API = getAuthApiBaseUrl() ?? "";
const FIELD =
  "h-11 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-[#0B192C] outline-none transition focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15";
const LABEL = "mb-1.5 block text-xs font-bold text-[#0B192C]";

export type JobBrowserOption = { name: string };
export type JobBrowserSlugOption = { name: string; slug: string };
export type JobBrowserLookups = {
  states: JobBrowserOption[];
  degrees: JobBrowserOption[];
  job_roles: JobBrowserOption[];
  organisation_types?: JobBrowserSlugOption[];
};
type Result = {
  jobs: JobListing[];
  lastPage: number;
  total: number;
  error: string | null;
};

export interface JobsBrowserFilters {
  search: string;
  organisation_type: string;
  organisation: string;
  location: string;
  qualification: string;
  category: string;
  last_date_from: string;
  last_date_to: string;
  job_status: string;
  only_eligible: string;
  sort: string;
  page: string;
}

const BASE_INITIAL: JobsBrowserFilters = {
  search: "",
  organisation_type: "",
  organisation: "",
  location: "",
  qualification: "",
  category: "",
  last_date_from: "",
  last_date_to: "",
  job_status: "open",
  only_eligible: "",
  sort: "newest",
  page: "1",
};

export interface JobsBrowserProps {
  embedded?: boolean;
  defaultOnlyEligible?: boolean;
  syncUrl?: boolean;
  initialFilters?: Partial<JobsBrowserFilters>;
  initialJobs?: JobListing[];
  initialTotal?: number;
  initialLastPage?: number;
  initialLookups?: JobBrowserLookups;
  initialOrganisations?: JobBrowserSlugOption[];
}

function buildQueryString(filters: JobsBrowserFilters): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (!value) continue;
    params.set(key, value);
  }
  return params.toString();
}

export default function JobsBrowser({
  embedded = false,
  defaultOnlyEligible = false,
  syncUrl = false,
  initialFilters,
  initialJobs,
  initialTotal = 0,
  initialLastPage = 1,
  initialLookups,
  initialOrganisations,
}: JobsBrowserProps = {}) {
  const { pages_copy } = useSiteConfig();
  const { t } = useLanguage();

  const [filters, setFilters] = useState<JobsBrowserFilters>(() => ({
    ...BASE_INITIAL,
    only_eligible: defaultOnlyEligible ? "true" : "",
    ...initialFilters,
  }));
  const [lookups, setLookups] = useState<JobBrowserLookups>(
    initialLookups ?? { states: [], degrees: [], job_roles: [] },
  );
  const [organisations, setOrganisations] = useState<JobBrowserSlugOption[]>(
    initialOrganisations ?? [],
  );
  const [signedIn, setSignedIn] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const filtersButtonRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);

  const closeMobileFilters = () => {
    setMobileFiltersOpen(false);
    window.requestAnimationFrame(() => {
      filtersButtonRef.current?.focus();
    });
  };

  useEffect(() => {
    if (!mobileFiltersOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const drawerEl = drawerRef.current;
    const focusableSelector =
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

    // Move focus into the drawer on open
    const focusFrame = window.requestAnimationFrame(() => {
      const first = drawerEl?.querySelector<HTMLElement>(focusableSelector);
      first?.focus();
    });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setMobileFiltersOpen(false);
        window.requestAnimationFrame(() => {
          filtersButtonRef.current?.focus();
        });
        return;
      }
      if (event.key === "Tab" && drawerEl) {
        const focusables = Array.from(
          drawerEl.querySelectorAll<HTMLElement>(focusableSelector),
        ).filter((el) => el.offsetParent !== null);
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      window.cancelAnimationFrame(focusFrame);
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileFiltersOpen]);

  const initialQuery = useMemo(
    () =>
      buildQueryString({
        ...BASE_INITIAL,
        only_eligible: defaultOnlyEligible ? "true" : "",
        ...initialFilters,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const [cache, setCache] = useState<Record<string, Result>>(() =>
    Array.isArray(initialJobs)
      ? {
          [initialQuery]: {
            jobs: initialJobs,
            lastPage: initialLastPage,
            total: initialTotal,
            error: null,
          },
        }
      : {},
  );
  const [lastResult, setLastResult] = useState<Result | null>(() =>
    Array.isArray(initialJobs)
      ? {
          jobs: initialJobs,
          lastPage: initialLastPage,
          total: initialTotal,
          error: null,
        }
      : null,
  );

  useEffect(() => {
    void getAuthenticatedCandidate().then((me) => setSignedIn(Boolean(me)));
  }, []);

  const queryString = useMemo(() => buildQueryString(filters), [filters]);
  const fresh = cache[queryString];
  const result = fresh ?? lastResult;
  const pending = !fresh;

  // Keep URL query params persisted on /jobs without scroll jumps
  useEffect(() => {
    if (!syncUrl || typeof window === "undefined") return;
    const urlParams = new URLSearchParams();
    for (const [k, v] of Object.entries(filters)) {
      if (!v) continue;
      if (k === "job_status" && v === "open") continue;
      if (k === "sort" && v === "newest") continue;
      if (k === "page" && v === "1") continue;
      urlParams.set(k, v);
    }
    const qs = urlParams.toString();
    const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
    if (window.location.pathname + window.location.search !== nextUrl) {
      window.history.replaceState(null, "", nextUrl);
    }
  }, [filters, syncUrl]);

  useEffect(() => {
    if (
      initialLookups &&
      (initialLookups.states.length > 0 ||
        initialLookups.degrees.length > 0 ||
        initialLookups.job_roles.length > 0)
    ) {
      return;
    }
    void fetch(API + "/api/v1/lookups")
      .then((res) => res.json())
      .then((body) => {
        if (body?.data) setLookups(body.data);
      })
      .catch(() => {});
  }, [initialLookups]);

  useEffect(() => {
    if (initialOrganisations && initialOrganisations.length > 0) return;
    void fetch(API + "/api/v1/organisations")
      .then((res) => res.json())
      .then((body) => {
        if (Array.isArray(body?.data)) setOrganisations(body.data);
      })
      .catch(() => {});
  }, [initialOrganisations]);

  useEffect(() => {
    if (cache[queryString] && !cache[queryString].error) return;
    const controller = new AbortController();
    void fetch(API + "/api/v1/jobs?" + queryString, {
      credentials: "include",
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) throw new Error("request failed");
        const body = await res.json();
        const next: Result = {
          jobs: (body.data as Record<string, unknown>[]).map(normalizeJobRecord),
          lastPage: body.meta?.last_page ?? 1,
          total: body.meta?.total ?? 0,
          error: null,
        };
        setCache((current) => ({ ...current, [queryString]: next }));
        setLastResult(next);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        const failed: Result = {
          jobs: [],
          lastPage: 1,
          total: 0,
          error: "Unable to load jobs right now.",
        };
        setCache((current) =>
          current[queryString] && !current[queryString].error
            ? current
            : { ...current, [queryString]: failed },
        );
        setLastResult(failed);
      });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryString]);

  const set = (key: keyof JobsBrowserFilters, value: string) =>
    setFilters((current) => ({ ...current, page: "1", [key]: value }));
  const page = Number(filters.page) || 1;

  const activeFilterCount = [
    filters.organisation_type,
    filters.organisation,
    filters.location,
    filters.qualification,
    filters.category,
    filters.last_date_from,
    filters.last_date_to,
    filters.job_status !== "open" ? filters.job_status : "",
    filters.only_eligible,
  ].filter(Boolean).length;

  const hasAnyFilter = Boolean(filters.search.trim()) || activeFilterCount > 0;
  const resetAll = () =>
    setFilters({
      ...BASE_INITIAL,
      only_eligible: defaultOnlyEligible ? "true" : "",
    });

  const filterControls = (
    <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <div>
        <label htmlFor="jobs-org-type" className={LABEL}>
          Organisation Type
        </label>
        <select
          id="jobs-org-type"
          value={filters.organisation_type}
          onChange={(e) => set("organisation_type", e.target.value)}
          className={FIELD}
        >
          <option value="">{t("jobs.allOrgTypes")}</option>
          {(lookups.organisation_types ?? []).map((opt) => (
            <option key={opt.slug} value={opt.slug}>
              {opt.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="jobs-organisation" className={LABEL}>
          Organisation
        </label>
        <select
          id="jobs-organisation"
          value={filters.organisation}
          onChange={(e) => set("organisation", e.target.value)}
          className={FIELD}
        >
          <option value="">{t("jobs.allOrganisations")}</option>
          {organisations.map((opt) => (
            <option key={opt.slug} value={opt.slug}>
              {opt.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="jobs-state" className={LABEL}>
          State / Location
        </label>
        <select
          id="jobs-state"
          value={filters.location}
          onChange={(e) => set("location", e.target.value)}
          className={FIELD}
        >
          <option value="">{t("jobs.allStates")}</option>
          {lookups.states.map((opt) => (
            <option key={opt.name} value={opt.name}>
              {opt.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="jobs-qualification" className={LABEL}>
          Qualification
        </label>
        <select
          id="jobs-qualification"
          value={filters.qualification}
          onChange={(e) => set("qualification", e.target.value)}
          className={FIELD}
        >
          <option value="">{t("jobs.allQualifications")}</option>
          {lookups.degrees.map((opt) => (
            <option key={opt.name} value={opt.name}>
              {opt.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="jobs-role" className={LABEL}>
          IT Role
        </label>
        <select
          id="jobs-role"
          value={filters.category}
          onChange={(e) => set("category", e.target.value)}
          className={FIELD}
        >
          <option value="">{t("jobs.allRoles")}</option>
          {lookups.job_roles.map((opt) => (
            <option key={opt.name} value={opt.name}>
              {opt.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="jobs-last-date-from" className={LABEL}>
          Last Date From
        </label>
        <input
          id="jobs-last-date-from"
          type="date"
          value={filters.last_date_from}
          onChange={(e) => set("last_date_from", e.target.value)}
          className={FIELD}
        />
      </div>

      <div>
        <label htmlFor="jobs-last-date-to" className={LABEL}>
          Last Date To
        </label>
        <input
          id="jobs-last-date-to"
          type="date"
          value={filters.last_date_to}
          onChange={(e) => set("last_date_to", e.target.value)}
          className={FIELD}
        />
      </div>

      <div>
        <label htmlFor="jobs-status" className={LABEL}>
          Status
        </label>
        <select
          id="jobs-status"
          value={filters.job_status}
          onChange={(e) => set("job_status", e.target.value)}
          className={FIELD}
        >
          <option value="open">Open Jobs</option>
          <option value="expired">Expired Jobs</option>
        </select>
      </div>

      {signedIn && (
        <label className="inline-flex h-11 min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-bold text-[#0B192C] sm:col-span-2 lg:col-span-4">
          <input
            type="checkbox"
            checked={filters.only_eligible === "true"}
            onChange={(e) => set("only_eligible", e.target.checked ? "true" : "")}
            className="h-4 w-4 accent-[#2563EB]"
          />
          <span>{t("jobs.eligibleOnly")}</span>
        </label>
      )}
    </div>
  );

  const content = (
    <div className="space-y-5">
      {!embedded && (
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#0B192C] sm:text-4xl">
              {pages_copy.jobs.heading}
            </h1>
            {pages_copy.jobs.subtitle && (
              <p className="mt-1.5 text-sm font-medium text-slate-600 sm:text-base">
                {pages_copy.jobs.subtitle}
              </p>
            )}
          </div>

          {hasAnyFilter && (
            <button
              type="button"
              onClick={resetAll}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full border border-slate-200 bg-white px-4 text-xs font-bold text-[#0B192C] transition hover:border-[#2563EB] hover:text-[#2563EB]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear Filters</span>
            </button>
          )}
        </div>
      )}

      {/* Search + Sort + Mobile Filters Toggle */}
      <div className="rounded-2xl border border-slate-200/90 bg-[#F8FAFC] p-4 sm:p-5">
        <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-[1fr_auto]">
          <div>
            <label htmlFor="jobs-search-input" className={LABEL}>
              Search Jobs
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="jobs-search-input"
                type="search"
                placeholder={t("jobs.searchPlaceholder")}
                value={filters.search}
                maxLength={120}
                onChange={(e) => set("search", e.target.value)}
                className={`${FIELD} pl-10`}
              />
            </div>
          </div>

          <div className="flex items-end gap-2.5">
            <div className="min-w-0 flex-1 sm:w-48 sm:flex-none">
              <label htmlFor="jobs-sort-select" className={LABEL}>
                Sort By
              </label>
              <select
                id="jobs-sort-select"
                value={filters.sort}
                onChange={(e) => set("sort", e.target.value)}
                className={FIELD}
              >
                <option value="newest">Newest</option>
                <option value="closing_soon">Closing soon</option>
                <option value="most_vacancies">Most vacancies</option>
              </select>
            </div>

            <button
              ref={filtersButtonRef}
              type="button"
              onClick={() => setMobileFiltersOpen(true)}
              aria-expanded={mobileFiltersOpen}
              aria-controls="mobile-jobs-filter-drawer"
              className="inline-flex h-11 min-h-[44px] shrink-0 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-[#0B192C] transition hover:border-[#2563EB] hover:text-[#2563EB] md:hidden"
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              <span>Filters</span>
              {activeFilterCount > 0 && (
                <span className="rounded-full bg-[#2563EB] px-2 py-0.5 text-[11px] font-bold text-white">
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Desktop inline filters */}
        <div className="mt-4 hidden border-t border-slate-200/80 pt-4 md:block">
          {filterControls}
        </div>
      </div>

      {/* Mobile Filter Drawer (z-[70] sits cleanly above MobileBottomNav z-50) */}
      {mobileFiltersOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Filter jobs"
          id="mobile-jobs-filter-drawer"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeMobileFilters();
          }}
          className="fixed inset-x-0 top-0 bottom-0 z-[70] flex h-dvh w-screen flex-col justify-end bg-[#0B192C]/50 backdrop-blur-xs md:hidden"
        >
          <div
            ref={drawerRef}
            className="flex max-h-[85dvh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl"
          >
            {/* Fixed Header */}
            <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-5 py-4">
              <h2 className="font-display text-lg font-extrabold text-[#0B192C]">
                Filters {activeFilterCount > 0 ? `(${activeFilterCount})` : ""}
              </h2>
              <button
                type="button"
                aria-label="Close filters"
                onClick={closeMobileFilters}
                className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-slate-200 text-[#0B192C] transition hover:bg-slate-100"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {/* Scrollable Filter List */}
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">
              {filterControls}
            </div>

            {/* Fixed Footer flush to bottom edge with Safe Area Padding */}
            <div className="flex shrink-0 items-center gap-3 border-t border-slate-200 bg-white px-5 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))]">
              <button
                type="button"
                onClick={resetAll}
                disabled={!hasAnyFilter}
                className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center rounded-full border border-slate-300 bg-white text-sm font-bold text-[#0B192C] transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
              >
                Clear all
              </button>
              <button
                type="button"
                onClick={closeMobileFilters}
                className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center rounded-full bg-[#2563EB] text-sm font-bold text-white transition hover:bg-[#1D4ED8]"
              >
                Show results
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Results count / Error */}
      {result?.error && (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-bold text-red-700"
        >
          {result.error}
        </p>
      )}
      {!pending && result && !result.error && (
        <p className="text-sm font-semibold text-slate-600">
          {result.total} {result.total === 1 ? "job" : "jobs"} found
        </p>
      )}

      {/* Skeleton cards while loading */}
      {pending && !result ? (
        <div
          className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3"
          aria-live="polite"
          aria-label="Loading jobs"
        >
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="animate-pulse rounded-2xl border border-slate-200/80 bg-white p-6"
            >
              <div className="flex items-center gap-3">
                <div className="h-11 w-11 rounded-xl bg-slate-200/80" />
                <div className="space-y-2">
                  <div className="h-3.5 w-28 rounded bg-slate-200/80" />
                  <div className="h-3 w-20 rounded bg-slate-100" />
                </div>
              </div>
              <div className="mt-5 h-5 w-4/5 rounded bg-slate-200/80" />
              <div className="mt-3 h-4 w-3/5 rounded bg-slate-100" />
              <div className="mt-6 h-10 w-full rounded-xl bg-slate-100" />
            </div>
          ))}
        </div>
      ) : (
        <div
          className={
            "grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3" + (pending ? " opacity-60" : "")
          }
          aria-busy={pending}
        >
          {result?.jobs.map((job, idx) => (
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
      )}

      {!pending && result && !result.error && result.jobs.length === 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
          <p className="font-display text-lg font-extrabold text-[#0B192C]">
            No matching Government IT jobs found
          </p>
          <p className="mt-1.5 text-sm text-slate-600">
            Try clearing one or more filters to see all verified listings.
          </p>
          {hasAnyFilter && (
            <button
              type="button"
              onClick={resetAll}
              className="mt-4 inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full bg-[#2563EB] px-6 text-sm font-bold text-white"
            >
              Clear Filters
            </button>
          )}
        </div>
      )}

      {/* Pagination */}
      {result && result.lastPage > 1 && (
        <nav
          aria-label="Pagination"
          className="flex items-center justify-center gap-4 pt-2 text-sm font-bold"
        >
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setFilters({ ...filters, page: String(page - 1) })}
            className="min-h-[44px] cursor-pointer rounded-full border border-slate-200 bg-white px-5 text-[#0B192C] transition hover:border-[#2563EB] hover:text-[#2563EB] disabled:cursor-not-allowed disabled:opacity-40"
          >
            Previous
          </button>
          <span className="tabular-nums text-slate-700">
            {page} / {result.lastPage}
          </span>
          <button
            type="button"
            disabled={page >= result.lastPage}
            onClick={() => setFilters({ ...filters, page: String(page + 1) })}
            className="min-h-[44px] cursor-pointer rounded-full border border-slate-200 bg-white px-5 text-[#0B192C] transition hover:border-[#2563EB] hover:text-[#2563EB] disabled:cursor-not-allowed disabled:opacity-40"
          >
            Next
          </button>
        </nav>
      )}
    </div>
  );

  if (embedded) {
    return content;
  }

  return <div className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-8 lg:px-12">{content}</div>;
}
