"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bookmark, Loader2 } from "lucide-react";
import { Navbar } from "@/components/common/Navbar";
import { Footer } from "@/components/common/Footer";
import { JobCard } from "@/components/ui/JobCard";
import type { JobListing } from "@/data/home-data";
import { AuthApiError } from "@/features/auth/services/auth.service";
import { fetchSavedJobs } from "@/services/stats.service";

export default function SavedJobsView() {
  const router = useRouter();
  const [jobs, setJobs] = useState<JobListing[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    fetchSavedJobs()
      .then((list) => {
        if (mounted) {
          setJobs(list);
          setIsLoading(false);
        }
      })
      .catch((err) => {
        if (!mounted) return;
        if (err instanceof AuthApiError && err.status === 401) {
          router.replace("/login?next=saved");
          return;
        }
        setIsLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [router]);

  return (
    <div className="min-h-dvh overflow-x-hidden bg-gradient-to-b from-[#EFF7FF] via-[#F5F7FA] to-white pb-[calc(4.75rem+env(safe-area-inset-bottom))] lg:pb-0">
      <Navbar />

      <main className="mx-auto max-w-[1280px] px-4 py-6 sm:px-8 sm:py-10">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-extrabold text-[#102B55] sm:text-3xl">
              Saved Government IT Jobs
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Track deadlines on bookmarked notifications before closing dates.
            </p>
          </div>
          <Link
            href="/dashboard"
            className="text-xs font-bold text-[#0866F5] hover:underline sm:text-sm"
          >
            Back to Dashboard →
          </Link>
        </div>

        {isLoading ? (
          <div className="rounded-[26px] border border-slate-200 bg-white p-14 text-center">
            <Loader2 className="mx-auto h-9 w-9 animate-spin text-[#0866F5]" />
          </div>
        ) : jobs.length === 0 ? (
          <div className="rounded-[26px] border border-dashed border-slate-200 bg-white p-12 text-center">
            <Bookmark className="mx-auto h-10 w-10 text-[#0866F5]" />
            <h2 className="font-display mt-3 text-xl font-extrabold text-[#102B55]">
              No Saved Jobs Yet
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Tap the bookmark icon on any Government IT notification to save it here.
            </p>
            <Link
              href="/#latest-jobs"
              className="mt-5 inline-flex min-h-[44px] items-center rounded-full bg-[#0866F5] px-6 text-sm font-bold text-white"
            >
              Browse Latest Jobs
            </Link>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {jobs.map((job) => (
              <JobCard
                key={job.id}
                job={job}
                onSavedChange={(jobId, saved) => {
                  if (!saved) {
                    setJobs((prev) => prev.filter((item) => item.id !== jobId));
                  }
                }}
              />
            ))}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
