import type { Metadata } from "next";
import { Suspense } from "react";
import OrganisationView from "@/features/jobs/components/OrganisationView";

const API = (process.env.NEXT_PUBLIC_API_URL ?? "").trim().replace(/[/]+$/, "");
const SITE = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://jobsetu.in").trim().replace(/[/]+$/, "");

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const fallback = slug
    .split("-")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
  let title = `${fallback} IT Jobs | Job Setu`;
  let description = `Browse latest verified Government IT recruitment notifications and open roles from ${fallback} on Job Setu.`;

  if (API && /^https?:\/\//i.test(API)) {
    try {
      const res = await fetch(`${API}/api/v1/organisations/${encodeURIComponent(slug)}`, {
        next: { revalidate: 3600 },
        signal: AbortSignal.timeout(3000),
      });
      if (res.ok) {
        const body = (await res.json()) as { data?: { name?: string } };
        if (body.data?.name) {
          title = `${body.data.name} IT Jobs | Job Setu`;
          description = `Explore active and past Government IT recruitment drives from ${body.data.name} with direct official portal links.`;
        }
      }
    } catch {
      // keep fallback metadata
    }
  }

  return {
    title,
    description,
    alternates: { canonical: `${SITE}/organisations/${encodeURIComponent(slug)}` },
    openGraph: { title, description, type: "website" },
  };
}

// Rendered on the server so search engines see the profile and job list.
async function Resolver({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const initial =
    API && /^https?:\/\//i.test(API)
      ? await fetch(API + "/api/v1/organisations/" + encodeURIComponent(slug), {
          cache: "no-store",
          signal: AbortSignal.timeout(4000),
        })
          .then(async (res) => (res.ok ? (await res.json()).data : null))
          .catch(() => null)
      : null;
  return <OrganisationView key={slug} slug={slug} initial={initial} />;
}

export default function OrganisationPage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={<p className="p-10 text-center text-sm">Loading organisation...</p>}>
      <Resolver params={params} />
    </Suspense>
  );
}
