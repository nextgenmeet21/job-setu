import { Suspense } from "react";

import { Navbar } from "@/components/common/Navbar";
import { HeroSection } from "@/components/home/HeroSection";
import { OrgMarqueeSection } from "@/components/home/OrgMarqueeSection";
import { HomeHighlightsServer } from "@/components/home/HomeHighlightsServer";
import { HomeFeaturesSection } from "@/components/home/HomeFeaturesSection";
import { HomeHowItWorksSection } from "@/components/home/HomeHowItWorksSection";
import { HomeHubBrowseServer } from "@/components/home/HomeHubBrowseServer";
import { FaqSection } from "@/components/home/FaqSection";
import { AdSlot } from "@/components/common/AdSlot";
import { Footer } from "@/components/common/Footer";

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col bg-white text-[#0B192C] overflow-x-hidden pb-[calc(4.5rem+env(safe-area-inset-bottom))] lg:pb-0">
      <Navbar />

      <main id="main-content" className="flex-1 flex flex-col">
        <HeroSection />
        <OrgMarqueeSection />

        <Suspense
          fallback={
            <section className="border-y border-slate-200/80 bg-[#F8FAFC] py-14 text-center text-sm text-slate-500">
              Loading live job notifications...
            </section>
          }
        >
          <HomeHighlightsServer />
        </Suspense>

        <HomeFeaturesSection />
        <HomeHowItWorksSection />

        <Suspense
          fallback={
            <section className="bg-white py-14 text-center text-sm text-slate-500">
              Loading quick hub directory...
            </section>
          }
        >
          <HomeHubBrowseServer />
        </Suspense>

        <FaqSection maxItems={5} />
        <AdSlot placement="home" />
      </main>

      <Footer />
    </div>
  );
}
