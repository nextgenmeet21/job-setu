"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowUpRight,
  Bell,
  Bookmark,
  BriefcaseBusiness,
  Building2,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  Circle,
  Clock,
  Download,
  FileText,
  LayoutDashboard,
  LifeBuoy,
  Loader2,
  LogOut,
  Menu,
  Pencil,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  UserCheck,
  X,
} from "lucide-react";
import { AmbientBackground } from "@/components/common/AmbientBackground";
import { JobCard } from "@/components/ui/JobCard";
import type { JobListing } from "@/data/home-data";
import { AuthApiError, logoutCandidate } from "@/features/auth/services/auth.service";
import {
  fetchCandidateProfile,
  fetchLookups,
  getResumeDownloadLink,
  type HydratedCandidateProfile,
  type MasterLookups,
  type RequiredOnboardingStepKey,
} from "@/features/profile/services/profile.service";
import {
  fetchPublicJobs,
  fetchRecommendedJobs,
  fetchSavedJobs,
} from "@/services/stats.service";
import { getErrorMessage } from "@/features/profile/components/ProfileStepForms";

type FeedTab = "matched" | "latest" | "saved";

type NavKey = "dashboard" | "jobs" | "saved" | "alerts" | "profile" | "checklist" | "resources" | "support";

const NAV_ITEMS: Array<{
  key: NavKey;
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  badgeKey?: "matched" | "saved" | "closing";
}> = [
  { key: "dashboard", href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { key: "jobs", href: "/dashboard#jobs", label: "Eligible Jobs", icon: BriefcaseBusiness, badgeKey: "matched" },
  { key: "saved", href: "/saved", label: "Saved Jobs", icon: Bookmark, badgeKey: "saved" },
  { key: "alerts", href: "/dashboard#alerts", label: "Closing Soon Alerts", icon: Bell, badgeKey: "closing" },
  { key: "profile", href: "/profile", label: "Profile & Resume", icon: UserCheck },
  { key: "checklist", href: "/dashboard#checklist", label: "Profile Checklist", icon: FileText },
  { key: "resources", href: "/#latest-jobs", label: "Resources & Lookups", icon: Building2 },
  { key: "support", href: "/#faq", label: "Help & Support", icon: LifeBuoy },
];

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
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [isDownloadingResume, setIsDownloadingResume] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    let mounted = true;

    Promise.all([
      fetchCandidateProfile(),
      fetchLookups(),
      fetchRecommendedJobs().catch(() => [] as JobListing[]),
      fetchPublicJobs().then((r) => r.jobs).catch(() => [] as JobListing[]),
      fetchSavedJobs().catch(() => [] as JobListing[]),
    ])
      .then(([profileData, lookupData, recommended, publicList, saved]) => {
        if (!mounted) return;
        if (!profileData.user.onboarding_completed) {
          router.replace("/onboarding");
          return;
        }
        setProfile(profileData);
        setLookups(lookupData);
        setMatchedJobs(recommended);
        setAllJobs(publicList);
        setSavedJobs(saved);
        if (recommended.length === 0 && publicList.length > 0) {
          setFeedTab("latest");
        }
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
  }, [router]);

  const handleSignOut = async () => {
    setIsSigningOut(true);
    try {
      await logoutCandidate();
      router.replace("/login");
    } catch {
      setIsSigningOut(false);
    }
  };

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
  const orgTypeMap = useMemo(
    () => new Map(lookups?.organisation_types.map((o) => [o.id, o.name]) ?? []),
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
        done: profile.skills.skill_ids.length > 0 || profile.skills.custom_skills.length > 0,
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

  const badgeFor = (badgeKey?: "matched" | "saved" | "closing") => {
    if (badgeKey === "matched") return matchedJobs.length;
    if (badgeKey === "saved") return savedJobs.length;
    if (badgeKey === "closing") return closingSoonJobs.length;
    return null;
  };

  const firstName = profile?.user.name?.trim() || "Candidate";

  if (isLoading || error || !profile || !lookups) {
    return (
      <div className="relative flex min-h-dvh items-center justify-center px-4">
        <AmbientBackground />
        {isLoading ? (
          <div className="surface w-full max-w-md p-14 text-center">
            <Loader2 className="mx-auto h-9 w-9 animate-spin text-[#0866F5]" />
            <p className="mt-4 text-sm font-bold text-[#102B55]">
              Loading your Job Setu dashboard...
            </p>
          </div>
        ) : (
          <div className="surface w-full max-w-md p-8 text-center">
            <AlertCircle className="mx-auto h-9 w-9 text-red-500" />
            <h1 className="font-display mt-3 text-xl font-extrabold text-[#102B55]">
              Unable to Load Dashboard
            </h1>
            <p className="mt-2 text-sm text-slate-600">{error}</p>
            <div className="mt-5 flex justify-center">
              <Link
                href="/login?next=dashboard"
                className="inline-flex min-h-[44px] items-center rounded-full bg-[#0866F5] px-6 text-sm font-bold text-white"
              >
                Sign In Again
              </Link>
            </div>
          </div>
        )}
      </div>
    );
  }

  const sidebarBody = (collapsed: boolean) => (
    <div className="flex h-full flex-col overflow-hidden rounded-[22px] border border-white/80 bg-gradient-to-b from-[#0D1F3F] to-[#0A1833] text-white shadow-[0_20px_50px_-30px_rgba(13,31,63,0.8)]">
      <div className="flex items-center justify-between gap-2 px-4 pt-5 pb-5">
        <Link
          href="/dashboard"
          className="flex flex-1 items-center justify-center rounded-xl bg-white px-3 py-2 shadow-xs transition hover:opacity-95"
        >
          <Image
            src="/job-setu-logo.png"
            alt="Job Setu"
            width={180}
            height={48}
            priority
            className="h-8 w-auto object-contain"
          />
        </Link>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          aria-label="Close navigation menu"
          className="rounded-lg p-1.5 text-slate-200 hover:bg-white/10 hover:text-white lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav
        aria-label="Candidate portal navigation"
        className="no-scrollbar flex-1 space-y-1 overflow-y-auto px-3 pb-4"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const badge = badgeFor(item.badgeKey);

          if (collapsed) {
            return (
              <Link
                key={item.key}
                href={item.href}
                title={item.label}
                aria-label={item.label}
                onClick={() => setMobileNavOpen(false)}
                className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-300 transition hover:bg-white/10 hover:text-white"
              >
                <Icon className="h-[18px] w-[18px]" />
              </Link>
            );
          }

          return (
            <Link
              key={item.key}
              href={item.href}
              onClick={() => setMobileNavOpen(false)}
              className={`flex min-h-[42px] items-center gap-3 rounded-xl px-3.5 py-2.5 text-[13.5px] transition-all duration-200 ease-out active:scale-[0.98] ${
                item.key === "dashboard"
                  ? "bg-white/15 font-semibold text-white shadow-[0_8px_18px_-8px_rgba(0,0,0,0.5)]"
                  : "font-medium text-slate-300 hover:bg-white/10 hover:text-white"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
              {badge != null && badge > 0 && (
                <span className="ml-auto grid h-5 min-w-5 place-items-center rounded-full bg-[#56AEF5]/25 px-1 text-[11px] font-bold text-[#9CCBFA]">
                  {badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-white/10 p-4">
        <div className="flex items-center gap-3 px-1">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#0866F5] to-[#56AEF5] text-sm font-bold text-white">
            {firstName.charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold">{firstName}</p>
            <p className="truncate text-[11.5px] text-slate-400">
              {stateMap.get(profile.profile.domicile_state_id ?? "") ?? "India"}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void handleSignOut()}
          disabled={isSigningOut}
          className="mt-3.5 flex w-full items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs font-medium text-white transition hover:bg-white/20 disabled:opacity-60"
        >
          <LogOut className="h-3.5 w-3.5" />
          {isSigningOut ? "Signing out..." : "Sign Out"}
        </button>
      </div>
    </div>
  );

  return (
    <div className="relative flex min-h-dvh flex-col lg:h-screen lg:overflow-hidden">
      <AmbientBackground />

      {/* Dark top strip (desktop) */}
      <div className="relative z-30 mx-5 mt-4 hidden h-11 items-center justify-between rounded-2xl bg-[#0D1F3F] px-6 text-xs text-slate-200 shadow-[0_14px_30px_-16px_rgba(13,31,63,0.75)] lg:flex">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-[#12B76A] shadow-[0_0_0_3px_rgba(18,183,106,0.25)]" />
          <span>Candidate Portal · Secure session</span>
        </div>
        <span className="absolute left-1/2 -translate-x-1/2 text-[13px] font-bold tracking-wide text-white">
          Job Setu Candidate Dashboard
        </span>
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-3.5 w-3.5 text-[#56AEF5]" />
          <span>{firstName}</span>
        </div>
      </div>

      {/* Mobile header */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-white/60 bg-white/70 px-4 py-2.5 backdrop-blur-xl lg:hidden">
        <Link href="/dashboard" className="flex items-center">
          <Image
            src="/job-setu-logo.png"
            alt="Job Setu"
            width={136}
            height={36}
            priority
            className="h-9 w-auto object-contain"
          />
        </Link>
        <button
          type="button"
          onClick={() => setMobileNavOpen(true)}
          aria-label="Open navigation menu"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-[#0D1F3F] text-white transition active:scale-95"
        >
          <Menu className="h-5 w-5" />
        </button>
      </header>

      {/* Mobile slide-over drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setMobileNavOpen(false)}
            className="absolute inset-0 bg-[#0D1F3F]/50 backdrop-blur-sm"
          />
          <div className="absolute inset-y-0 left-0 w-[280px] max-w-[85vw] p-3">
            {sidebarBody(false)}
          </div>
        </div>
      )}

      <div className="flex flex-1 flex-col lg:min-h-0 lg:flex-row">
        {/* Desktop sidebar */}
        <aside
          className={`hidden lg:block lg:shrink-0 lg:py-4 transition-[width] duration-300 ease-out ${
            sidebarCollapsed ? "lg:w-[96px]" : "lg:w-[284px] lg:pl-5"
          }`}
        >
          <div className="relative h-full">
            {sidebarCollapsed ? (
              <div className="flex h-full flex-col items-center gap-1.5 overflow-y-auto rounded-[22px] border border-white/80 bg-gradient-to-b from-[#0D1F3F] to-[#0A1833] py-5 shadow-[0_20px_50px_-30px_rgba(13,31,63,0.8)]">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.key}
                      href={item.href}
                      title={item.label}
                      aria-label={item.label}
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition ${
                        item.key === "dashboard"
                          ? "bg-white/15 text-white"
                          : "text-slate-300 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      <Icon className="h-[18px] w-[18px]" />
                    </Link>
                  );
                })}
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  title="Sign Out"
                  aria-label="Sign Out"
                  disabled={isSigningOut}
                  className="mt-auto flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/20 text-slate-300 transition hover:bg-white/10 hover:text-white"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            ) : (
              sidebarBody(false)
            )}
            <button
              type="button"
              onClick={() => setSidebarCollapsed((prev) => !prev)}
              aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-expanded={!sidebarCollapsed}
              className="absolute -right-3.5 top-20 z-20 flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white text-[#102B55] shadow-md transition hover:bg-[#0866F5] hover:text-white"
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
          </div>
        </aside>

        {/* Scrollable content */}
        <main className="min-w-0 flex-1 space-y-5 overflow-y-auto px-4 py-4 sm:px-6 lg:min-h-0 lg:pr-6">
          {/* Hero greeting */}
          <section className="surface animate-panel-enter relative overflow-hidden p-6 sm:p-8">
            <div
              aria-hidden="true"
              className="absolute top-0 right-0 left-0 h-[3px] bg-gradient-to-r from-[#FF8A00] via-[#0866F5] to-[#12B76A]"
            />
            <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
              <div className="min-w-0">
                <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#102B55] sm:text-4xl">
                  {greeting()},{" "}
                  <span className="text-[#0866F5]">{firstName}</span>
                </h1>
                <p className="font-display mt-1.5 text-sm font-bold text-[#102B55] sm:text-lg">
                  Managing{" "}
                  <span className="text-[#0866F5]">Your Government IT Job Matches</span>{" "}
                  That Help India Hire
                </p>
                <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-slate-500 sm:text-sm">
                  <span>{todayLine()}</span>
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
                      <span>
                        Category: {categoryMap.get(profile.profile.category_id)}
                      </span>
                    </>
                  )}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href="/profile"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border-[1.5px] border-[#0866F5] bg-white px-5 text-sm font-bold text-[#0866F5] transition hover:bg-[#EFF7FF]"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>Edit Profile</span>
                </Link>
                {profile.resume && (
                  <button
                    type="button"
                    onClick={() => void handleDownloadResume()}
                    disabled={isDownloadingResume}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#0866F5] px-5 text-sm font-bold text-white transition hover:bg-[#0654cc] disabled:opacity-70"
                  >
                    <Download className="h-4 w-4" />
                    <span>
                      {isDownloadingResume ? "Preparing link..." : "Download Resume"}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </section>

          {/* KPI cards */}
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="surface-sm p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Eligible Jobs
                </span>
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-emerald-50 text-[#12B76A]">
                  <BriefcaseBusiness className="h-4 w-4" />
                </span>
              </div>
              <p className="font-display mt-3 text-3xl font-extrabold text-[#102B55]">
                {matchedJobs.length}
              </p>
              <p className="mt-1 text-xs font-semibold text-slate-500">
                Matches based on your profile
              </p>
            </div>

            <div className="surface-sm p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Closing Soon
                </span>
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-amber-50 text-[#FF8A00]">
                  <Clock className="h-4 w-4" />
                </span>
              </div>
              <p className="font-display mt-3 text-3xl font-extrabold text-[#102B55]">
                {closingSoonJobs.length}
              </p>
              <p className="mt-1 text-xs font-semibold text-[#FF8A00]">
                Ending within 14 days — act now
              </p>
            </div>

            <div className="surface-sm p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Saved Jobs
                </span>
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-[#EFF7FF] text-[#0866F5]">
                  <Bookmark className="h-4 w-4" />
                </span>
              </div>
              <p className="font-display mt-3 text-3xl font-extrabold text-[#102B55]">
                {savedJobs.length}
              </p>
              <p className="mt-1 text-xs font-semibold text-slate-500">
                Bookmarked for later
              </p>
            </div>

            <div className="surface-sm p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Profile Completion
                </span>
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-[#EFF7FF] text-[#0866F5]">
                  <UserCheck className="h-4 w-4" />
                </span>
              </div>
              <p className="font-display mt-3 text-3xl font-extrabold text-[#102B55]">
                {profile.completion.percent}%
              </p>
              <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-[#12B76A]"
                  style={{ width: `${profile.completion.percent}%` }}
                />
              </div>
              <p className="mt-1.5 text-xs font-semibold text-slate-500">
                {missingSteps.length > 0
                  ? `${missingSteps.length} required step${missingSteps.length > 1 ? "s" : ""} left`
                  : "All required steps done"}
              </p>
            </div>
          </section>

          {/* Needs attention */}
          <section className="surface-sm p-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <p className="flex items-center gap-2 text-sm font-extrabold text-[#102B55]">
                <AlertCircle className="h-4 w-4 text-[#FF8A00]" />
                <span>Needs attention</span>
              </p>
              <span
                className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                  missingSteps.length === 0
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-amber-50 text-amber-700"
                }`}
              >
                {missingSteps.length === 0 ? "Healthy" : "Action recommended"}
              </span>
            </div>
            <div className="flex flex-col gap-3 pt-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="flex items-start gap-2.5 text-sm text-slate-600">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#12B76A]" />
                <span>
                  {missingSteps.length > 0 ? (
                    <>
                      <span className="font-bold text-[#102B55]">
                        Profile nearly complete!
                      </span>{" "}
                      Add your {stepLabels[missingSteps[0]]} to unlock more matched
                      Government IT jobs.
                    </>
                  ) : (
                    <>
                      <span className="font-bold text-[#102B55]">
                        Your profile is complete.
                      </span>{" "}
                      New notifications are checked against your eligibility
                      automatically.
                    </>
                  )}
                </span>
              </p>
              {missingSteps.length > 0 ? (
                <Link
                  href="/profile"
                  className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 self-start rounded-full border border-slate-200 bg-white px-4 text-xs font-bold text-[#102B55] transition hover:border-[#0866F5] hover:text-[#0866F5] sm:self-auto"
                >
                  <span>Complete Step</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              ) : (
                <Link
                  href="/#latest-jobs"
                  className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 self-start rounded-full border border-slate-200 bg-white px-4 text-xs font-bold text-[#102B55] transition hover:border-[#0866F5] hover:text-[#0866F5] sm:self-auto"
                >
                  <span>Browse All Jobs</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              )}
            </div>
          </section>

          {/* Jobs + right rail */}
          <div id="jobs" className="grid gap-5 xl:grid-cols-3">
            <section className="surface animate-panel-enter p-6 xl:col-span-2">
              <h2 className="font-display text-xl font-extrabold text-[#102B55]">
                Jobs For You
              </h2>

              <div className="mt-4 flex gap-2 border-b border-slate-100 pb-3">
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
                    className={`min-h-[36px] rounded-full px-3.5 text-xs font-bold transition ${
                      feedTab === key
                        ? "bg-[#0866F5] text-white"
                        : "bg-white/80 text-[#102B55] hover:bg-[#EFF7FF]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="mt-3">
                <button
                  type="button"
                  onClick={() => setFiltersOpen((v) => !v)}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-bold text-[#102B55] transition hover:bg-[#F5F7FA]"
                  aria-expanded={filtersOpen}
                >
                  <span>Filters</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform ${filtersOpen ? "rotate-180" : ""}`}
                  />
                </button>

                {filtersOpen && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-white/80 p-3">
                    <select
                      value={orgTypeFilter}
                      onChange={(e) => setOrgTypeFilter(e.target.value)}
                      className="min-h-[34px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-[#102B55]"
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
                      className="min-h-[34px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-[#102B55]"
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
                      className="min-h-[34px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-[#102B55]"
                      aria-label="Sort jobs"
                    >
                      <option value="closing">Sort by: Closing Soon</option>
                      <option value="vacancies">Sort by: Vacancies</option>
                    </select>
                    {(orgTypeFilter !== "all" || closingWithin != null) && (
                      <button
                        type="button"
                        onClick={() => {
                          setOrgTypeFilter("all");
                          setClosingWithin(null);
                        }}
                        className="min-h-[34px] rounded-lg px-2.5 text-xs font-bold text-[#0866F5] hover:underline"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                )}
              </div>

              {feedJobs.length > 0 ? (
                <div className="mt-5 space-y-4">
                  {feedJobs.slice(0, 12).map((job) => (
                    <JobCard key={job.id} job={job} />
                  ))}
                </div>
              ) : (
                <div className="mt-6 rounded-2xl border border-dashed border-slate-200 bg-white/70 p-7 text-center">
                  <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#EFF7FF] text-[#0866F5]">
                    <Building2 className="h-7 w-7" />
                  </div>
                  <h3 className="font-display mt-4 text-lg font-extrabold text-[#102B55]">
                    {feedTab === "saved"
                      ? "No Saved Jobs Yet"
                      : feedTab === "matched"
                        ? "No Jobs Matched All Eligibility Filters"
                        : "No Active Notifications"}
                  </h3>
                  <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-slate-600">
                    {feedTab === "saved"
                      ? "Tap the bookmark icon on any Government IT notification to save it here."
                      : feedTab === "matched"
                        ? "None currently match all of your saved age/degree/domicile criteria. Browse latest notifications or review your profile rules."
                        : "No active recruitment notifications are published yet. Check back soon."}
                  </p>
                  <div className="mt-5 flex flex-wrap justify-center gap-3">
                    {feedTab !== "latest" && allJobs.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setFeedTab("latest")}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#0866F5] px-5 text-sm font-bold text-white transition hover:bg-[#0654cc]"
                      >
                        <span>Show All Active Jobs ({allJobs.length})</span>
                        <ArrowUpRight className="h-4 w-4" />
                      </button>
                    )}
                    <Link
                      href="/profile"
                      className="inline-flex min-h-[44px] items-center rounded-full border border-slate-200 bg-white px-5 text-sm font-bold text-[#102B55] transition hover:bg-slate-50"
                    >
                      Review Profile Rules
                    </Link>
                  </div>
                </div>
              )}
            </section>

            <div className="space-y-5">
              {/* Closing soon alerts */}
              <section
                id="alerts"
                className="surface-sm p-6"
              >
                <h2 className="font-display flex items-center gap-2 text-base font-extrabold text-[#102B55]">
                  <Bell className="h-4 w-4 text-[#FF8A00]" />
                  <span>Closing Soon Alerts</span>
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Email &amp; push reminders before deadlines.
                </p>

                {closingSoonJobs.length > 0 ? (
                  <ul className="mt-4 space-y-3">
                    {closingSoonJobs.map((job) => (
                      <li key={job.id}>
                        <Link
                          href={job.detailUrl}
                          className="flex items-center gap-3 rounded-xl border border-slate-100 bg-white/80 p-3 transition hover:border-[#0866F5]/40 hover:bg-[#EFF7FF]/60"
                        >
                          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#EFF7FF] text-[#0866F5]">
                            <CalendarClock className="h-4 w-4" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-xs font-bold text-[#102B55]">
                              {job.title}
                            </span>
                            <span className="block truncate text-[11px] text-slate-500">
                              {job.organization}
                            </span>
                          </span>
                          <span className="shrink-0 text-[11px] font-bold text-[#FF8A00]">
                            {job.daysLeft === 0 ? "Today" : `${job.daysLeft}d left`}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-4 rounded-xl bg-white/80 p-4 text-xs text-slate-500">
                    Nothing closing within 14 days right now.
                  </p>
                )}
              </section>

              {/* Profile checklist */}
              <section
                id="checklist"
                className="surface-sm p-6"
              >
                <h2 className="font-display text-base font-extrabold text-[#102B55]">
                  Profile Checklist
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  {checklistDone} of {checklist.length} steps done
                </p>

                <ul className="mt-4 space-y-2.5">
                  {checklist.map((item) => (
                    <li key={item.label} className="flex items-center justify-between gap-2">
                      <span className="flex min-w-0 items-center gap-2 text-xs font-semibold text-[#102B55]">
                        {item.done ? (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#12B76A]" />
                        ) : (
                          <Circle className="h-3.5 w-3.5 shrink-0 text-slate-300" />
                        )}
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.done ? (
                        <span className="shrink-0 text-[11px] font-bold text-[#12B76A]">
                          Done
                        </span>
                      ) : (
                        <Link
                          href={item.href}
                          className="shrink-0 text-[11px] font-bold text-[#0866F5] hover:underline"
                        >
                          Add
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
