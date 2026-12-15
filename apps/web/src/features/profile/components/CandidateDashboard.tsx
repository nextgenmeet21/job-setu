"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowUpRight,
  Award,
  BriefcaseBusiness,
  Building2,
  CheckCircle2,
  Download,
  FileText,
  GraduationCap,
  Loader2,
  LogOut,
  MapPin,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { Navbar } from "@/components/common/Navbar";
import { Footer } from "@/components/common/Footer";
import { JobCard } from "@/components/ui/JobCard";
import type { JobListing } from "@/data/home-data";
import { AuthApiError, logoutCandidate } from "@/features/auth/services/auth.service";
import {
  fetchCandidateProfile,
  fetchLookups,
  getResumeDownloadLink,
  type HydratedCandidateProfile,
  type MasterLookups,
} from "@/features/profile/services/profile.service";
import {
  fetchPublicJobs,
  fetchRecommendedJobs,
} from "@/services/stats.service";
import { getErrorMessage } from "@/features/profile/components/ProfileStepForms";

export default function CandidateDashboard() {
  const router = useRouter();
  const [profile, setProfile] = useState<HydratedCandidateProfile | null>(null);
  const [lookups, setLookups] = useState<MasterLookups | null>(null);
  const [matchedJobs, setMatchedJobs] = useState<JobListing[]>([]);
  const [allJobs, setAllJobs] = useState<JobListing[]>([]);
  const [jobFeedTab, setJobFeedTab] = useState<"matched" | "all">("matched");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [isDownloadingResume, setIsDownloadingResume] = useState(false);

  useEffect(() => {
    let mounted = true;

    Promise.all([
      fetchCandidateProfile(),
      fetchLookups(),
      fetchRecommendedJobs().catch(() => [] as JobListing[]),
      fetchPublicJobs().then((r) => r.jobs).catch(() => [] as JobListing[]),
    ])
      .then(([profileData, lookupData, recommended, publicList]) => {
        if (!mounted) return;
        if (!profileData.user.onboarding_completed) {
          router.replace("/onboarding");
          return;
        }
        setProfile(profileData);
        setLookups(lookupData);
        setMatchedJobs(recommended);
        setAllJobs(publicList);
        if (recommended.length === 0 && publicList.length > 0) {
          setJobFeedTab("all");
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

  const stateMap = new Map(lookups?.states.map((s) => [s.id, s.name]) ?? []);
  const categoryMap = new Map(lookups?.categories.map((c) => [c.id, c.name]) ?? []);
  const degreeMap = new Map(lookups?.degrees.map((d) => [d.id, d.name]) ?? []);
  const roleMap = new Map(lookups?.job_roles.map((r) => [r.id, r.name]) ?? []);
  const orgTypeMap = new Map(
    lookups?.organisation_types.map((o) => [o.id, o.name]) ?? [],
  );
  const skillMap = new Map(lookups?.skills.map((s) => [s.id, s.name]) ?? []);

  return (
    <div className="min-h-dvh overflow-x-hidden bg-gradient-to-b from-[#EFF7FF] via-[#F5F7FA] to-white pb-[calc(4.75rem+env(safe-area-inset-bottom))] lg:pb-0">
      <Navbar />

      <main className="mx-auto max-w-[1380px] px-4 py-6 sm:px-8 sm:py-10">
        {isLoading ? (
          <div className="rounded-[26px] border border-slate-200 bg-white p-14 text-center shadow-sm">
            <Loader2 className="mx-auto h-9 w-9 animate-spin text-[#0866F5]" />
            <p className="mt-4 text-sm font-bold text-[#102B55]">
              Loading your Job Setu dashboard...
            </p>
          </div>
        ) : error || !profile || !lookups ? (
          <div className="rounded-[26px] border border-red-200 bg-white p-8 text-center shadow-sm">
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
        ) : (
          <div className="space-y-6">
            {/* Hero Candidate Banner */}
            <section className="relative overflow-hidden rounded-[28px] border border-[#0866F5]/15 bg-white p-6 shadow-[0_20px_50px_-30px_rgba(16,43,85,0.28)] sm:p-8">
              <div
                aria-hidden="true"
                className="grid-bg pointer-events-none absolute inset-0"
              />
              <div
                aria-hidden="true"
                className="absolute top-0 right-0 left-0 h-[3px] bg-gradient-to-r from-[#FF8A00] via-slate-100 to-[#12B76A]"
              />

              <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                <div className="min-w-0">
                  <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#12B76A]" />
                    <span>Onboarding Complete • Active Candidate</span>
                  </div>

                  <h1 className="font-display mt-3 text-2xl font-extrabold tracking-tight text-[#102B55] sm:text-4xl">
                    Welcome back,{" "}
                    <span className="text-[#0866F5]">
                      {profile.user.name || "Candidate"}
                    </span>
                  </h1>

                  <div className="mt-3 flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-600 sm:text-sm">
                    <span className="rounded-full bg-[#EFF7FF] px-3 py-1 text-[#0866F5]">
                      {profile.user.email}
                    </span>
                    {profile.profile.domicile_state_id && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#F5F7FA] px-3 py-1 text-[#102B55]">
                        <MapPin className="h-3.5 w-3.5 text-[#FF8A00]" />
                        {stateMap.get(profile.profile.domicile_state_id)}
                      </span>
                    )}
                    {profile.profile.category_id && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#F5F7FA] px-3 py-1 text-[#102B55]">
                        <ShieldCheck className="h-3.5 w-3.5 text-[#12B76A]" />
                        {categoryMap.get(profile.profile.category_id)}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <Link
                    href="/profile"
                    className="inline-flex min-h-[46px] items-center justify-center rounded-full border-[1.5px] border-[#0866F5] bg-white px-5 text-sm font-bold text-[#0866F5] transition hover:bg-[#EFF7FF]"
                  >
                    Edit Profile
                  </Link>

                  <Link
                    href="/#latest-jobs"
                    className="group/btn inline-flex min-h-[46px] items-center justify-center gap-2.5 rounded-full bg-[#102B55] pr-1.5 pl-5 text-sm font-bold text-white shadow-sm transition-colors duration-300 hover:bg-[#0866F5]"
                  >
                    <span>Explore Latest Jobs</span>
                    <span
                      aria-hidden="true"
                      className="grid h-7 w-7 place-items-center rounded-full bg-[#0866F5] text-white transition-all duration-500 group-hover/btn:rotate-45 group-hover/btn:bg-white group-hover/btn:text-[#0866F5]"
                    >
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </span>
                  </Link>

                  <button
                    type="button"
                    onClick={() => void handleSignOut()}
                    disabled={isSigningOut}
                    className="inline-flex min-h-[46px] items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 text-xs font-bold text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>
            </section>

            {/* Real Candidate KPI Cards */}
            <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    Profile Completion
                  </span>
                  <UserCheck className="h-5 w-5 text-[#0866F5]" />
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
              </div>

              <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    Qualifications
                  </span>
                  <GraduationCap className="h-5 w-5 text-[#FF8A00]" />
                </div>
                <p className="font-display mt-3 text-3xl font-extrabold text-[#102B55]">
                  {profile.educations.length}
                </p>
                <p className="mt-1 text-xs font-semibold text-slate-500">
                  {profile.educations[0]
                    ? `${profile.educations[0].level}${
                        profile.educations[0].degree_id
                          ? ` • ${degreeMap.get(profile.educations[0].degree_id)}`
                          : ""
                      }`
                    : "Added to eligibility engine"}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    Target IT Roles
                  </span>
                  <BriefcaseBusiness className="h-5 w-5 text-[#12B76A]" />
                </div>
                <p className="font-display mt-3 text-3xl font-extrabold text-[#102B55]">
                  {profile.preferences.job_role_ids.length}
                </p>
                <p className="mt-1 truncate text-xs font-semibold text-slate-500">
                  {profile.preferences.open_to_all_india
                    ? "Open to All-India postings"
                    : `${profile.preferences.state_ids.length} preferred states`}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    Resume on File
                  </span>
                  <FileText className="h-5 w-5 text-[#0866F5]" />
                </div>
                <p className="font-display mt-3 truncate text-lg font-extrabold text-[#102B55]">
                  {profile.resume ? profile.resume.original_name : "Pending"}
                </p>
                {profile.resume && (
                  <button
                    type="button"
                    onClick={() => void handleDownloadResume()}
                    disabled={isDownloadingResume}
                    className="mt-2 inline-flex items-center gap-1.5 text-xs font-bold text-[#0866F5] hover:underline"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>
                      {isDownloadingResume ? "Preparing link..." : "Download PDF / Doc"}
                    </span>
                  </button>
                )}
              </div>
            </section>

            {/* Main Grid: Eligibility Matches + Profile Snapshot */}
            <div className="grid gap-6 lg:grid-cols-3">
              {/* Left 2 Columns: Matched Government IT Jobs */}
              <section className="rounded-[26px] border border-slate-200/90 bg-white p-6 shadow-xs lg:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-[#EFF7FF] px-3 py-1 text-xs font-bold text-[#0866F5]">
                      <Sparkles className="h-3.5 w-3.5 text-[#FF8A00]" />
                      <span>Eligibility Matched Feed</span>
                    </div>
                    <h2 className="font-display mt-2 text-xl font-extrabold text-[#102B55]">
                      Government IT Jobs Matched to You
                    </h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setJobFeedTab("matched")}
                      className={`min-h-[36px] rounded-full px-3.5 text-xs font-bold transition ${
                        jobFeedTab === "matched"
                          ? "bg-[#0866F5] text-white"
                          : "bg-[#F5F7FA] text-[#102B55] hover:bg-[#EFF7FF]"
                      }`}
                    >
                      Eligible ({matchedJobs.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setJobFeedTab("all")}
                      className={`min-h-[36px] rounded-full px-3.5 text-xs font-bold transition ${
                        jobFeedTab === "all"
                          ? "bg-[#102B55] text-white"
                          : "bg-[#F5F7FA] text-[#102B55] hover:bg-[#EFF7FF]"
                      }`}
                    >
                      All Active ({allJobs.length})
                    </button>
                  </div>
                </div>

                {(jobFeedTab === "matched" ? matchedJobs : allJobs).length > 0 ? (
                  <div className="mt-5 grid gap-4 md:grid-cols-2">
                    {(jobFeedTab === "matched" ? matchedJobs : allJobs).map((job) => (
                      <JobCard key={job.id} job={job} />
                    ))}
                  </div>
                ) : (
                  <div className="mt-6 rounded-2xl border border-dashed border-slate-200 bg-[#F5F7FA]/80 p-7 text-center">
                    <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#EFF7FF] text-[#0866F5]">
                      <Building2 className="h-7 w-7" />
                    </div>
                    <h3 className="font-display mt-4 text-lg font-extrabold text-[#102B55]">
                      {allJobs.length > 0
                        ? "No Jobs Matched All Eligibility Filters"
                        : "Your Eligibility Profile Is Ready"}
                    </h3>
                    <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-slate-600">
                      {allJobs.length > 0
                        ? `There are ${allJobs.length} published job(s), though none currently match all of your saved age/degree/domicile criteria. View all active notifications to inspect specific requirements.`
                        : "No active recruitment notifications are published yet. As soon as verified Central Govt, State, PSU, or Bank IT jobs are added, Job Setu automatically checks your eligibility and lists openings here."}
                    </p>
                    <div className="mt-5 flex flex-wrap justify-center gap-3">
                      {allJobs.length > 0 ? (
                        <button
                          type="button"
                          onClick={() => setJobFeedTab("all")}
                          className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#0866F5] px-5 text-sm font-bold text-white transition hover:bg-[#0654cc]"
                        >
                          <span>Show All Active Jobs ({allJobs.length})</span>
                          <ArrowUpRight className="h-4 w-4" />
                        </button>
                      ) : (
                        <Link
                          href="/#latest-jobs"
                          className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#0866F5] px-5 text-sm font-bold text-white transition hover:bg-[#0654cc]"
                        >
                          <span>Check Latest Updates</span>
                          <ArrowUpRight className="h-4 w-4" />
                        </Link>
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

              {/* Right Column: Candidate Profile Snapshot */}
              <aside className="space-y-5 rounded-[26px] border border-slate-200/90 bg-white p-6 shadow-xs">
                <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                  <h2 className="font-display text-lg font-extrabold text-[#102B55]">
                    Eligibility Snapshot
                  </h2>
                  <Link
                    href="/profile"
                    className="text-xs font-bold text-[#0866F5] hover:underline"
                  >
                    Update
                  </Link>
                </div>

                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                    Preferred Sectors
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {profile.preferences.org_type_ids.map((id) => (
                      <span
                        key={id}
                        className="rounded-full bg-[#EFF7FF] px-3 py-1 text-xs font-bold text-[#0866F5]"
                      >
                        {orgTypeMap.get(id) ?? "Sector"}
                      </span>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                    Target IT Roles
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {profile.preferences.job_role_ids.map((id) => (
                      <span
                        key={id}
                        className="rounded-full bg-[#F5F7FA] px-3 py-1 text-xs font-bold text-[#102B55]"
                      >
                        {roleMap.get(id) ?? "IT Role"}
                      </span>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                    <Award className="h-3.5 w-3.5 text-[#FF8A00]" />
                    <span>Skills & Certifications</span>
                  </p>
                  {profile.skills.skill_ids.length === 0 &&
                  profile.skills.custom_skills.length === 0 ? (
                    <p className="mt-1.5 text-xs font-medium text-slate-500">
                      No IT skills added yet.{" "}
                      <Link href="/profile" className="font-bold text-[#0866F5]">
                        Add skills (+10% completion)
                      </Link>
                    </p>
                  ) : (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {profile.skills.skill_ids.map((id) => (
                        <span
                          key={id}
                          className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-xs font-semibold text-[#102B55]"
                        >
                          {skillMap.get(id) ?? "Skill"}
                        </span>
                      ))}
                      {profile.skills.custom_skills.map((cs) => (
                        <span
                          key={cs}
                          className="rounded-full border border-orange-200 bg-orange-50 px-2.5 py-0.5 text-xs font-semibold text-[#102B55]"
                        >
                          {cs}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-2xl border border-slate-100 bg-[#F5F7FA] p-4 text-xs text-slate-600">
                  <p className="font-bold text-[#102B55]">Work Experience</p>
                  <p className="mt-1">
                    {profile.experiences.length > 0
                      ? `${profile.experiences.length} role(s) • ${profile.profile.total_experience_months} total months`
                      : "Fresher (0 months recorded)"}
                  </p>
                </div>
              </aside>
            </div>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
