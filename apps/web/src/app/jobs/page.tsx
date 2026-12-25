import type { Metadata } from "next";
import { Suspense } from "react";
import { Navbar } from "@/components/common/Navbar";
import { Breadcrumbs } from "@/components/common/Breadcrumbs";
import { LatestJobsSection } from "@/components/ui/JobCard";
import { AdSlot } from "@/components/common/AdSlot";
import { Footer } from "@/components/common/Footer";

export const metadata: Metadata = {
  title: "Latest Government IT Jobs | Job Setu",
  description:
    "Search and filter verified Central Government, State Government, PSU, and Public Sector Bank IT recruitment notifications across India.",
};

async function JobsListingResolver({
  searchParams,
}: {
  searchParams: Promise<{ search?: string; category?: string; organization?: string }>;
}) {
  const params = await searchParams;
  return (
    <LatestJobsSection
      initialFilters={{
        ...(params.search ? { search: params.search } : {}),
        ...(params.category ? { category: params.category } : {}),
        ...(params.organization ? { organization: params.organization } : {}),
      }}
    />
  );
}

export default function JobsPage({
  searchParams,
}: {
  searchParams: Promise<{ search?: string; category?: string; organization?: string }>;
}) {
  return (
    <div className="min-h-screen flex flex-col bg-white text-[#102B55] overflow-x-hidden pb-[calc(4.5rem+env(safe-area-inset-bottom))] lg:pb-0">
      <Navbar />

      <main id="main-content" className="flex-1 flex flex-col">
        <div className="mx-auto w-full max-w-[1640px] px-4 pt-6 sm:px-8 lg:px-12">
          <Breadcrumbs
            items={[{ label: "Home", href: "/" }, { label: "Jobs" }]}
          />
        </div>
        <Suspense
          fallback={
            <div className="py-16 text-center text-sm font-semibold text-slate-500">
              Loading Latest Government IT Jobs...
            </div>
          }
        >
          <JobsListingResolver searchParams={searchParams} />
        </Suspense>
        <AdSlot placement="listing" />
      </main>

      <Footer />
    </div>
  );
}
