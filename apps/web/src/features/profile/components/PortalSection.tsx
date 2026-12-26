"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { AdSlot } from "@/components/common/AdSlot";
import { JobCard } from "@/components/ui/JobCard";
import JobsBrowser from "@/features/jobs/components/JobsBrowser";
import type { JobListing } from "@/data/home-data";
import { AuthApiError, markCandidatePortalActive } from "@/features/auth/services/auth.service";
import { CandidatePortalShell } from "@/features/profile/components/CandidatePortalShell";
import { getErrorMessage } from "@/features/profile/components/ProfileStepForms";
import { fetchCandidateProfile, type HydratedCandidateProfile } from "@/features/profile/services/profile.service";
import { fetchRecommendedJobs, fetchSavedJobs } from "@/services/stats.service";

type View = "jobs" | "alerts";

const HEADINGS: Record<View, [string, string]> = {
  jobs: ["Eligible Jobs", "Jobs that match your profile"],
  alerts: ["Closing Soon Alerts", "Eligible jobs whose last date is near"],
};

type Data = { profile: HydratedCandidateProfile; matched: JobListing[]; savedCount: number };

const closingWithin = (jobs: JobListing[], days: number) =>
  jobs
    .filter((job) => job.daysLeft != null && job.daysLeft >= 0 && job.daysLeft <= days)
    .sort((a, b) => (a.daysLeft ?? 0) - (b.daysLeft ?? 0));

export default function PortalSection({ view }: { view: View }) {
  const router = useRouter();
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [days, setDays] = useState(14);

  useEffect(() => {
    let mounted = true;
    fetchCandidateProfile()
      .then(async (profile) => {
        if (!mounted) return;
        if (!profile.user.onboarding_completed) {
          router.replace("/onboarding");
          return;
        }
        const [matched, saved] = await Promise.all([
          fetchRecommendedJobs(),
          fetchSavedJobs(),
        ]);
        if (!mounted) return;
        markCandidatePortalActive();
        setData({ profile, matched, savedCount: saved.length });
      })
      .catch((err: unknown) => {
        if (!mounted) return;
        if (err instanceof AuthApiError && err.status === 401) {
          router.replace("/login?next=dashboard");
          return;
        }
        setError(getErrorMessage(err));
      });
    return () => {
      mounted = false;
    };
  }, [router]);

  const [title, subtitle] = HEADINGS[view];
  const matched = data?.matched ?? [];
  const jobs = closingWithin(matched, days);

  return (
    <CandidatePortalShell
      activeNav={view}
      userName={data?.profile.user.name}
      subtitleLabel={data?.profile.user.email}
      counts={data ? { matched: matched.length, saved: data.savedCount, closing: closingWithin(matched, 14).length } : undefined}
    >
      <div className="space-y-5">
        <section className="surface p-5 sm:p-8">
          <h1 className="text-2xl font-extrabold text-[#0B192C]">{title}</h1>
          <p className="mt-1.5 text-sm text-slate-600">{subtitle}</p>
        </section>

        {error && <p role="alert" className="surface p-5 text-sm font-bold text-red-600">{error}</p>}
        {!error && !data && <Loader2 className="mx-auto h-8 w-8 animate-spin text-[#2563EB]" aria-label="Loading" />}

        {data && (
          <AdSlot
            placement={view === "jobs" ? "dashboard_jobs" : "dashboard_alerts"}
            className="!my-1 !px-0"
          />
        )}

        {data && view === "jobs" && <JobsBrowser embedded defaultOnlyEligible />}

        {data && view === "alerts" && (
          <>
            <div className="flex gap-2">
              {[7, 14, 30].map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={days === value}
                  onClick={() => setDays(value)}
                  className={"min-h-[40px] rounded-full px-4 text-xs font-bold " + (days === value ? "bg-[#0B192C] text-white" : "border border-slate-200 bg-white text-[#0B192C]")}
                >
                  {value} days
                </button>
              ))}
            </div>

            {jobs.length > 0 ? (
              <div className="grid gap-4 md:grid-cols-2">
                {jobs.map((job) => <JobCard key={job.id} job={job} />)}
              </div>
            ) : (
              <div className="surface p-8 text-center text-sm text-slate-600">
                <p>No jobs to show right now.</p>
                <Link href="/dashboard/jobs" className="mt-3 inline-block font-bold text-[#2563EB]">Browse all jobs</Link>
              </div>
            )}
          </>
        )}
      </div>
    </CandidatePortalShell>
  );
}
