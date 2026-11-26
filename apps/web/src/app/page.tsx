
import { Navbar } from "@/components/common/Navbar";
import { HeroSection } from "@/components/home/HeroSection";
import { HowItWorksSection } from "@/components/home/HowItWorksSection";
import { CategoryBrowseSection } from "@/components/home/CategoryBrowseSection";
import { OrganizationBrowseSection } from "@/components/home/OrganizationBrowseSection";
import { WhyChooseSection } from "@/components/home/WhyChooseSection";
import { JobAlertsBanner } from "@/components/home/JobAlertsBanner";
import { FaqSection } from "@/components/home/FaqSection";
import { CtaSection } from "@/components/home/CtaSection";
import { Footer } from "@/components/common/Footer";

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900 selection:bg-orange-500 selection:text-white overflow-x-hidden">

      {/* 2. Main Navigation Bar */}
      <Navbar />

      {/* Main Content Area with Skip Target */}
      <main id="main-content" className="flex-1 flex flex-col">
        {/* 3. Hero Section */}
        <HeroSection />

        {/* 4. How Job Setu Works */}
        <HowItWorksSection />

        {/* 5. Browse Jobs by Category */}
        <CategoryBrowseSection />

        {/* 6. Browse by Organization */}
        <OrganizationBrowseSection />

        {/* 7. Why Choose Job Setu */}
        <WhyChooseSection />

        {/* 8. Job Alerts Promotional Banner */}
        <JobAlertsBanner />

        {/* 9. Frequently Asked Questions */}
        <FaqSection />

        {/* 10. Create Free Account Call to Action */}
        <CtaSection />
      </main>

      {/* 11. Footer */}
      <Footer />
    </div>
  );
}
