import { Suspense } from "react";
import HubJobsView from "@/features/jobs/components/HubJobsView";

async function Resolver({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <HubJobsView kind="state" slug={slug} />;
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
