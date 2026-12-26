import type { Metadata } from "next";
import { Suspense } from "react";
import { Navbar } from "@/components/common/Navbar";
import { Breadcrumbs } from "@/components/common/Breadcrumbs";
import { WhyChooseSection } from "@/components/home/WhyChooseSection";
import { CategoryBrowseSection } from "@/components/home/CategoryBrowseSection";
import { OrganizationBrowseSection } from "@/components/home/OrganizationBrowseSection";
import { StatsSection } from "@/components/layout/StatsSection";
import { CtaSection } from "@/components/home/CtaSection";
import { Footer } from "@/components/common/Footer";

export const metadata: Metadata = {
  title: "Platform Features | Job Setu",
  description:
    "Explore Job Setu platform features: verified Government IT portals, eligibility matching, IT job categories, public sector boards, and live statistics.",
};

export default function FeaturesPage() {
  return (
    <div className="min-h-screen flex flex-col bg-white text-[#0B192C] overflow-x-hidden pb-[calc(4.5rem+env(safe-area-inset-bottom))] lg:pb-0">
      <Navbar />

      <main id="main-content" className="flex-1 flex flex-col">
        <div className="mx-auto w-full max-w-[1440px] px-4 pt-6 sm:px-8 lg:px-12">
          <Breadcrumbs
            items={[{ label: "Home", href: "/" }, { label: "Features" }]}
          />
        </div>
        <WhyChooseSection />
        <CategoryBrowseSection />
        <OrganizationBrowseSection />
        <Suspense
          fallback={
            <div
              className="border-y border-slate-200/80 bg-[#EFF6FF]/70 py-10 text-center text-sm text-slate-500"
              aria-live="polite"
            >
              Loading platform statistics...
            </div>
          }
        >
          <StatsSection />
        </Suspense>
        <CtaSection />
      </main>

      <Footer />
    </div>
  );
}
