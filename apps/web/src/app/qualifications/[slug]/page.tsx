import { Suspense } from "react";
import HubJobsView from "@/features/jobs/components/HubJobsView";

async function Resolver({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <HubJobsView kind="qualification" slug={slug} />;
}

export default function QualificationHubPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense
      fallback={<p className="p-10 text-center text-sm">Loading qualification jobs...</p>}
    >
      <Resolver params={params} />
    </Suspense>
  );
}
