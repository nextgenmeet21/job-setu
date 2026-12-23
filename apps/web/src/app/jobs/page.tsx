import type { Metadata } from "next";
import JobsBrowser from "@/features/jobs/components/JobsBrowser";

export const metadata: Metadata = { title: "All IT Jobs | Job Setu" };

export default function JobsPage() {
  return <JobsBrowser />;
}
