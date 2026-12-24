import { Suspense } from "react";

import { AuthenticatedHomeRedirect } from "@/features/auth/components/AuthenticatedHomeRedirect";
import { Navbar } from "@/components/common/Navbar";
import { HeroSection } from "@/components/home/HeroSection";
import { LatestJobsSection } from "@/components/ui/JobCard";
import { CategoryBrowseSection } from "@/components/home/CategoryBrowseSection";
import { OrganizationBrowseSection } from "@/components/home/OrganizationBrowseSection";
import { HowItWorksSection } from "@/components/home/HowItWorksSection";
import { WhyChooseSection } from "@/components/home/WhyChooseSection";
import { StatsSection } from "@/components/layout/StatsSection";
import { JobAlertsBanner } from "@/components/home/JobAlertsBanner";
import { HomeHighlightsServer } from "@/components/home/HomeHighlightsServer";
import { AdSlot } from "@/components/common/AdSlot";
import { CtaSection } from "@/components/home/CtaSection";
import { Footer } from "@/components/common/Footer";

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col bg-white text-[#102B55] overflow-x-hidden pb-[calc(4.5rem+env(safe-area-inset-bottom))] lg:pb-0">
      <AuthenticatedHomeRedirect />
      <Navbar />

      <main id="main-content" className="flex-1 flex flex-col">
        <HeroSection />
        <LatestJobsSection />
        <Suspense fallback={null}>
          <HomeHighlightsServer />
        </Suspense>
        <CategoryBrowseSection />
        <OrganizationBrowseSection />
        <HowItWorksSection />
        <WhyChooseSection />

        <Suspense
          fallback={
            <div
              className="border-y border-slate-200/80 bg-[#EFF7FF]/70 py-10 text-center text-sm text-slate-500"
              aria-live="polite"
            >
              Loading platform statistics...
            </div>
          }
        >
          <StatsSection />
        </Suspense>

        <AdSlot placement="home" />
        <JobAlertsBanner />
        <CtaSection />
      </main>

      <Footer />
    </div>
  );
}
