import { Suspense } from "react";
import type { Metadata } from "next";
import LoginPage from "@/features/auth/components/LoginPage";

export const metadata: Metadata = {
  title: "Login | Job Setu",
  description:
    "Sign in or create your free Job Setu account to discover verified Government IT jobs, check eligibility, and receive instant alerts.",
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-[#f5f8ff] text-sm font-semibold text-slate-600">
          Loading sign-in page...
        </div>
      }
    >
      <LoginPage />
    </Suspense>
  );
}
