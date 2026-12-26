import type { JobFilterParams, JobListing } from "@/data/home-data";
import {
  AuthApiError,
  parseAuthErrorResponse,
} from "@/features/auth/services/auth.service";

/**
 * Platform Data Services
 *
 * Strictly follows GovTech platform integrity principles:
 * - Never returns fake, simulated, or hardcoded numbers or job notifications.
 * - Returns null metrics or empty lists when backend endpoints are unconfigured.
 */

export interface PlatformStatistics {
  /** Total currently published and active jobs */
  activeJobs: number | null;
  /** Total registered government organizations */
  organizations: number | null;
  /** Total registered candidate accounts (excluding deleted & blocked) */
  activeUsers: number | null;
  /** Sum of vacancies across currently active published jobs */
  totalVacancies: number | null;
}

export const INITIAL_EMPTY_STATISTICS: PlatformStatistics = {
  activeJobs: null,
  organizations: null,
  activeUsers: null,
  totalVacancies: null,
};

export type JobsFetchStatus = "ready" | "empty" | "unconfigured" | "error";

export interface PublicJobsResult {
  jobs: JobListing[];
  status: JobsFetchStatus;
  categoryCounts: Record<string, number>;
  errorMessage?: string;
}

export interface JobAlertSubscriptionResult {
  ok: boolean;
  status: "subscribed" | "unconfigured" | "error";
  message: string;
}

export function getApiBaseUrl(): string | null {
  const url = process.env.NEXT_PUBLIC_API_URL || process.env.API_URL;
  // In a deployed browser, call our own origin so the session cookie is sent.
  if (
    url &&
    typeof window !== "undefined" &&
    !["localhost", "127.0.0.1"].includes(window.location.hostname)
  ) {
    return window.location.origin;
  }
  if (url?.trim()) {
    return url.trim().replace(/\/+$/, "");
  }
  if (typeof window !== "undefined") {
    const host = window.location.hostname;
    if (host === "localhost" || host === "127.0.0.1") {
      return "http://localhost:5000";
    }
  }
  if (process.env.NODE_ENV !== "production") {
    return "http://localhost:5000";
  }
  return null;
}

/**
 * Fetches platform statistics from the public backend endpoint if available.
 */
export async function getPlatformStatistics(): Promise<PlatformStatistics> {
  const apiUrl = getApiBaseUrl();

  if (!apiUrl) {
    return INITIAL_EMPTY_STATISTICS;
  }

  try {
    const res = await fetch(`${apiUrl}/api/v1/statistics`, {
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
      headers: {
        Accept: "application/json",
      },
    });

    if (!res.ok) {
      return INITIAL_EMPTY_STATISTICS;
    }

    const payload = (await res.json()) as {
      data?: {
        activeJobs?: unknown;
        organizations?: unknown;
        activeUsers?: unknown;
        totalVacancies?: unknown;
      };
    };

    const data = payload?.data;

    return {
      activeJobs: typeof data?.activeJobs === "number" ? data.activeJobs : null,
      organizations:
        typeof data?.organizations === "number" ? data.organizations : null,
      activeUsers:
        typeof data?.activeUsers === "number" ? data.activeUsers : null,
      totalVacancies:
        typeof data?.totalVacancies === "number" ? data.totalVacancies : null,
    };
  } catch {
    return INITIAL_EMPTY_STATISTICS;
  }
}

