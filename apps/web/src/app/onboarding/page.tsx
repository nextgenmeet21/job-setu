import type { Metadata } from "next";
import OnboardingWizard from "@/features/profile/components/OnboardingWizard";

export const metadata: Metadata = {
  title: "Profile Setup (Onboarding) | Job Setu",
  description:
    "Complete your one-time eligibility profile on Job Setu before accessing your candidate dashboard.",
  robots: { index: false, follow: false },
};

export default function OnboardingPage() {
  return <OnboardingWizard />;
}
