import type { Metadata } from "next";
import { Navbar } from "@/components/common/Navbar";
import { Breadcrumbs } from "@/components/common/Breadcrumbs";
import { HowItWorksSection } from "@/components/home/HowItWorksSection";
import { WhyChooseSection } from "@/components/home/WhyChooseSection";
import { FaqSection } from "@/components/home/FaqSection";
import { CtaSection } from "@/components/home/CtaSection";
import { Footer } from "@/components/common/Footer";

export const metadata: Metadata = {
  title: "How Job Setu Works | Job Setu",
  description:
    "Learn how Job Setu helps you discover verified Government IT openings, match eligibility, apply on official portals, and track closing deadlines in 4 simple steps.",
};

export default function HowItWorksPage() {
  return (
    <div className="min-h-screen flex flex-col bg-white text-[#102B55] overflow-x-hidden pb-[calc(4.5rem+env(safe-area-inset-bottom))] lg:pb-0">
      <Navbar />

      <main id="main-content" className="flex-1 flex flex-col">
        <div className="border-b border-slate-200/80 bg-[#F5F7FA]">
          <div className="mx-auto w-full max-w-[1640px] px-4 pt-6 sm:px-8 lg:px-12">
            <Breadcrumbs
              items={[{ label: "Home", href: "/" }, { label: "How It Works" }]}
            />
          </div>
        </div>
        <HowItWorksSection />
        <WhyChooseSection />
        <FaqSection />
        <CtaSection />
      </main>

      <Footer />
    </div>
  );
}
