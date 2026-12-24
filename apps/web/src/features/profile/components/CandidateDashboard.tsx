"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Bell,
  BookmarkCheck,
  BriefcaseBusiness,
  Building2,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  Circle,
  Clock,
  Download,
  FileText,
  Pencil,
  UserCheck,
} from "lucide-react";
import { AmbientBackground } from "@/components/common/AmbientBackground";
import { PillButton } from "@/components/common/PillButton";
import { RotatingWord } from "@/components/common/RotatingWord";
import { JobCard } from "@/components/ui/JobCard";
import type { JobListing } from "@/data/home-data";
import {
  AuthApiError,
  markCandidatePortalActive,
} from "@/features/auth/services/auth.service";
import {
  CandidatePortalShell,
  type PortalNavKey,
} from "@/features/profile/components/CandidatePortalShell";
import OnboardingWizard from "@/features/profile/components/OnboardingWizard";
import {
  clearCandidateProfileCache,
  fetchCandidateProfile,
  fetchLookups,
  getResumeDownloadLink,
  type HydratedCandidateProfile,
  type MasterLookups,
  type RequiredOnboardingStepKey,
} from "@/features/profile/services/profile.service";
import {
  fetchCachedDefaultPublicJobs,
  fetchRecommendedJobs,
  fetchSavedJobs,
  invalidateJobsCaches,
} from "@/services/stats.service";
import { getErrorMessage } from "@/features/profile/components/ProfileStepForms";

type FeedTab = "matched" | "latest" | "saved";

function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

