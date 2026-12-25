import { Suspense } from "react";
import HubJobsServer from "@/features/jobs/components/HubJobsServer";

async function Resolver({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <HubJobsServer kind="role" slug={slug} />;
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
