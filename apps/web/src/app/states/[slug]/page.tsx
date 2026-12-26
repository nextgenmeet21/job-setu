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
  const title = `Government IT Jobs in ${label} | Job Setu`;
  const description = `Latest verified Government, PSU, and Bank IT recruitment notifications in ${label} and All-India on Job Setu.`;
  return {
    title,
    description,
    alternates: { canonical: `${SITE}/states/${encodeURIComponent(slug)}` },
    openGraph: { title, description, type: "website" },
  };
}

async function Resolver({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <HubJobsServer kind="state" slug={slug} />;
}

export default function StateHubPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-10 text-center text-sm">Loading state jobs...</p>}>
      <Resolver params={params} />
    </Suspense>
  );
}
