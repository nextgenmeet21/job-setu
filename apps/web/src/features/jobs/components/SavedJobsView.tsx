"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bookmark, Loader2 } from "lucide-react";
import { SmartBackButton } from "@/components/common/SmartBackButton";
import { AdSlot } from "@/components/common/AdSlot";
import { AmbientBackground } from "@/components/common/AmbientBackground";
import { JobCard } from "@/components/ui/JobCard";
import type { JobListing } from "@/data/home-data";
import {
  AuthApiError,
  markCandidatePortalActive,
} from "@/features/auth/services/auth.service";
import { CandidatePortalShell } from "@/features/profile/components/CandidatePortalShell";
import {
  fetchCandidateProfile,
  type HydratedCandidateProfile,
} from "@/features/profile/services/profile.service";
import { fetchSavedJobs } from "@/services/stats.service";

export default function SavedJobsView() {
  const router = useRouter();
  const [jobs, setJobs] = useState<JobListing[]>([]);
  const [profile, setProfile] = useState<HydratedCandidateProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    Promise.all([fetchCandidateProfile(), fetchSavedJobs()])
      .then(([profileData, list]) => {
        if (!mounted) return;
        if (!profileData.user.onboarding_completed) {
          router.replace("/onboarding");
          return;
        }
        markCandidatePortalActive();
        setProfile(profileData);
        setJobs(list);
        setIsLoading(false);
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

  if (isLoading) {
    return (
      <div className="relative flex min-h-dvh items-center justify-center px-4">
        <AmbientBackground />
        <div className="surface w-full max-w-md p-14 text-center">
          <Loader2 className="mx-auto h-9 w-9 animate-spin text-[#0866F5]" />
          <p className="mt-4 text-sm font-bold text-[#102B55]">
            Loading your saved jobs...
          </p>
        </div>
      </div>
    );
  }

  return (
    <CandidatePortalShell
      activeNav="saved"
      userName={profile?.user.name}
      subtitleLabel={profile?.user.email}
      counts={{ saved: jobs.length }}
    >
      <div className="space-y-6">
        <section className="animate-rise surface relative isolate overflow-hidden p-4 sm:p-6">
          <span
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#FF8A00] via-[#0866F5]/30 to-[#12B76A]"
          />
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="mb-1 text-[11px] font-bold uppercase tracking-[0.14em] text-[#0866F5]">
                Job Setu Candidate
              </p>
              <h1 className="text-xl font-extrabold tracking-tight text-[#102B55] sm:text-[26px]">
                Saved Government IT Jobs
              </h1>
              <p className="mt-1.5 text-xs text-slate-600 sm:text-[13px]">
                Track deadlines on bookmarked notifications before closing dates.
              </p>
            </div>

            <SmartBackButton
              fallbackHref="/dashboard"
              label="Back"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border-2 border-[#0866F5] bg-white/60 px-4 py-2 text-xs font-bold text-[#0866F5] backdrop-blur transition hover:bg-[#0866F5] hover:text-white"
            />
          </div>
        </section>

        {jobs.length === 0 ? (
          <div className="rounded-[26px] border border-dashed border-slate-200 bg-white p-12 text-center shadow-xs">
            <Bookmark className="mx-auto h-10 w-10 text-[#0866F5]" />
            <h2 className="font-display mt-3 text-xl font-extrabold text-[#102B55]">
              No Saved Jobs Yet
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Tap the bookmark icon on any Government IT notification to save it here.
            </p>
            <Link
              href="/dashboard/jobs"
              className="mt-5 inline-flex min-h-[44px] items-center rounded-full bg-[#0866F5] px-6 text-sm font-bold text-white"
            >
              Browse Latest Jobs
            </Link>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {jobs.map((job) => {
              const expired = job.status === "expired" || (job.daysLeft ?? 0) < 0;
              return (
                <div key={job.id} className={expired ? "opacity-60 grayscale" : undefined}>
                  {expired && <p className="mb-1 text-xs font-bold text-slate-600">Expired</p>}
                  <JobCard
                    job={job}
                    onSavedChange={(jobId, saved) => {
                      if (!saved) {
                        setJobs((prev) => prev.filter((item) => item.id !== jobId));
                      }
                    }}
                  />
                </div>
              );
            })}
          </div>
        )}

        <AdSlot placement="saved" className="!my-1 !px-0" />
      </div>
    </CandidatePortalShell>
  );
}
