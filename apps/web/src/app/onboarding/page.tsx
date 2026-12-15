import type { Metadata } from "next";
import OnboardingWizard from "@/features/profile/components/OnboardingWizard";

export const metadata: Metadata = {
  title: "Complete Your Profile | Job Setu",
  description:
    "Complete your one-time candidate onboarding on Job Setu to unlock verified Government IT job matching across India.",
  robots: { index: false, follow: false },
};

export default function OnboardingPage() {
  return <OnboardingWizard />;
}
