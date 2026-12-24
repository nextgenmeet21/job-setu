import { cacheLife, cacheTag } from "next/cache";

import { HomeHighlightsSection } from "@/components/home/HomeHighlightsSection";

const API = (process.env.NEXT_PUBLIC_API_URL ?? "").trim().replace(/[/]+$/, "");

async function read(path: string) {
  if (!API || !/^https?:\/\//i.test(API)) return null;
  try {
    const res = await fetch(API + path, { signal: AbortSignal.timeout(4000) });
    return res.ok ? (await res.json()).data : null;
  } catch {
    return null;
  }
}

// Public data only: cached for 10 minutes and purged by /api/revalidate on job changes.
async function getHomeHighlights() {
  "use cache";
  cacheLife({ stale: 300, revalidate: 600, expire: 3600 });
  cacheTag("jobs");
  const home = await read("/api/v1/home");
  return {
    closing_soon: home?.closing_soon ?? [],
    featured: home?.featured ?? [],
  };
}

export async function HomeHighlightsServer() {
  return <HomeHighlightsSection initial={await getHomeHighlights()} />;
}