export function normalizeJobRecord(
  raw: Record<string, unknown>,
  index: number,
): JobListing {
  const slug = typeof raw.slug === "string" && raw.slug ? raw.slug : `job-${index}`;
  const id = typeof raw.id === "string" && raw.id ? raw.id : slug;

  return {
    id,
    slug,
    title: typeof raw.title === "string" ? raw.title : "Untitled IT Notification",
    organization:
      typeof raw.organization === "string"
        ? raw.organization
        : typeof raw.organisation === "string"
          ? raw.organisation
          : "Government Organization",
    orgLogo:
      typeof raw.organisation_logo === "string"
        ? raw.organisation_logo
        : typeof raw.orgLogo === "string"
          ? raw.orgLogo
          : null,
    department: typeof raw.department === "string" ? raw.department : null,
    orgType:
      typeof raw.orgType === "string"
        ? raw.orgType
        : typeof raw.organisationType === "string"
          ? raw.organisationType
          : "Government",
    location: typeof raw.location === "string" ? raw.location : "Pan India",
    qualification:
      typeof raw.qualification === "string"
        ? raw.qualification
        : typeof raw.qualifications === "string"
          ? raw.qualifications
          : "As per official notification",
    experience:
      typeof raw.experience === "string" ? raw.experience : "Refer notification",
    employmentType:
      typeof raw.employmentType === "string"
        ? raw.employmentType
        : "Regular / Contract",
    vacancies: typeof raw.vacancies === "number" ? raw.vacancies : null,
    lastDate:
      typeof raw.lastDate === "string"
        ? raw.lastDate
        : typeof raw.deadline === "string"
          ? raw.deadline
          : "Check notification",
    daysLeft: typeof raw.days_left === "number" ? raw.days_left : null,
    isClosingSoon: Boolean(raw.isClosingSoon),
    isVerified: raw.isVerified !== false,
    isEligible: typeof raw.is_eligible === "boolean" ? raw.is_eligible : undefined,
    matchScore: typeof raw.match_score === "number" ? raw.match_score : undefined,
    isSaved: typeof raw.is_saved === "boolean" ? raw.is_saved : undefined,
    status: typeof raw.status === "string" ? raw.status : undefined,
    category: typeof raw.category === "string" ? raw.category : "IT Roles",
    officialNotificationUrl:
      typeof raw.officialNotificationUrl === "string"
        ? raw.officialNotificationUrl
        : typeof raw.notification_url === "string"
          ? raw.notification_url
          : "#",
    applyUrl: typeof raw.apply_url === "string" ? raw.apply_url : null,
    detailUrl: typeof raw.detailUrl === "string" ? raw.detailUrl : `/jobs/${slug}`,
  };
}

/**
 * Fetches published government IT jobs from the backend API.
 * Strictly returns real backend data; never returns hardcoded or synthetic vacancies.
 */
export async function fetchPublicJobs(
  filters: JobFilterParams = {},
  signal?: AbortSignal,
): Promise<PublicJobsResult> {
  const apiUrl = getApiBaseUrl();

  if (!apiUrl) {
    return {
      jobs: [],
      status: "unconfigured",
      categoryCounts: {},
    };
  }

  const query = new URLSearchParams();
  if (filters.search?.trim()) query.set("search", filters.search.trim());
  if (filters.organization && filters.organization !== "All") {
    query.set("organization", filters.organization);
  }
  if (filters.location && filters.location !== "All") {
    query.set("location", filters.location);
  }
  if (filters.qualification && filters.qualification !== "All") {
    query.set("qualification", filters.qualification);
  }
  if (filters.category && filters.category !== "All") {
    query.set("category", filters.category);
  }
  if (filters.employmentType && filters.employmentType !== "All") {
    query.set("employmentType", filters.employmentType);
  }

  const qs = query.toString();
  const endpoint = `${apiUrl}/api/v1/jobs${qs ? `?${qs}` : ""}`;

  try {
    const res = await fetch(endpoint, {
      method: "GET",
      credentials: "include",
      cache: "no-store",
      headers: { Accept: "application/json" },
      signal,
    });

    if (res.status === 404) {
      return {
        jobs: [],
        status: "empty",
        categoryCounts: {},
      };
    }

    if (!res.ok) {
      return {
        jobs: [],
        status: "error",
        categoryCounts: {},
        errorMessage: `Unable to load live notifications (HTTP ${res.status}).`,
      };
    }

    const payload = (await res.json()) as {
      data?: unknown;
      meta?: { categoryCounts?: Record<string, number> };
    };

    const rawItems = Array.isArray(payload?.data)
      ? (payload.data as Record<string, unknown>[])
      : [];

    const jobs = rawItems.map(normalizeJobRecord);
    const categoryCounts =
      payload?.meta?.categoryCounts &&
      typeof payload.meta.categoryCounts === "object"
        ? payload.meta.categoryCounts
        : {};

    return {
      jobs,
      status: jobs.length > 0 ? "ready" : "empty",
      categoryCounts,
    };
  } catch (error: unknown) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw error;
    }

    return {
      jobs: [],
      status: "error",
      categoryCounts: {},
      errorMessage: "Unable to reach the Job Setu listings service right now.",
    };
  }
}

/**
 * Submits a job alert subscription if the backend alerts endpoint is available.
 */
