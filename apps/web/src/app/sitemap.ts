import type { MetadataRoute } from "next";

function getSiteOrigin(): string {
  return (
    process.env.NEXT_PUBLIC_WEB_URL?.replace(/\/$/, "") ||
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
    "https://jobsetu.in"
  );
}

function getApiBase(): string {
  return (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/$/, "");
}

interface SeoSlugsResponse {
  data?: {
    states?: string[];
    roles?: string[];
    qualifications?: string[];
    organisation_types?: string[];
    organisations?: string[];
  };
}

interface SeoJobsResponse {
  data?: {
    items?: Array<{ slug: string; updated_at?: string }>;
  };
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = getSiteOrigin();
  const apiBase = getApiBase();
  const now = new Date();

  const staticEntries: MetadataRoute.Sitemap = [
    { url: `${origin}/`, lastModified: now, changeFrequency: "daily", priority: 1.0 },
    { url: `${origin}/jobs`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${origin}/features`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
    { url: `${origin}/how-it-works`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
    { url: `${origin}/about`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${origin}/privacy`, lastModified: now, changeFrequency: "monthly", priority: 0.4 },
    { url: `${origin}/terms`, lastModified: now, changeFrequency: "monthly", priority: 0.4 },
    { url: `${origin}/disclaimer`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${origin}/contact`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
  ];

  if (!apiBase) return staticEntries;

  try {
    const [slugsRes, jobsRes] = await Promise.all([
      fetch(`${apiBase}/api/v1/seo/slugs`, {
        next: { revalidate: 3600 },
        signal: AbortSignal.timeout(4000),
      }).then((r) => (r.ok ? (r.json() as Promise<SeoSlugsResponse>) : null)),
      fetch(`${apiBase}/api/v1/seo/sitemap/jobs`, {
        next: { revalidate: 3600 },
        signal: AbortSignal.timeout(4000),
      }).then((r) => (r.ok ? (r.json() as Promise<SeoJobsResponse>) : null)),
    ]);

    const dynamicEntries: MetadataRoute.Sitemap = [];
    const slugs = slugsRes?.data;
    if (slugs) {
      for (const s of slugs.states ?? []) {
        dynamicEntries.push({
          url: `${origin}/states/${encodeURIComponent(s)}`,
          lastModified: now,
          changeFrequency: "daily",
          priority: 0.8,
        });
      }
      for (const r of slugs.roles ?? []) {
        dynamicEntries.push({
          url: `${origin}/roles/${encodeURIComponent(r)}`,
          lastModified: now,
          changeFrequency: "daily",
          priority: 0.8,
        });
      }
      for (const q of slugs.qualifications ?? []) {
        dynamicEntries.push({
          url: `${origin}/qualifications/${encodeURIComponent(q)}`,
          lastModified: now,
          changeFrequency: "daily",
          priority: 0.8,
        });
      }
      for (const t of slugs.organisation_types ?? []) {
        dynamicEntries.push({
          url: `${origin}/organisation-types/${encodeURIComponent(t)}`,
          lastModified: now,
          changeFrequency: "daily",
          priority: 0.75,
        });
      }
      for (const o of slugs.organisations ?? []) {
        dynamicEntries.push({
          url: `${origin}/organisations/${encodeURIComponent(o)}`,
          lastModified: now,
          changeFrequency: "daily",
          priority: 0.75,
        });
      }
    }

    for (const job of jobsRes?.data?.items ?? []) {
      dynamicEntries.push({
        url: `${origin}/jobs/${encodeURIComponent(job.slug)}`,
        lastModified: job.updated_at ? new Date(job.updated_at) : now,
        changeFrequency: "daily",
        priority: 0.9,
      });
    }

    return [...staticEntries, ...dynamicEntries];
  } catch {
    return staticEntries;
  }
}
