import type { Metadata } from "next";
import SavedJobsView from "@/features/jobs/components/SavedJobsView";

export const metadata: Metadata = {
  title: "Saved Jobs | Job Setu",
  robots: { index: false, follow: false },
};

export default function SavedJobsPage() {
  return <SavedJobsView />;
}
