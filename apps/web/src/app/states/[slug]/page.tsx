import { Suspense } from "react";
import HubJobsServer from "@/features/jobs/components/HubJobsServer";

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
