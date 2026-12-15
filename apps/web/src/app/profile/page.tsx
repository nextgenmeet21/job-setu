import type { Metadata } from "next";
import CandidateProfilePage from "@/features/profile/components/CandidateProfilePage";

export const metadata: Metadata = {
  title: "My Profile | Job Setu",
  description:
    "Edit your Job Setu candidate profile, qualifications, skills, job preferences, and resume.",
  robots: { index: false, follow: false },
};

export default function ProfilePage() {
  return <CandidateProfilePage />;
}
