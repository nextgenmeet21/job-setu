import type { Metadata } from "next";
import { Suspense } from "react";
import JobDetailView from "@/features/jobs/components/JobDetailView";
import { getPublicJobDetail } from "@/features/jobs/services/job-detail.server";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const apiBase = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/$/, "");
  const fallbackTitle = slug
    .split("-")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");

  let title = `${fallbackTitle} | Job Setu`;
  let description =
    "Official Government IT recruitment notification details, eligibility, vacancies, and application links on Job Setu.";

  if (apiBase) {
    try {
      const res = await fetch(`${apiBase}/api/v1/jobs/${encodeURIComponent(slug)}`, {
        next: { revalidate: 3600 },
        signal: AbortSignal.timeout(3000),
      });
      if (res.ok) {
        const body = (await res.json()) as {
          data?: {
            title?: string;
            meta_title?: string | null;
            meta_description?: string | null;
            organisation_name?: string;
            organization?: string;
          };
        };
        const d = body.data;
        if (d) {
          title = d.meta_title?.trim() || `${d.title ?? fallbackTitle} | Job Setu`;
          description =
            d.meta_description?.trim() ||
            `Apply for ${d.title ?? fallbackTitle} at ${d.organisation_name || d.organization || "Government IT Department"}. View eligibility and official notification PDF.`;
        }
      }
    } catch {
      // Keep fallback SEO metadata when API is unreachable during build.
    }
  }

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "article",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

async function JobDetailResolver({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { job, related } = await getPublicJobDetail(slug);
  return (
    <JobDetailView key={slug} slug={slug} initialJob={job} initialRelated={related} />
  );
}

export default function JobDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-[#F8FAFC] text-sm font-bold text-[#0B192C]">
          Loading notification...
        </div>
      }
    >
      <JobDetailResolver params={params} />
    </Suspense>
  );
}
