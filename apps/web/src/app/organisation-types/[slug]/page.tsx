import { Suspense } from "react";
import HubJobsServer from "@/features/jobs/components/HubJobsServer";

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
