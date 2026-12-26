import { Suspense } from "react";
import type { Metadata } from "next";
import ConsentGatePage from "@/features/auth/components/ConsentGatePage";

export const metadata: Metadata = {
  title: "Terms & Privacy Consent | Job Setu",
  robots: { index: false, follow: false },
};

export default function ConsentPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-[#F8FAFC] text-sm font-semibold text-slate-600">
          Loading consent step...
        </div>
      }
    >
      <ConsentGatePage />
    </Suspense>
  );
}
