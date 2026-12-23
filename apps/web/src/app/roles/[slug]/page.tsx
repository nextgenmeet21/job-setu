import { Suspense } from "react";
import HubJobsView from "@/features/jobs/components/HubJobsView";

async function Resolver({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <HubJobsView kind="role" slug={slug} />;
}

export default function RoleHubPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-10 text-center text-sm">Loading role jobs...</p>}>
      <Resolver params={params} />
    </Suspense>
  );
}
