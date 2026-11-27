
import { Suspense } from "react";

import { Navbar } from "@/components/common/Navbar";
import { HeroSection } from "@/components/home/HeroSection";
import { CategoryBrowseSection } from "@/components/home/CategoryBrowseSection";
import { OrganizationBrowseSection } from "@/components/home/OrganizationBrowseSection";
import { HowItWorksSection } from "@/components/home/HowItWorksSection";
import { WhyChooseSection } from "@/components/home/WhyChooseSection";
import { StatsSection } from "@/components/layout/StatsSection";
import { JobAlertsBanner } from "@/components/home/JobAlertsBanner";
import { FaqSection } from "@/components/home/FaqSection";
import { CtaSection } from "@/components/home/CtaSection";
import { Footer } from "@/components/common/Footer";

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900 selection:bg-orange-500 selection:text-white overflow-x-hidden">
      <Navbar />

      <main id="main-content" className="flex-1 flex flex-col">
        <HeroSection />
        <CategoryBrowseSection />
        <OrganizationBrowseSection />
        <HowItWorksSection />
        <WhyChooseSection />

        <Suspense
          fallback={
            <div
              className="py-12 text-center text-sm text-slate-500"
              aria-live="polite"
            >
              Loading platform statistics...
            </div>
          }
        >
          <StatsSection />
        </Suspense>

        <JobAlertsBanner />
        <FaqSection />
        <CtaSection />
      </main>

      <Footer />
    </div>
  );
}
