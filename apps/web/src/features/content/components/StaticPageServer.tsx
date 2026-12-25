import type { Metadata } from "next";
import { cacheLife, cacheTag } from "next/cache";
import StaticPageView from "@/features/content/components/StaticPageView";
import {
  STATIC_PAGE_FALLBACKS,
  type StaticPageData,
  type StaticPageSlug,
} from "@/features/content/static-page-fallbacks";

const API = (process.env.NEXT_PUBLIC_API_URL ?? "").trim().replace(/\/+$/, "");

interface ServerStaticPageResult {
  page: StaticPageData | null;
  unpublished: boolean;
}

export async function getPublicStaticPage(
  slug: StaticPageSlug,
): Promise<ServerStaticPageResult> {
  "use cache";
  cacheTag("site-config", `static-page:${slug}`);

  if (!API || !/^https?:\/\//i.test(API)) {
    cacheLife({ stale: 60, revalidate: 60, expire: 300 });
    return { page: null, unpublished: false };
  }

  try {
    const res = await fetch(`${API}/api/v1/pages/${encodeURIComponent(slug)}`, {
      signal: AbortSignal.timeout(4000),
    });
    if (res.status === 404) {
      cacheLife({ stale: 300, revalidate: 600, expire: 3600 });
      return { page: null, unpublished: true };
    }
    if (!res.ok) {
      cacheLife({ stale: 30, revalidate: 30, expire: 300 });
      return { page: null, unpublished: false };
    }
    const json = (await res.json()) as { data?: StaticPageData };
    cacheLife({ stale: 300, revalidate: 600, expire: 3600 });
    return { page: json.data ?? null, unpublished: false };
  } catch {
    cacheLife({ stale: 30, revalidate: 30, expire: 300 });
    return { page: null, unpublished: false };
  }
}

export async function getStaticPageMetadata(
  slug: StaticPageSlug,
): Promise<Metadata> {
  const fallback = STATIC_PAGE_FALLBACKS[slug];
  const { page } = await getPublicStaticPage(slug);
  const title = `${page?.meta_title?.trim() || page?.title || fallback.title} | Job Setu`;
  const description =
    page?.meta_description?.trim() ||
    page?.subtitle?.trim() ||
    fallback.meta_description ||
    fallback.subtitle ||
    "Job Setu — Official Government IT recruitment platform.";

  return {
    title,
    description,
    alternates: { canonical: `/${slug}` },
    openGraph: { title, description, type: "website" },
  };
}

export async function StaticPageServer({ slug }: { slug: StaticPageSlug }) {
  const { page, unpublished } = await getPublicStaticPage(slug);
  return (
    <StaticPageView
      slug={slug}
      initial={page}
      initialUnpublished={unpublished}
    />
  );
}
