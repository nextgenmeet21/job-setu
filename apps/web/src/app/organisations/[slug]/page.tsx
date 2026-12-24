import { Suspense } from "react";
import OrganisationView from "@/features/jobs/components/OrganisationView";

const API = (process.env.NEXT_PUBLIC_API_URL ?? "").trim().replace(/[/]+$/, "");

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
