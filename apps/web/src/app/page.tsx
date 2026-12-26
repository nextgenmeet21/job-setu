import { Suspense } from "react";
import dynamic from "next/dynamic";

import { Navbar } from "@/components/common/Navbar";
import { HeroSection } from "@/components/home/HeroSection";
import { HomeHighlightsServer } from "@/components/home/HomeHighlightsServer";
import { HomeHubBrowseServer } from "@/components/home/HomeHubBrowseServer";

const HomeFeaturesSection = dynamic(() =>
  import("@/components/home/HomeFeaturesSection").then(
    (m) => m.HomeFeaturesSection,
  ),
);

const HomeHowItWorksSection = dynamic(() =>
  import("@/components/home/HomeHowItWorksSection").then(
    (m) => m.HomeHowItWorksSection,
  ),
);

const FaqSection = dynamic(() =>
  import("@/components/home/FaqSection").then((m) => m.FaqSection),
);

const AdSlot = dynamic(() =>
  import("@/components/common/AdSlot").then((m) => m.AdSlot),
);

const Footer = dynamic(() =>
  import("@/components/common/Footer").then((m) => m.Footer),
);

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col bg-white text-[#0B192C] overflow-x-hidden pb-[calc(4.5rem+env(safe-area-inset-bottom))] lg:pb-0">
      <Navbar />

      <main id="main-content" className="flex-1 flex flex-col">
        <HeroSection />
        <div className="min-h-[90px] w-full">
          <AdSlot placement="home" />
        </div>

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
      </main>

      <Footer />
    </div>
  );
}