export async function subscribeToJobAlerts(
  email: string,
  category: string,
): Promise<JobAlertSubscriptionResult> {
  const apiUrl = getApiBaseUrl();

  if (!apiUrl) {
    return {
      ok: false,
      status: "unconfigured",
      message:
        "Email alerts activate once you create your free candidate account on Job Setu.",
    };
  }

  try {
    const res = await fetch(`${apiUrl}/api/v1/job-alerts/subscribe`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ email, category }),
    });

    if (res.status === 404) {
      return {
        ok: false,
        status: "unconfigured",
        message:
          "Please sign in or create a free candidate account to enable personalized email alerts.",
      };
    }

    if (!res.ok) {
      return {
        ok: false,
        status: "error",
        message: "Could not register your alert right now. Please try again shortly.",
      };
    }

    return {
      ok: true,
      status: "subscribed",
      message:
        "Subscribed! You will receive official IT vacancy alerts for this category.",
    };
  } catch {
    return {
      ok: false,
      status: "error",
      message:
        "Network error while subscribing. Please try again or create a free account.",
    };
  }
}

export interface JobEligibilityRuleCheck {
  rule: string;
  label: string;
  passed: boolean;
  reason: string;
}

export interface JobDetailData {
  id: string;
  slug: string;
  title: string;
  organization: string;
  org_slug: string | null;
  org_website: string | null;
  org_type: string;
  department: string | null;
  advt_no: string | null;
  notification_date: string | null;
  total_vacancies: number | null;
  pay_scale: string | null;
  salary_min: number | null;
  salary_max: number | null;
  start_date: string | null;
  last_date: string | null;
  fee_last_date: string | null;
  days_left: number | null;
  is_expired: boolean;
  exam_date_text: string | null;
  fee_text: string | null;
  min_age: number | null;
  max_age: number | null;
  age_cutoff_date: string | null;
  min_percent: number | null;
  final_year_allowed: boolean;
  min_experience_months: number | null;
  eligibility_html: string | null;
  selection_html: string | null;
  how_to_apply_html: string | null;
  notification_url: string | null;
  apply_url: string | null;
  official_website: string | null;
  status: string;
  is_featured: boolean;
  published_at: string | null;
  degrees: string[];
  specialisations: string[];
  locations: string[];
  roles: string[];
  posts: Array<{ post_name: string; vacancies: number }>;
  is_saved: boolean;
  eligibility: {
    is_eligible: boolean;
    score: number;
    checks: JobEligibilityRuleCheck[];
  } | null;
}

function requireStatsApiUrl(): string {
  const url = getApiBaseUrl();
  if (!url) {
    throw new AuthApiError("API URL is not configured.", 0, {
      code: "API_UNCONFIGURED",
    });
  }
  return url;
}

const inFlightJobDetail = new Map<string, Promise<JobDetailData | null>>();
const inFlightRelatedJobs = new Map<string, Promise<JobListing[]>>();

export async function fetchJobDetailBySlug(
  slug: string,
): Promise<JobDetailData | null> {
  const apiUrl = getApiBaseUrl();
  if (!apiUrl) return null;

  const existing = inFlightJobDetail.get(slug);
  if (existing) return existing;

  const req = (async () => {
    try {
      const res = await fetch(`${apiUrl}/api/v1/jobs/${encodeURIComponent(slug)}`, {
        method: "GET",
        credentials: "include",
        cache: "no-store",
        headers: { Accept: "application/json" },
      });

      if (res.status === 404) return null;
      if (!res.ok) {
        throw await parseAuthErrorResponse(res);
      }
      const body = (await res.json()) as { data?: JobDetailData };
      return body.data ?? null;
    } finally {
      inFlightJobDetail.delete(slug);
    }
  })();

  inFlightJobDetail.set(slug, req);
  return req;
}

export async function fetchRelatedJobs(slug: string): Promise<JobListing[]> {
  const apiUrl = getApiBaseUrl();
  if (!apiUrl) return [];

  const existing = inFlightRelatedJobs.get(slug);
  if (existing) return existing;

  const req = (async () => {
    try {
      const res = await fetch(
        `${apiUrl}/api/v1/jobs/${encodeURIComponent(slug)}/related`,
        {
          method: "GET",
          credentials: "include",
          cache: "no-store",
          headers: { Accept: "application/json" },
        },
      );
      if (!res.ok) return [];
      const body = (await res.json()) as { data?: Record<string, unknown>[] };
      return Array.isArray(body.data) ? body.data.map(normalizeJobRecord) : [];
    } finally {
      inFlightRelatedJobs.delete(slug);
    }
  })();

  inFlightRelatedJobs.set(slug, req);
  return req;
}

