import type { Metadata } from "next";
import CandidateDashboard from "@/features/profile/components/CandidateDashboard";

export const metadata: Metadata = {
  title: "Candidate Dashboard | Job Setu",
  description:
    "View your Job Setu eligibility readiness, saved qualifications, and Government IT job recommendations.",
  robots: { index: false, follow: false },
};

export default function DashboardPage() {
  return <CandidateDashboard />;
}
