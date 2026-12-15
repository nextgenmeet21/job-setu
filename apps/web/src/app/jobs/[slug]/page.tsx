import { Suspense } from "react";
import JobDetailView from "@/features/jobs/components/JobDetailView";

async function JobDetailResolver({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <JobDetailView slug={slug} />;
}

export default function JobDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-[#F5F7FA] text-sm font-bold text-[#102B55]">
          Loading notification...
        </div>
      }
    >
      <JobDetailResolver params={params} />
    </Suspense>
  );
}
