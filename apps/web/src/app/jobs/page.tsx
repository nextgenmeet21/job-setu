import type { Metadata } from "next";
import { Suspense } from "react";
import { Navbar } from "@/components/common/Navbar";
import { Breadcrumbs } from "@/components/common/Breadcrumbs";
import JobsBrowser, {
  type JobsBrowserFilters,
  type JobBrowserLookups,
  type JobBrowserSlugOption,
} from "@/features/jobs/components/JobsBrowser";
import { Footer } from "@/components/common/Footer";
import { normalizeJobRecord } from "@/services/stats.service";

const API = (process.env.NEXT_PUBLIC_API_URL ?? "").trim().replace(/\/+$/, "");
const SITE = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://jobsetu.in")
  .trim()
  .replace(/\/+$/, "");

export const metadata: Metadata = {
  title: "Latest Government IT Jobs | Job Setu",
  description:
    "Search and filter verified Central Government, State Government, PSU, and Public Sector Bank IT recruitment notifications across India.",
  alternates: { canonical: `${SITE}/jobs` },
  openGraph: {
    title: "Latest Government IT Jobs | Job Setu",
    description:
      "Search and filter verified Central Government, State Government, PSU, and Public Sector Bank IT recruitment notifications across India.",
    type: "website",
  },
};

type SearchParamsRecord = Record<string, string | string[] | undefined>;

function readParam(params: SearchParamsRecord, key: string): string {
  const val = params[key];
  if (typeof val === "string") return val;
  if (Array.isArray(val) && typeof val[0] === "string") return val[0];
  return "";
}

async function JobsListingResolver({
  searchParams,
}: {
  searchParams: Promise<SearchParamsRecord>;
}) {
  const sp = await searchParams;
  const initialFilters: Partial<JobsBrowserFilters> = {
    search: readParam(sp, "search"),
    organisation_type: readParam(sp, "organisation_type"),
    organisation: readParam(sp, "organisation") || readParam(sp, "organization"),
    location: readParam(sp, "location"),
    qualification: readParam(sp, "qualification"),
    category: readParam(sp, "category"),
    last_date_from: readParam(sp, "last_date_from"),
    last_date_to: readParam(sp, "last_date_to"),
    job_status: readParam(sp, "job_status") || "open",
    only_eligible: readParam(sp, "only_eligible"),
    sort: readParam(sp, "sort") || "newest",
    page: readParam(sp, "page") || "1",
  };

  const apiQuery = new URLSearchParams();
  for (const [k, v] of Object.entries(initialFilters)) {
    if (v) apiQuery.set(k, v);
  }

  let initialJobs = undefined;
  let initialTotal = 0;
  let initialLastPage = 1;
  let initialLookups: JobBrowserLookups | undefined;
  let initialOrganisations: JobBrowserSlugOption[] | undefined;

  if (API && /^https?:\/\//i.test(API)) {
    const [jobsRes, lookupsRes, orgsRes] = await Promise.all([
      fetch(`${API}/api/v1/jobs?${apiQuery.toString()}`, {
        cache: "no-store",
        signal: AbortSignal.timeout(4000),
      }).catch(() => null),
      fetch(`${API}/api/v1/lookups`, {
        next: { revalidate: 3600 },
        signal: AbortSignal.timeout(3000),
      }).catch(() => null),
      fetch(`${API}/api/v1/organisations`, {
        next: { revalidate: 3600 },
        signal: AbortSignal.timeout(3000),
      }).catch(() => null),
    ]);

    if (jobsRes?.ok) {
      const body = (await jobsRes.json()) as {
        data?: Record<string, unknown>[];
        meta?: { total?: number; last_page?: number };
      };
      if (Array.isArray(body.data)) {
        initialJobs = body.data.map(normalizeJobRecord);
        initialTotal = body.meta?.total ?? initialJobs.length;
        initialLastPage = body.meta?.last_page ?? 1;
      }
    }
    if (lookupsRes?.ok) {
      const body = (await lookupsRes.json()) as { data?: JobBrowserLookups };
      if (body.data) initialLookups = body.data;
    }
    if (orgsRes?.ok) {
      const body = (await orgsRes.json()) as { data?: JobBrowserSlugOption[] };
      if (Array.isArray(body.data)) initialOrganisations = body.data;
    }
  }

  return (
    <JobsBrowser
      syncUrl
      initialFilters={initialFilters}
      initialJobs={initialJobs}
      initialTotal={initialTotal}
      initialLastPage={initialLastPage}
      initialLookups={initialLookups}
      initialOrganisations={initialOrganisations}
    />
  );
}

export default function JobsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParamsRecord>;
}) {
  return (
    <div className="min-h-screen flex flex-col bg-white text-[#0B192C] overflow-x-hidden pb-[calc(4.5rem+env(safe-area-inset-bottom))] lg:pb-0">
      <Navbar />

      <main id="main-content" className="flex-1 flex flex-col">
        <div className="mx-auto w-full max-w-[1440px] px-4 pt-6 sm:px-8 lg:px-12">
          <Breadcrumbs
            items={[{ label: "Home", href: "/" }, { label: "Jobs" }]}
          />
        </div>
        <Suspense
          fallback={
            <div className="mx-auto w-full max-w-[1440px] px-4 py-12 text-center text-sm font-semibold text-slate-500 sm:px-8 lg:px-12">
              Loading Latest Government IT Jobs...
            </div>
          }
        >
          <JobsListingResolver searchParams={searchParams} />
        </Suspense>
      </main>

      <Footer />
    </div>
  );
}
