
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

      {/* 1. Main Navigation Bar */}
      <Navbar />

      {/* Main Content Area */}
      <main id="main-content" className="flex-1 flex flex-col">

        {/* 2. Hero Section */}
        <HeroSection />

        {/* 3. Browse Jobs by Category */}
        <CategoryBrowseSection />

        {/* 4. Browse Jobs by Organization */}
        <OrganizationBrowseSection />

        {/* 5. How Job Setu Works */}
        <HowItWorksSection />

        {/* 6. Why Choose Job Setu */}
        <WhyChooseSection />

        {/* 7. Homepage Statistics */}
        <StatsSection />

        {/* 8. Job Alerts Promotional Banner */}
        <JobAlertsBanner />

        {/* 9. Frequently Asked Questions */}
        <FaqSection />

        {/* 10. Create Free Account CTA */}
        <CtaSection />

      </main>

      {/* 11. Footer */}
      <Footer />
    </div>
  );
}
