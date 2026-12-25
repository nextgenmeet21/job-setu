import { cacheLife, cacheTag } from "next/cache";

import type { JobListing } from "@/data/home-data";
import { normalizeJobRecord, type JobDetailData } from "@/services/stats.service";

const API = (process.env.NEXT_PUBLIC_API_URL ?? "").trim().replace(/\/+$/, "");

async function read<T>(path: string): Promise<T | null> {
  if (!API || !/^https?:\/\//i.test(API)) return null;
  try {
    const res = await fetch(API + path, { signal: AbortSignal.timeout(4000) });
    if (!res.ok) return null;
    return ((await res.json()) as { data?: T }).data ?? null;
  } catch {
    return null;
  }
}

/**
 * Public (signed-out) job data for server rendering. No cookies are sent, so it is
 * safe to share between visitors. Purged by /api/revalidate through the "jobs" tag.
 */
export async function getPublicJobDetail(
  slug: string,
): Promise<{ job: JobDetailData | null; related: JobListing[] }> {
  "use cache";
  cacheTag("jobs");

  const path = `/api/v1/jobs/${encodeURIComponent(slug)}`;
  const [job, related] = await Promise.all([
    read<JobDetailData>(path),
    read<Record<string, unknown>[]>(`${path}/related`),
  ]);

  // Do not keep a failed read for long.
  if (job) cacheLife({ stale: 300, revalidate: 600, expire: 3600 });
  else cacheLife({ stale: 30, revalidate: 30, expire: 300 });

  return { job, related: Array.isArray(related) ? related.map(normalizeJobRecord) : [] };
}
