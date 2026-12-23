import type { Metadata } from "next";
import PortalSection from "@/features/profile/components/PortalSection";

export const metadata: Metadata = {
  title: "Profile Checklist | Job Setu",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <PortalSection view="checklist" />;
}
