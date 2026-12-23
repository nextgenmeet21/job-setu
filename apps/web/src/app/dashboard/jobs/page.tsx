import type { Metadata } from "next";
import PortalSection from "@/features/profile/components/PortalSection";

export const metadata: Metadata = {
  title: "Eligible Jobs | Job Setu",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <PortalSection view="jobs" />;
}
