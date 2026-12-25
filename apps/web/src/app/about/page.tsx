import type { Metadata } from "next";
import { Suspense } from "react";
import {
  getStaticPageMetadata,
  StaticPageServer,
} from "@/features/content/components/StaticPageServer";

export async function generateMetadata(): Promise<Metadata> {
  return getStaticPageMetadata("about");
}

export default function AboutPage() {
  return (
    <Suspense fallback={<p className="p-10 text-center text-sm">Loading page...</p>}>
      <StaticPageServer slug="about" />
    </Suspense>
  );
}
