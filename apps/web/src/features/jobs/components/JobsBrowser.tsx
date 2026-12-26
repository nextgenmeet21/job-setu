"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AdSlot } from "@/components/common/AdSlot";
import { JobCard } from "@/components/ui/JobCard";
import type { JobListing } from "@/data/home-data";
import { normalizeJobRecord } from "@/services/stats.service";
import { getAuthApiBaseUrl, getAuthenticatedCandidate } from "@/features/auth/services/auth.service";
import { useSiteConfig } from "@/features/content/components/SiteConfigContext";
import { useLanguage } from "@/features/content/components/LanguageContext";

// Own origin when deployed, so the session cookie is sent (see rewrites in next.config.ts).
const API = getAuthApiBaseUrl() ?? "";
const FIELD = "min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm";

type Option = { name: string };
type SlugOption = { name: string; slug: string };
type Lookups = { states: Option[]; degrees: Option[]; job_roles: Option[]; organisation_types?: SlugOption[] };
type Result = { jobs: JobListing[]; lastPage: number; total: number; error: string | null };

const BASE_INITIAL = {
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
}

export default function JobsBrowser({
  embedded = false,
  defaultOnlyEligible = false,
}: JobsBrowserProps = {}) {
  const { pages_copy } = useSiteConfig();
  const { t } = useLanguage();
  const [filters, setFilters] = useState(() => ({
    ...BASE_INITIAL,
    only_eligible: defaultOnlyEligible ? "true" : "",
  }));
  const [lookups, setLookups] = useState<Lookups>({ states: [], degrees: [], job_roles: [] });
  const [organisations, setOrganisations] = useState<SlugOption[]>([]);
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    void getAuthenticatedCandidate().then((me) => setSignedIn(Boolean(me)));
  }, []);
  // Results already seen are kept per query, so going back to a filter is instant.
  const [cache, setCache] = useState<Record<string, Result>>({});
  const [lastResult, setLastResult] = useState<Result | null>(null);
  const queryString = new URLSearchParams(Object.entries(filters).filter(([, value]) => value)).toString();
  const fresh = cache[queryString];
  const result = fresh ?? lastResult;
  const pending = !fresh;

  useEffect(() => {
    void fetch(API + "/api/v1/lookups")
      .then((res) => res.json())
      .then((body) => {
        if (body?.data) setLookups(body.data);
      })
      .catch(() => {});
    void fetch(API + "/api/v1/organisations")
      .then((res) => res.json())
      .then((body) => {
        if (Array.isArray(body?.data)) setOrganisations(body.data);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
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
        const failed: Result = { jobs: [], lastPage: 1, total: 0, error: "Unable to load jobs right now." };
        // Keep an earlier successful result if only the refresh failed.
        setCache((current) =>
          current[queryString] && !current[queryString].error ? current : { ...current, [queryString]: failed },
        );
        setLastResult(failed);
      });
    return () => controller.abort();
  }, [queryString]);

  const set = (key: keyof typeof BASE_INITIAL, value: string) =>
    setFilters((current) => ({ ...current, page: "1", [key]: value }));
  const page = Number(filters.page);

  const select = (key: "location" | "qualification" | "category", label: string, options: Option[]) => (
    <select aria-label={label} value={filters[key]} onChange={(e) => set(key, e.target.value)} className={FIELD}>
      <option value="">{label}</option>
      {options.map((option) => (
        <option key={option.name} value={option.name}>
          {option.name}
        </option>
      ))}
    </select>
  );

  const slugSelect = (key: "organisation_type" | "organisation", label: string, options: SlugOption[]) => (
    <select aria-label={label} value={filters[key]} onChange={(e) => set(key, e.target.value)} className={FIELD}>
      <option value="">{label}</option>
      {options.map((option) => (
        <option key={option.slug} value={option.slug}>
          {option.name}
        </option>
      ))}
    </select>
  );

  const content = (
    <div className="space-y-5">
      {!embedded && (
        <>
          <Link href="/" className="text-sm font-bold text-[#2563EB]">
            Home
          </Link>
          <div>
            <h1 className="text-2xl font-extrabold text-[#0B192C]">
              {pages_copy.jobs.heading}
            </h1>
            {pages_copy.jobs.subtitle && (
              <p className="mt-1 text-sm text-slate-600">
                {pages_copy.jobs.subtitle}
              </p>
            )}
          </div>
        </>
      )}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <input
          type="search"
          aria-label="Search"
          placeholder={t("jobs.searchPlaceholder")}
          value={filters.search}
          maxLength={120}
          onChange={(e) => set("search", e.target.value)}
          className={FIELD}
        />
        {slugSelect("organisation_type", t("jobs.allOrgTypes"), lookups.organisation_types ?? [])}
        {slugSelect("organisation", t("jobs.allOrganisations"), organisations)}
        {select("location", t("jobs.allStates"), lookups.states)}
        {select("qualification", t("jobs.allQualifications"), lookups.degrees)}
        {select("category", t("jobs.allRoles"), lookups.job_roles)}
        <label className="text-xs font-bold text-slate-600">
          Last date from
          <input type="date" value={filters.last_date_from} onChange={(e) => set("last_date_from", e.target.value)} className={FIELD} />
        </label>
        <label className="text-xs font-bold text-slate-600">
          Last date to
          <input type="date" value={filters.last_date_to} onChange={(e) => set("last_date_to", e.target.value)} className={FIELD} />
        </label>
        <select aria-label="Status" value={filters.job_status} onChange={(e) => set("job_status", e.target.value)} className={FIELD}>
          <option value="open">Open</option>
          <option value="expired">Expired</option>
        </select>
        <select aria-label="Sort" value={filters.sort} onChange={(e) => set("sort", e.target.value)} className={FIELD}>
          <option value="newest">Newest</option>
          <option value="closing_soon">Closing soon</option>
          <option value="most_vacancies">Most vacancies</option>
        </select>
        {/* Eligibility needs a profile, so guests do not get a filter that does nothing. */}
        {signedIn && (
          <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-[#0B192C] sm:col-span-2 lg:col-span-4">
            <input
              type="checkbox"
              checked={filters.only_eligible === "true"}
              onChange={(e) =>
                set("only_eligible", e.target.checked ? "true" : "")
              }
              className="h-4 w-4 rounded border-slate-300 text-[#2563EB]"
            />
            <span>{t("jobs.eligibleOnly")}</span>
          </label>
        )}
      </div>
      {!embedded && <AdSlot placement="listing" className="!my-2" />}
      {pending && <p className="text-sm text-slate-500">{t("jobs.loading")}</p>}
      {result?.error && <p role="alert" className="text-sm font-bold text-red-600">{result.error}</p>}
      {!pending && result && !result.error && (
        <p className="text-sm text-slate-600">{result.total} jobs found</p>
      )}
      <div className={"grid gap-4 md:grid-cols-2 lg:grid-cols-3" + (pending ? " opacity-50" : "")} aria-busy={pending}>
        {result?.jobs.map((job) => <JobCard key={job.id} job={job} />)}
      </div>
      {result && result.lastPage > 1 && (
        <div className="flex items-center justify-center gap-4 text-sm font-bold">
          <button type="button" disabled={page <= 1} onClick={() => setFilters({ ...filters, page: String(page - 1) })} className="disabled:opacity-40">
            Previous
          </button>
          <span>
            {page} / {result.lastPage}
          </span>
          <button type="button" disabled={page >= result.lastPage} onClick={() => setFilters({ ...filters, page: String(page + 1) })} className="disabled:opacity-40">
            Next
          </button>
        </div>
      )}
    </div>
  );

  if (embedded) {
    return content;
  }

  return (
    <main className="mx-auto min-h-dvh max-w-6xl px-4 py-8">
      {content}
    </main>
  );
}
