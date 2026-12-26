import type { Metadata } from "next";
import { Suspense } from "react";
import JobDetailView from "@/features/jobs/components/JobDetailView";
import { getPublicJobDetail } from "@/features/jobs/services/job-detail.server";

const SITE_ORIGIN = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://jobsetu.in"
).replace(/\/$/, "");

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
            total_vacancies?: number | null;
            last_date?: string | null;
          };
        };
        const d = body.data;
        if (d) {
          const orgName = d.organisation_name || d.organization || "Government IT Department";
          const vacanciesPart =
            typeof d.total_vacancies === "number" && d.total_vacancies > 0
              ? ` – ${d.total_vacancies} Posts`
              : "";
          const lastDatePart = d.last_date ? `, Last Date ${d.last_date}` : "";
          title =
            d.meta_title?.trim() ||
            `${d.title ?? fallbackTitle}${vacanciesPart}${lastDatePart} | Job Setu`;
          description =
            d.meta_description?.trim() ||
            `Apply for ${d.title ?? fallbackTitle}${vacanciesPart} at ${orgName}.${d.last_date ? ` Last date: ${d.last_date}.` : ""} View eligibility and official notification PDF.`;
        }
      }
    } catch {
      // Keep fallback SEO metadata when API is unreachable during build.
    }
  }

  return {
    title,
    description,
    alternates: {
      canonical: `${SITE_ORIGIN}/jobs/${encodeURIComponent(slug)}`,
    },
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

  const jsonLdGraph = job
    ? {
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "JobPosting",
            title: job.title,
            description: job.eligibility_html || job.title,
            datePosted: job.published_at || undefined,
            validThrough: job.last_date || undefined,
            hiringOrganization: {
              "@type": "Organization",
              name: job.organization,
              sameAs: job.official_website || undefined,
            },
            jobLocation: {
              "@type": "Place",
              address: {
                "@type": "PostalAddress",
                addressCountry: "IN",
                addressRegion:
                  job.locations.length > 0 ? job.locations.join(", ") : "All India",
              },
            },
          },
          {
            "@type": "Organization",
            name: job.organization,
            url: job.official_website || undefined,
          },
          {
            "@type": "BreadcrumbList",
            itemListElement: [
              {
                "@type": "ListItem",
                position: 1,
                name: "Home",
                item: `${SITE_ORIGIN}/`,
              },
              {
                "@type": "ListItem",
                position: 2,
                name: "Jobs",
                item: `${SITE_ORIGIN}/jobs`,
              },
              {
                "@type": "ListItem",
                position: 3,
                name: job.title,
              },
            ],
          },
        ],
      }
    : null;

  return (
    <>
      {jsonLdGraph && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(jsonLdGraph).replace(/</g, "\\u003c"),
          }}
        />
      )}
      <JobDetailView key={slug} slug={slug} initialJob={job} initialRelated={related} />
    </>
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
