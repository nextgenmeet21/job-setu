import type { Metadata } from "next";
import { Suspense } from "react";
import {
  getStaticPageMetadata,
  StaticPageServer,
} from "@/features/content/components/StaticPageServer";

export async function generateMetadata(): Promise<Metadata> {
  return getStaticPageMetadata("terms");
}

export default function TermsPage() {
  return (
    <Suspense fallback={<p className="p-10 text-center text-sm">Loading page...</p>}>
      <StaticPageServer slug="terms" />
    </Suspense>
  );
}
