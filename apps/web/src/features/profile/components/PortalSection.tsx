"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Circle, Loader2 } from "lucide-react";
import { JobCard } from "@/components/ui/JobCard";
import type { JobListing } from "@/data/home-data";
import { AuthApiError, markCandidatePortalActive } from "@/features/auth/services/auth.service";
import { CandidatePortalShell } from "@/features/profile/components/CandidatePortalShell";
import { getErrorMessage } from "@/features/profile/components/ProfileStepForms";
import { fetchCandidateProfile, type HydratedCandidateProfile } from "@/features/profile/services/profile.service";
import { fetchRecommendedJobs, fetchSavedJobs } from "@/services/stats.service";

type View = "jobs" | "alerts" | "checklist";

const HEADINGS: Record<View, [string, string]> = {
  jobs: ["Eligible Jobs", "Jobs that match your profile"],
  alerts: ["Closing Soon Alerts", "Eligible jobs whose last date is near"],
  checklist: ["Profile Checklist", "Complete your profile for better matches"],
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
  const [search, setSearch] = useState("");
  const [days, setDays] = useState(14);

  useEffect(() => {
    let mounted = true;
    Promise.all([fetchCandidateProfile(), fetchRecommendedJobs(), fetchSavedJobs()])
      .then(([profile, matched, saved]) => {
        if (!mounted) return;
        if (!profile.user.onboarding_completed) {
          router.replace("/onboarding");
          return;
        }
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
  const term = search.trim().toLowerCase();
  const jobs =
    view === "alerts"
      ? closingWithin(matched, days)
      : matched.filter((job) => (job.title + " " + job.organization).toLowerCase().includes(term));

  const done = data?.profile.completion.required_steps_done;
  const checklist =
    data && done
      ? [
          { label: "Basic details", done: done.basic },
          { label: "Category & domicile", done: done.category },
          { label: "Education", done: done.education },
          { label: "Skills", done: data.profile.skills.skill_ids.length > 0 || data.profile.skills.custom_skills.length > 0 },
          { label: "Work experience", done: data.profile.experiences.length > 0 },
          { label: "Preferences", done: done.preferences },
          { label: "Resume on file", done: done.resume },
        ]
      : [];
  const doneCount = checklist.filter((item) => item.done).length;

  return (
    <CandidatePortalShell
      activeNav={view}
      userName={data?.profile.user.name}
      subtitleLabel={data?.profile.user.email}
      counts={data ? { matched: matched.length, saved: data.savedCount, closing: closingWithin(matched, 14).length } : undefined}
    >
      <div className="space-y-5">
        <section className="surface p-5 sm:p-8">
          <h1 className="text-2xl font-extrabold text-[#102B55]">{title}</h1>
          <p className="mt-1.5 text-sm text-slate-600">{subtitle}</p>
        </section>

        {error && <p role="alert" className="surface p-5 text-sm font-bold text-red-600">{error}</p>}
        {!error && !data && <Loader2 className="mx-auto h-8 w-8 animate-spin text-[#0866F5]" aria-label="Loading" />}

        {data && view === "jobs" && (
          <input
            type="search"
            aria-label="Search eligible jobs"
            placeholder="Search by title or organisation"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="min-h-[44px] w-full max-w-md rounded-xl border border-slate-200 bg-white px-3 text-sm"
          />
        )}

        {data && view === "alerts" && (
          <div className="flex gap-2">
            {[7, 14, 30].map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={days === value}
                onClick={() => setDays(value)}
                className={"min-h-[40px] rounded-full px-4 text-xs font-bold " + (days === value ? "bg-[#102B55] text-white" : "border border-slate-200 bg-white text-[#102B55]")}
              >
                {value} days
              </button>
            ))}
          </div>
        )}

        {data && view !== "checklist" && (
          jobs.length > 0 ? (
            <div className="grid gap-4 md:grid-cols-2">
              {jobs.map((job) => <JobCard key={job.id} job={job} />)}
            </div>
          ) : (
            <div className="surface p-8 text-center text-sm text-slate-600">
              <p>No jobs to show right now.</p>
              <Link href="/jobs" className="mt-3 inline-block font-bold text-[#0866F5]">Browse all jobs</Link>
            </div>
          )
        )}

        {data && view === "checklist" && (
          <section className="surface p-5 sm:p-8">
            <p className="text-sm font-bold text-[#102B55]">{doneCount} of {checklist.length} done</p>
            <progress value={doneCount} max={checklist.length} aria-label="Profile progress" className="mt-2 h-2 w-full" />
            <ul className="mt-4 divide-y divide-slate-100">
              {checklist.map((item) => (
                <li key={item.label} className="flex items-center justify-between gap-3 py-3">
                  <span className="flex items-center gap-2.5 text-sm text-[#102B55]">
                    {item.done ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <Circle className="h-4 w-4 text-slate-400" />}
                    {item.label}
                  </span>
                  <Link href="/profile" className="text-xs font-bold text-[#0866F5]">
                    {item.done ? "Edit" : "Complete"}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </CandidatePortalShell>
  );
}
