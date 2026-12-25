import { cacheLife, cacheTag } from "next/cache";

import HubJobsView, { type HubKind } from "@/features/jobs/components/HubJobsView";
import { pickHubOptions, type HubInitialData } from "@/features/jobs/hub-options";
import type { MasterLookups } from "@/features/profile/services/profile.service";
import { normalizeJobRecord } from "@/services/stats.service";

const API = (process.env.NEXT_PUBLIC_API_URL ?? "").trim().replace(/\/+$/, "");

const QUERY_PARAM: Record<HubKind, string> = {
  state: "location",
  qualification: "qualification",
  role: "category",
  "organisation-type": "organization",
};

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

/** Public hub data, shared between visitors and purged by /api/revalidate. */
async function getHubData(kind: HubKind, slug: string): Promise<HubInitialData | null> {
  "use cache";
  cacheTag("jobs", "lookups");

  const [lookups, jobs] = await Promise.all([
    read<MasterLookups>("/api/v1/lookups"),
    read<Record<string, unknown>[]>(
      `/api/v1/jobs?${QUERY_PARAM[kind]}=${encodeURIComponent(slug.toLowerCase().trim())}&per_page=30`,
    ),
  ]);

  // Do not keep a failed read for long.
  if (lookups && jobs) cacheLife({ stale: 300, revalidate: 600, expire: 3600 });
  else cacheLife({ stale: 30, revalidate: 30, expire: 300 });

  if (!Array.isArray(jobs)) return null;
  return { ...pickHubOptions(kind, slug, lookups), jobs: jobs.map(normalizeJobRecord) };
}

export default async function HubJobsServer({ kind, slug }: { kind: HubKind; slug: string }) {
  const initial = await getHubData(kind, slug);
  return <HubJobsView key={slug} kind={kind} slug={slug} initial={initial} />;
}
