import type { Metadata } from "next";
import { Suspense } from "react";
import HubJobsServer from "@/features/jobs/components/HubJobsServer";

const SITE = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://jobsetu.in").trim().replace(/[/]+$/, "");

function labelFromSlug(slug: string): string {
  return slug
    .split("-")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const label = labelFromSlug(slug);
  const title = `${label} IT Jobs | Job Setu`;
  const description = `Discover verified IT recruitment notifications across ${label} organisations on Job Setu.`;
  return {
    title,
    description,
    alternates: { canonical: `${SITE}/organisation-types/${encodeURIComponent(slug)}` },
    openGraph: { title, description, type: "website" },
  };
}

async function Resolver({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <HubJobsServer kind="organisation-type" slug={slug} />;
}

export default function OrganisationTypeHubPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense
      fallback={<p className="p-10 text-center text-sm">Loading sector jobs...</p>}
    >
      <Resolver params={params} />
    </Suspense>
  );
}
