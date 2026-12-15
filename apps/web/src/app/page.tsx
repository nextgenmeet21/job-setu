import { Navbar } from "@/components/common/Navbar";
import { HeroSection } from "@/components/home/HeroSection";
import { CategoryBrowseSection } from "@/components/home/CategoryBrowseSection";
import { OrganizationBrowseSection } from "@/components/home/OrganizationBrowseSection";
import { LatestJobsSection } from "@/components/ui/JobCard";
import { HowItWorksSection } from "@/components/home/HowItWorksSection";
import { WhyChooseSection } from "@/components/home/WhyChooseSection";
import { CtaSection } from "@/components/home/CtaSection";
import { Footer } from "@/components/common/Footer";

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col bg-white text-[#102B55] overflow-x-hidden">
      <Navbar />

      <main id="main-content" className="flex-1 flex flex-col">
        <HeroSection />
        <CategoryBrowseSection />
        <OrganizationBrowseSection />
        <LatestJobsSection />
        <HowItWorksSection />
        <WhyChooseSection />
        <CtaSection />
      </main>

      <Footer />
    </div>
  );
}