let inFlightRecommendedPromise: Promise<JobListing[]> | null = null;
let cachedRecommended: { data: JobListing[]; expiresAt: number } | null = null;

let inFlightSavedPromise: Promise<JobListing[]> | null = null;
let cachedSaved: { data: JobListing[]; expiresAt: number } | null = null;

let inFlightPublicJobsPromise: Promise<PublicJobsResult> | null = null;
let cachedPublicJobs: { data: PublicJobsResult; expiresAt: number } | null = null;

const JOBS_CACHE_TTL_MS = 0;

export function invalidateJobsCaches(): void {
  cachedRecommended = null;
  cachedSaved = null;
  cachedPublicJobs = null;
}

export async function fetchRecommendedJobs(): Promise<JobListing[]> {
  const now = Date.now();
  if (cachedRecommended && cachedRecommended.expiresAt > now) {
    return cachedRecommended.data;
  }
  if (inFlightRecommendedPromise) {
    return inFlightRecommendedPromise;
  }

  const apiUrl = requireStatsApiUrl();
  inFlightRecommendedPromise = (async () => {
    try {
      const res = await fetch(`${apiUrl}/api/v1/me/recommended-jobs?per_page=20`, {
        method: "GET",
        credentials: "include",
        cache: "no-store",
        headers: { Accept: "application/json" },
      });
      if (!res.ok) throw await parseAuthErrorResponse(res);
      const body = (await res.json()) as { data?: Record<string, unknown>[] };
      const list = Array.isArray(body.data) ? body.data.map(normalizeJobRecord) : [];
      cachedRecommended = { data: list, expiresAt: Date.now() + JOBS_CACHE_TTL_MS };
      return list;
    } finally {
      inFlightRecommendedPromise = null;
    }
  })();

  return inFlightRecommendedPromise;
}

export async function fetchSavedJobs(): Promise<JobListing[]> {
  const now = Date.now();
  if (cachedSaved && cachedSaved.expiresAt > now) {
    return cachedSaved.data;
  }
  if (inFlightSavedPromise) {
    return inFlightSavedPromise;
  }

  const apiUrl = requireStatsApiUrl();
  inFlightSavedPromise = (async () => {
    try {
      const res = await fetch(`${apiUrl}/api/v1/me/saved-jobs?per_page=50`, {
        method: "GET",
        credentials: "include",
        cache: "no-store",
        headers: { Accept: "application/json" },
      });
      if (!res.ok) throw await parseAuthErrorResponse(res);
      const body = (await res.json()) as { data?: Record<string, unknown>[] };
      const list = Array.isArray(body.data) ? body.data.map(normalizeJobRecord) : [];
      cachedSaved = { data: list, expiresAt: Date.now() + JOBS_CACHE_TTL_MS };
      return list;
    } finally {
      inFlightSavedPromise = null;
    }
  })();

  return inFlightSavedPromise;
}

export async function saveJobById(jobId: string): Promise<void> {
  const apiUrl = requireStatsApiUrl();
  const res = await fetch(`${apiUrl}/api/v1/jobs/${jobId}/save`, {
    method: "POST",
    credentials: "include",
    headers: { Accept: "application/json" },
  });
  if (!res.ok) throw await parseAuthErrorResponse(res);
  cachedSaved = null;
}

export async function unsaveJobById(jobId: string): Promise<void> {
  const apiUrl = requireStatsApiUrl();
  const res = await fetch(`${apiUrl}/api/v1/jobs/${jobId}/save`, {
    method: "DELETE",
    credentials: "include",
    headers: { Accept: "application/json" },
  });
  if (!res.ok) throw await parseAuthErrorResponse(res);
  cachedSaved = null;
}

/** Cached default-query wrapper for unfiltered public job reads (used by dashboard). */
export async function fetchCachedDefaultPublicJobs(): Promise<PublicJobsResult> {
  const now = Date.now();
  if (cachedPublicJobs && cachedPublicJobs.expiresAt > now) {
    return cachedPublicJobs.data;
  }
  if (inFlightPublicJobsPromise) {
    return inFlightPublicJobsPromise;
  }

  inFlightPublicJobsPromise = fetchPublicJobs()
    .then((result) => {
      if (result.status !== "error") {
        cachedPublicJobs = { data: result, expiresAt: Date.now() + JOBS_CACHE_TTL_MS };
      }
      return result;
    })
    .finally(() => {
      inFlightPublicJobsPromise = null;
    });

  return inFlightPublicJobsPromise;
}
