import { Suspense } from "react";
import OrganisationView from "@/features/jobs/components/OrganisationView";

async function Resolver({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <OrganisationView slug={slug} />;
}

export default function OrganisationPage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={<p className="p-10 text-center text-sm">Loading organisation...</p>}>
      <Resolver params={params} />
    </Suspense>
  );
}