function todayLine(): string {
  return new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function CountUp({ value }: { value: number }) {
  const [shown, setShown] = useState(0);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const duration = reduce ? 0 : 750;
    let frame = 0;
    let start: number | null = null;
    const tick = (now: number) => {
      start ??= now;
      const t = duration ? Math.min(1, (now - start) / duration) : 1;
      setShown(Math.round(value * (1 - Math.pow(1 - t, 3))));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);

  return <>{shown.toLocaleString("en-IN")}</>;
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading candidate dashboard">
      <div className="h-44 surface p-8 animate-pulse space-y-3">
        <div className="h-8 w-64 rounded bg-slate-200" />
        <div className="h-5 w-80 rounded bg-slate-100" />
        <div className="h-4 w-48 rounded bg-slate-100" />
      </div>
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        {[0, 1, 2, 3].map((idx) => (
          <div key={idx} className="h-36 surface p-5 animate-pulse space-y-3">
            <div className="h-3.5 w-24 rounded bg-slate-200" />
            <div className="h-8 w-16 rounded bg-slate-200" />
            <div className="h-3 w-36 rounded bg-slate-100" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="h-56 surface p-5 animate-pulse" />
        <div className="h-56 surface p-5 animate-pulse" />
      </div>
    </div>
  );
}

export default function CandidateDashboard() {
  const router = useRouter();
  const [profile, setProfile] = useState<HydratedCandidateProfile | null>(null);
  const [lookups, setLookups] = useState<MasterLookups | null>(null);
  const [matchedJobs, setMatchedJobs] = useState<JobListing[]>([]);
  const [allJobs, setAllJobs] = useState<JobListing[]>([]);
  const [savedJobs, setSavedJobs] = useState<JobListing[]>([]);
  const [feedTab, setFeedTab] = useState<FeedTab>("matched");
  const [closingWithin, setClosingWithin] = useState<number | null>(null);
  const [orgTypeFilter, setOrgTypeFilter] = useState<string>("all");
  const [sortMode, setSortMode] = useState<"closing" | "vacancies">("closing");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isDownloadingResume, setIsDownloadingResume] = useState(false);
  const [activeNav, setActiveNav] = useState<PortalNavKey>("dashboard");
  const [reloadNonce, setReloadNonce] = useState(0);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);

  const handleOnboarded = useCallback(() => {
    clearCandidateProfileCache();
    invalidateJobsCaches();
    setNeedsOnboarding(false);
    setIsLoading(true);
    setReloadNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    let mounted = true;

    Promise.all([
      fetchCandidateProfile(),
      fetchLookups(),
      fetchRecommendedJobs().catch(() => [] as JobListing[]),
      fetchCachedDefaultPublicJobs().then((r) => r.jobs).catch(() => [] as JobListing[]),
      fetchSavedJobs().catch(() => [] as JobListing[]),
    ])
      .then(([profileData, lookupData, recommended, publicList, saved]) => {
        if (!mounted) return;
        if (!profileData.user.onboarding_completed) {
          setNeedsOnboarding(true);
          setIsLoading(false);
          return;
        }
        markCandidatePortalActive();
        setProfile(profileData);
        setLookups(lookupData);
        setMatchedJobs(recommended);
        setAllJobs(publicList);
        setSavedJobs(saved);
        if (recommended.length === 0 && publicList.length > 0) {
          setFeedTab("latest");
        }
        setError(null);
        setIsLoading(false);
      })
      .catch((err: unknown) => {
        if (!mounted) return;
        if (err instanceof AuthApiError && err.status === 401) {
          router.replace("/login?next=dashboard");
          return;
        }
        setError(getErrorMessage(err));
        setIsLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [router, reloadNonce]);

  const handleDownloadResume = async () => {
    setIsDownloadingResume(true);
    try {
      const link = await getResumeDownloadLink();
      window.open(link.download_url, "_blank", "noopener,noreferrer");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsDownloadingResume(false);
    }
  };

  const stateMap = useMemo(
    () => new Map(lookups?.states.map((s) => [s.id, s.name]) ?? []),
    [lookups],
  );
  const categoryMap = useMemo(
    () => new Map(lookups?.categories.map((c) => [c.id, c.name]) ?? []),
    [lookups],
  );

  const closingSoonJobs = useMemo(
    () =>
      [...matchedJobs]
        .filter((j) => j.daysLeft != null && j.daysLeft >= 0 && j.daysLeft <= 14)
        .sort((a, b) => (a.daysLeft ?? 99) - (b.daysLeft ?? 99))
        .slice(0, 4),
    [matchedJobs],
  );

  const feedJobs = useMemo(() => {
    const base =
      feedTab === "matched" ? matchedJobs : feedTab === "saved" ? savedJobs : allJobs;
    let jobs = [...base];
    if (closingWithin != null) {
      jobs = jobs.filter(
        (j) => j.daysLeft != null && j.daysLeft >= 0 && j.daysLeft <= closingWithin,
      );
    }
    if (orgTypeFilter !== "all") {
      jobs = jobs.filter((j) => j.orgType === orgTypeFilter);
    }
    if (sortMode === "closing") {
      jobs.sort((a, b) => (a.daysLeft ?? 999) - (b.daysLeft ?? 999));
    } else {
      jobs.sort((a, b) => (b.vacancies ?? 0) - (a.vacancies ?? 0));
    }
    return jobs;
  }, [feedTab, matchedJobs, savedJobs, allJobs, closingWithin, orgTypeFilter, sortMode]);

  const checklist = useMemo(() => {
    if (!profile) return [];
    const done = profile.completion.required_steps_done;
    return [
      { label: "Basic details", done: done.basic, href: "/profile" },
      { label: "Category & domicile", done: done.category, href: "/profile" },
      { label: "Education", done: done.education, href: "/profile" },
      {
        label: "Skills",
        done:
          profile.skills.skill_ids.length > 0 || profile.skills.custom_skills.length > 0,
        href: "/profile",
      },
      { label: "Work experience", done: profile.experiences.length > 0, href: "/profile" },
      { label: "Preferences", done: done.preferences, href: "/profile" },
      { label: "Resume on file", done: done.resume, href: "/profile" },
    ];
  }, [profile]);

  const checklistDone = checklist.filter((c) => c.done).length;
  const missingSteps = profile?.completion.missing_required_steps ?? [];
  const stepLabels: Record<RequiredOnboardingStepKey, string> = {
    basic: "basic details",
    category: "category & domicile",
    education: "education",
    preferences: "preferences",
    resume: "resume",
  };

  const orgTypeOptions = useMemo(() => {
    const set = new Set<string>();
    allJobs.forEach((j) => set.add(j.orgType));
    return [...set];
  }, [allJobs]);

  const firstName = profile?.user.name?.trim() || "Candidate";

  if (isLoading) {
    return (
      <CandidatePortalShell activeNav="dashboard">
        <DashboardSkeleton />
      </CandidatePortalShell>
    );
  }

  if (needsOnboarding) {
    return (
      <CandidatePortalShell activeNav="dashboard">
        <OnboardingWizard onCompleted={handleOnboarded} />
      </CandidatePortalShell>
    );
  }

  if (error || !profile || !lookups) {
    return (
      <div className="relative flex min-h-dvh items-center justify-center px-4">
        <AmbientBackground />
        <div className="surface w-full max-w-md p-8 text-center">
          <AlertCircle className="mx-auto h-9 w-9 text-red-500" />
          <h1 className="font-display mt-3 text-xl font-extrabold text-[#102B55]">
            Unable to Load Dashboard
          </h1>
          <p className="mt-2 text-sm text-slate-600">{error}</p>
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setError(null);
                setIsLoading(true);
                setReloadNonce((n) => n + 1);
              }}
              className="inline-flex min-h-[44px] items-center rounded-full bg-[#0866F5] px-6 text-sm font-bold text-white transition hover:bg-[#0654CC]"
            >
              Retry
            </button>
            <Link
              href="/login?next=dashboard"
              className="inline-flex min-h-[44px] items-center rounded-full border border-slate-200 bg-white px-5 text-sm font-bold text-[#102B55] transition hover:bg-slate-50"
            >
              Sign In Again
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const jumpToFeed = (tab: FeedTab) => {
    setFeedTab(tab);
    document.getElementById("jobs")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <CandidatePortalShell
      activeNav={activeNav}
      userName={firstName}
      subtitleLabel={stateMap.get(profile.profile.domicile_state_id ?? "") ?? "India"}
      counts={{
        matched: matchedJobs.length,
        saved: savedJobs.length,
        closing: closingSoonJobs.length,
      }}
      onNavClick={(key) => {
        setActiveNav(key);
        if (key === "jobs") {
          setFeedTab("matched");
        }
      }}
    >
      {/* Top Greeting & Action Header matching AdminWorkspace */}
      <section className="animate-rise surface relative isolate flex flex-wrap items-center justify-between gap-4 overflow-hidden p-5 sm:p-8">
        <span
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#FF8A00] via-[#0866F5]/30 to-[#12B76A]"
        />
        <div className="min-w-0">
          <h1 className="font-extrabold tracking-tight text-[#102B55] text-3xl leading-[1.1] sm:text-[44px]">
            {greeting()}, <span className="text-[#0866F5]">{firstName}</span>
          </h1>
          <p className="mt-2 text-lg font-extrabold tracking-tight text-[#102B55] sm:text-2xl">
            Discovering{" "}
            <RotatingWord
              words={["Eligible Jobs", "Govt IT Roles", "PSU Drives", "Deadlines"]}
            />{" "}
            Across India
          </p>
          <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600 sm:text-[13px]">
            <span>{todayLine()} · Here&rsquo;s your career overview</span>
            {profile.profile.domicile_state_id && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  Domicile: {stateMap.get(profile.profile.domicile_state_id)}
                </span>
              </>
            )}
            {profile.profile.category_id && (
              <>
                <span aria-hidden="true">·</span>
                <span>Category: {categoryMap.get(profile.profile.category_id)}</span>
              </>
            )}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          <Link
            href="/profile"
            className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#0866F5] bg-white/60 px-5 py-2 text-xs font-bold text-[#0866F5] backdrop-blur transition hover:bg-[#0866F5] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0866F5]"
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            Edit Profile
          </Link>

          {profile.resume ? (
            <PillButton
              onClick={() => void handleDownloadResume()}
              disabled={isDownloadingResume}
            >
              <span className="inline-flex items-center gap-1.5">
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                {isDownloadingResume ? "Preparing..." : "Download Resume"}
              </span>
            </PillButton>
          ) : (
            <PillButton onClick={() => router.push("/profile")}>
              <span>Upload Resume</span>
            </PillButton>
          )}
        </div>
      </section>

      {/* Row 1: Four Clickable Stat Cards matching AdminDashboardOverview */}
      <section aria-label="Candidate overview statistics">
        <div className="stagger grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          <button
            type="button"
            onClick={() => jumpToFeed("matched")}
            className="group block min-w-0 surface p-3.5 text-left transition duration-200 motion-safe:hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0866F5] sm:p-5"
          >
            <div className="flex flex-col-reverse items-start gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
              <span className="min-w-0 max-w-full break-words text-[11px] font-semibold uppercase tracking-wide text-slate-600 group-hover:text-[#0866F5] sm:text-xs">
                Eligible Jobs
              </span>
              <span
                aria-hidden="true"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EFF7FF] text-[#0866F5]"
              >
                <BriefcaseBusiness className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-3 text-2xl font-bold tracking-tight text-[#102B55] tabular-nums sm:text-3xl">
              <CountUp value={matchedJobs.length} />
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[11px] text-slate-600 sm:mt-3 sm:text-xs">
              <span>Matches for your profile</span>
              <span className="font-semibold text-[#0866F5]">Browse</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => jumpToFeed("latest")}
            className="group block min-w-0 surface p-3.5 text-left transition duration-200 motion-safe:hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0866F5] sm:p-5"
          >
            <div className="flex flex-col-reverse items-start gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
              <span className="min-w-0 max-w-full break-words text-[11px] font-semibold uppercase tracking-wide text-slate-600 group-hover:text-[#0866F5] sm:text-xs">
                Published Jobs
              </span>
              <span
                aria-hidden="true"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-800"
              >
                <Building2 className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-3 text-2xl font-bold tracking-tight text-[#102B55] tabular-nums sm:text-3xl">
              <CountUp value={allJobs.length} />
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[11px] text-slate-600 tabular-nums sm:mt-3 sm:text-xs">
              <span>{closingSoonJobs.length} closing in 14d</span>
              <span className="font-semibold text-[#0866F5]">All drives</span>
            </div>
          </button>

          <Link
            href="/saved"
            className="group block min-w-0 surface p-3.5 text-left transition duration-200 motion-safe:hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0866F5] sm:p-5"
          >
            <div className="flex flex-col-reverse items-start gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
              <span className="min-w-0 max-w-full break-words text-[11px] font-semibold uppercase tracking-wide text-slate-600 group-hover:text-[#0866F5] sm:text-xs">
                Saved Jobs
              </span>
              <span
                aria-hidden="true"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"
              >
                <BookmarkCheck className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-3 text-2xl font-bold tracking-tight text-[#102B55] tabular-nums sm:text-3xl">
              <CountUp value={savedJobs.length} />
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[11px] text-slate-600 sm:mt-3 sm:text-xs">
              <span>Bookmarked deadlines</span>
              <span className="font-semibold text-[#0866F5]">Open</span>
            </div>
          </Link>

          <Link
            href="/profile"
            className="group block min-w-0 surface p-3.5 text-left transition duration-200 motion-safe:hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0866F5] sm:p-5"
          >
            <div className="flex flex-col-reverse items-start gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
              <span className="min-w-0 max-w-full break-words text-[11px] font-semibold uppercase tracking-wide text-slate-600 group-hover:text-[#0866F5] sm:text-xs">
                Profile Strength
              </span>
              <span
                aria-hidden="true"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-[#102B55]"
              >
                <UserCheck className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-3 text-2xl font-bold tracking-tight text-[#102B55] tabular-nums sm:text-3xl">
              <CountUp value={profile.completion.percent} />%
            </div>
            <div className="mt-2 space-y-1.5 text-[11px] text-slate-600 sm:mt-3 sm:text-xs">
              <div
                className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100"
                role="progressbar"
                aria-valuenow={profile.completion.percent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`Profile completion ${profile.completion.percent}%`}
              >
                <div
                  className="h-full rounded-full bg-[#12B76A]"
                  style={{ width: `${Math.min(100, profile.completion.percent)}%` }}
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-x-2">
                <span className="font-semibold text-emerald-700">
                  {checklistDone} of {checklist.length} done
                </span>
                <span className="font-semibold text-[#0866F5]">Update</span>
              </div>
            </div>
          </Link>
        </div>
      </section>

      {/* Row 2 & 3: Admin 2-Column Overview Layout */}
      <div className="animate-rise [animation-delay:280ms] grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        {/* Needs attention */}
        <section
          aria-labelledby="needs-attention-heading"
          className="surface overflow-hidden shadow-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
            <div className="flex items-center gap-2">
              <AlertCircle
                className={`h-4 w-4 ${
                  missingSteps.length > 0 || closingSoonJobs.length > 0
                    ? "text-amber-700"
                    : "text-emerald-700"
                }`}
                aria-hidden="true"
              />
              <h2
                id="needs-attention-heading"
                className="text-sm font-bold text-[#102B55]"
              >
                Needs attention
              </h2>
            </div>
            {missingSteps.length > 0 || closingSoonJobs.length > 0 ? (
              <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900">
                Action recommended
              </span>
            ) : (
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                Healthy
              </span>
            )}
          </div>

          {missingSteps.length === 0 && closingSoonJobs.length === 0 ? (
            <div className="flex items-center gap-3 bg-emerald-50/50 px-5 py-5 text-sm text-emerald-900">
              <CheckCircle2
                className="h-5 w-5 shrink-0 text-emerald-700"
                aria-hidden="true"
              />
              <div>
                <span className="font-semibold">All caught up</span>
                <span className="ml-2 text-xs text-slate-600">
                  Your profile is complete and no eligible drives close in the next 14
                  days.
                </span>
              </div>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {missingSteps.length > 0 && (
                <li>
                  <Link
                    href="/profile"
                    className="flex items-center justify-between gap-3 px-5 py-3.5 transition hover:bg-slate-50"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <FileText
                        className="h-4 w-4 shrink-0 text-amber-800"
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold text-[#102B55] sm:text-sm">
                            Complete {stepLabels[missingSteps[0]]}
                          </span>
                          <span className="inline-flex items-center rounded-md border border-amber-300 bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900">
                            Recommended
                          </span>
                        </div>
                        <p className="text-xs text-slate-600">
                          Unlock better matching for Government IT drives
                        </p>
                      </div>
                    </div>
                    <ArrowRight
                      className="h-4 w-4 shrink-0 text-slate-500"
                      aria-hidden="true"
                    />
                  </Link>
                </li>
              )}

              {closingSoonJobs.length > 0 && (
                <li>
                  <a
                    href="#alerts"
                    className="flex items-center justify-between gap-3 px-5 py-3.5 transition hover:bg-slate-50"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Clock
                        className="h-4 w-4 shrink-0 text-amber-800"
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold text-[#102B55] sm:text-sm">
                            Eligible drives closing within 14 days
                          </span>
                          <span className="inline-flex items-center rounded-md border border-amber-300 bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900">
                            Deadline
                          </span>
                        </div>
                        <p className="text-xs text-slate-600">
                          Review official notification links before closing date
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-bold text-[#102B55] tabular-nums">
                        {closingSoonJobs.length}
                      </span>
                      <ArrowRight
                        className="h-4 w-4 text-slate-500"
                        aria-hidden="true"
                      />
                    </div>
                  </a>
                </li>
              )}
            </ul>
          )}
        </section>

        {/* Profile Checklist card */}
        <section
          id="checklist"
          aria-labelledby="checklist-heading"
          className="surface overflow-hidden shadow-xs"
        >
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
            <div className="flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-[#0866F5]" aria-hidden="true" />
              <h2 id="checklist-heading" className="text-sm font-bold text-[#102B55]">
                Profile checklist
              </h2>
            </div>
            <span className="text-xs font-bold text-[#102B55] tabular-nums">
              {checklistDone} / {checklist.length} done
            </span>
          </div>

          <ul className="divide-y divide-slate-100">
            {checklist.map((item) => (
              <li
                key={item.label}
                className="flex items-center justify-between gap-3 px-5 py-3 text-xs hover:bg-slate-50/70"
              >
                <span className="flex min-w-0 items-center gap-2.5 font-medium text-[#102B55]">
                  {item.done ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#12B76A]" />
                  ) : (
                    <Circle className="h-4 w-4 shrink-0 text-slate-300" />
                  )}
                  <span className="truncate">{item.label}</span>
                </span>
                {item.done ? (
                  <span className="shrink-0 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10.5px] font-bold text-emerald-700">
                    Done
                  </span>
                ) : (
                  <Link
                    href={item.href}
                    className="shrink-0 text-xs font-semibold text-[#0866F5] hover:underline"
                  >
                    Add
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </section>

        {/* Left Bottom: Jobs For You feed matching Admin Recent Activity panel */}
        <section
          id="jobs"
          aria-labelledby="jobs-feed-heading"
          className="surface overflow-hidden shadow-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
            <div className="flex items-center gap-2">
              <BriefcaseBusiness
                className="h-4 w-4 text-[#0866F5]"
                aria-hidden="true"
              />
              <h2 id="jobs-feed-heading" className="text-sm font-bold text-[#102B55]">
                Jobs For You
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ["matched", `For You (${matchedJobs.length})`],
                  ["latest", `Latest (${allJobs.length})`],
                  ["saved", `Saved (${savedJobs.length})`],
                ] as [FeedTab, string][]
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFeedTab(key)}
                  className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                    feedTab === key
                      ? "bg-[#102B55] text-white"
                      : "border border-slate-200 bg-white text-[#102B55] hover:bg-[#EFF7FF]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="border-b border-slate-100 px-5 py-2.5">
            <button
              type="button"
              onClick={() => setFiltersOpen((v) => !v)}
              className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-[#102B55] transition hover:bg-slate-50"
              aria-expanded={filtersOpen}
            >
              <span>Filters</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${
                  filtersOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {filtersOpen && (
              <div className="mt-2.5 flex flex-wrap items-center gap-2 rounded-xl bg-slate-50/80 p-2.5">
                <select
                  value={orgTypeFilter}
                  onChange={(e) => setOrgTypeFilter(e.target.value)}
                  className="min-h-[32px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-[#102B55]"
                  aria-label="Filter by organisation type"
                >
                  <option value="all">Org Type: All</option>
                  {orgTypeOptions.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                <select
                  value={closingWithin ?? "any"}
                  onChange={(e) =>
                    setClosingWithin(
                      e.target.value === "any" ? null : Number(e.target.value),
                    )
                  }
                  className="min-h-[32px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-[#102B55]"
                  aria-label="Filter by closing window"
                >
                  <option value="any">Closing: Any time</option>
                  <option value="7">Within 7 days</option>
                  <option value="14">Within 14 days</option>
                  <option value="30">Within 30 days</option>
                </select>
                <select
                  value={sortMode}
                  onChange={(e) =>
                    setSortMode(e.target.value === "vacancies" ? "vacancies" : "closing")
                  }
                  className="min-h-[32px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-[#102B55]"
                  aria-label="Sort jobs"
                >
                  <option value="closing">Sort: Closing Soon</option>
                  <option value="vacancies">Sort: Vacancies</option>
                </select>
                {(orgTypeFilter !== "all" || closingWithin != null) && (
                  <button
                    type="button"
                    onClick={() => {
                      setOrgTypeFilter("all");
                      setClosingWithin(null);
                    }}
                    className="min-h-[32px] px-2 text-xs font-bold text-[#0866F5] hover:underline"
                  >
                    Clear
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="p-5">
            {feedJobs.length > 0 ? (
              <div className="space-y-4">
                {feedJobs.slice(0, 12).map((job) => (
                  <JobCard key={job.id} job={job} />
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 p-7 text-center">
                <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-[#EFF7FF] text-[#0866F5]">
                  <Building2 className="h-6 w-6" />
                </div>
                <h3 className="font-display mt-3 text-base font-extrabold text-[#102B55]">
                  {feedTab === "saved"
                    ? "No Saved Jobs Yet"
                    : feedTab === "matched"
                      ? "No Jobs Matched All Eligibility Filters"
                      : "No Active Notifications"}
                </h3>
                <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-slate-600">
                  {feedTab === "saved"
                    ? "Tap the bookmark icon on any Government IT notification to save it here."
                    : feedTab === "matched"
                      ? "None currently match all of your saved criteria. Browse latest drives or review your profile rules."
                      : "No active recruitment notifications are published yet."}
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2.5">
                  {feedTab !== "latest" && allJobs.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setFeedTab("latest")}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#102B55] px-4 text-xs font-bold text-white transition hover:bg-[#0866F5]"
                    >
                      <span>Show All Active Jobs ({allJobs.length})</span>
                    </button>
                  )}
                  <Link
                    href="/profile"
                    className="inline-flex min-h-[38px] items-center rounded-full border border-slate-200 bg-white px-4 text-xs font-bold text-[#102B55] transition hover:bg-slate-50"
                  >
                    Review Profile Rules
                  </Link>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Right Bottom: Closing Soon Alerts matching Admin Most Saved Jobs card */}
        <section
          id="alerts"
          aria-labelledby="closing-alerts-heading"
          className="surface overflow-hidden shadow-xs"
        >
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-[#FF8A00]" aria-hidden="true" />
              <h2
                id="closing-alerts-heading"
                className="text-sm font-bold text-[#102B55]"
              >
                Closing soon alerts
              </h2>
            </div>
            <button
              type="button"
              onClick={() => jumpToFeed("latest")}
              className="text-xs font-semibold text-[#0866F5] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0866F5]"
            >
              All jobs
            </button>
          </div>

          {closingSoonJobs.length === 0 ? (
            <div className="px-5 py-8 text-center text-xs text-slate-600">
              No eligible drives closing within 14 days right now.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {closingSoonJobs.map((job) => (
                <li key={job.id}>
                  <Link
                    href={job.detailUrl}
                    className="flex items-center justify-between gap-3 px-5 py-3.5 transition hover:bg-slate-50/70"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#EFF7FF] text-[#0866F5]">
                        <CalendarClock className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 space-y-0.5">
                        <div className="truncate text-xs font-semibold text-[#102B55]">
                          {job.title}
                        </div>
                        <div className="truncate text-[11px] text-slate-600">
                          {job.organization}
                        </div>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 tabular-nums">
                      {job.daysLeft === 0 ? "Today" : `${job.daysLeft}d left`}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </CandidatePortalShell>
  );
}
