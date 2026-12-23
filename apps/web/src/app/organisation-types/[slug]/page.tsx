import { Suspense } from "react";
import HubJobsView from "@/features/jobs/components/HubJobsView";

async function Resolver({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <HubJobsView kind="organisation-type" slug={slug} />;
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
