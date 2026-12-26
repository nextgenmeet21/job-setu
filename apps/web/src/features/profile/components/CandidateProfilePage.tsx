"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Award,
  BriefcaseBusiness,
  FileText,
  GraduationCap,
  Loader2,
  MapPin,
  ShieldCheck,
  User,
} from "lucide-react";
import { AmbientBackground } from "@/components/common/AmbientBackground";
import { SmartBackButton } from "@/components/common/SmartBackButton";
import {
  AuthApiError,
  markCandidatePortalActive,
} from "@/features/auth/services/auth.service";
import { CandidatePortalShell } from "@/features/profile/components/CandidatePortalShell";
import { DeleteAccountSection } from "@/features/profile/components/DeleteAccountSection";
import { DataExportSection } from "@/features/profile/components/DataExportSection";
import { SessionSecuritySection } from "@/features/profile/components/SessionSecuritySection";
import {
  fetchCandidateProfile,
  fetchLookups,
  type HydratedCandidateProfile,
  type MasterLookups,
} from "@/features/profile/services/profile.service";
import {
  BasicStepForm,
  CategoryStepForm,
  EducationStepForm,
  ExperienceStepForm,
  PreferencesStepForm,
  ResumeStepForm,
  SkillsStepForm,
  getErrorMessage,
} from "@/features/profile/components/ProfileStepForms";

type ProfileSectionKey =
  | "basic"
  | "category"
  | "education"
  | "skills"
  | "experience"
  | "preferences"
  | "resume";

const SECTION_TABS: Array<{
  key: ProfileSectionKey;
  label: string;
  icon: typeof User;
}> = [
  { key: "basic", label: "Basic Details", icon: User },
  { key: "category", label: "Category", icon: ShieldCheck },
  { key: "education", label: "Education", icon: GraduationCap },
  { key: "skills", label: "Skills", icon: Award },
  { key: "experience", label: "Experience", icon: BriefcaseBusiness },
  { key: "preferences", label: "Preferences", icon: MapPin },
  { key: "resume", label: "Resume", icon: FileText },
];

export default function CandidateProfilePage() {
  const router = useRouter();
  const [profile, setProfile] = useState<HydratedCandidateProfile | null>(null);
  const [lookups, setLookups] = useState<MasterLookups | null>(null);
  const [activeTab, setActiveTab] = useState<ProfileSectionKey>("basic");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    let mounted = true;

    Promise.all([fetchCandidateProfile(), fetchLookups()])
      .then(([profileData, lookupData]) => {
        if (!mounted) return;
        if (!profileData.user.onboarding_completed) {
          router.replace("/onboarding");
          return;
        }
        markCandidatePortalActive();
        setProfile(profileData);
        setLookups(lookupData);
        setError(null);
        setIsLoading(false);
      })
      .catch((err: unknown) => {
        if (!mounted) return;
        if (err instanceof AuthApiError && err.status === 401) {
          router.replace("/login?next=profile");
          return;
        }
        setError(getErrorMessage(err));
        setIsLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [router, reloadNonce]);

  if (isLoading || error || !profile || !lookups) {
    return (
      <div className="relative flex min-h-dvh items-center justify-center px-4">
        <AmbientBackground />
        {isLoading ? (
          <div className="surface w-full max-w-md p-14 text-center">
            <Loader2 className="mx-auto h-9 w-9 animate-spin text-[#2563EB]" />
            <p className="mt-4 text-sm font-bold text-[#0B192C]">
              Loading your candidate profile...
            </p>
          </div>
        ) : (
          <div className="surface w-full max-w-md p-8 text-center">
            <AlertCircle className="mx-auto h-9 w-9 text-red-500" />
            <h1 className="font-display mt-3 text-xl font-extrabold text-[#0B192C]">
              Unable to Load Profile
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
                className="inline-flex min-h-[44px] items-center rounded-full bg-[#2563EB] px-6 text-sm font-bold text-white transition hover:bg-[#1D4ED8]"
              >
                Retry
              </button>
              <Link
                href="/login?next=profile"
                className="inline-flex min-h-[44px] items-center rounded-full border border-slate-200 bg-white px-5 text-sm font-bold text-[#0B192C] transition hover:bg-slate-50"
              >
                Sign In
              </Link>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <CandidatePortalShell
      activeNav="profile"
      userName={profile.user.name}
      subtitleLabel={profile.user.email}
    >
      <div className="space-y-6">
        {/* Profile Top Header matching Admin sub-page header */}
        <section className="animate-rise surface relative isolate overflow-hidden p-4 sm:p-6">
          <span
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#F97316] via-[#2563EB]/30 to-[#10B981]"
          />
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="mb-1 text-[11px] font-bold uppercase tracking-[0.14em] text-[#2563EB]">
                Job Setu Candidate
              </p>
              <h1 className="text-xl font-extrabold tracking-tight text-[#0B192C] sm:text-[26px]">
                Manage Candidate Profile
              </h1>
              <p className="mt-1.5 text-xs text-slate-600 sm:text-[13px]">
                {profile.user.email} · Profile Completion:{" "}
                <span className="font-bold text-[#2563EB]">
                  {profile.completion.percent}%
                </span>
              </p>
            </div>

            <SmartBackButton
              fallbackHref="/dashboard"
              label="Back"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border-2 border-[#2563EB] bg-white/60 px-4 py-2 text-xs font-bold text-[#2563EB] backdrop-blur transition hover:bg-[#2563EB] hover:text-white"
            />
          </div>
        </section>

        {/* Responsive Tabbed Editor matching Admin sub-tabs & glass surface */}
        <div className="grid gap-5 lg:grid-cols-[240px_1fr]">
          <nav
            aria-label="Profile sections"
            className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0"
          >
            {SECTION_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`inline-flex min-h-[44px] shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-[13.5px] transition-all duration-200 active:scale-[0.98] ${
                    active
                      ? "bg-[#0B192C] font-semibold text-white shadow-[0_8px_18px_-8px_rgba(11,25,44,0.6)]"
                      : "surface-sm font-medium text-slate-600 hover:bg-[#2563EB]/10 hover:text-[#2563EB]"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{tab.label}</span>
                  {active && (
                    <span
                      aria-hidden="true"
                      className="ml-auto hidden h-2 w-2 rounded-full bg-[#56AEF5] lg:block"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          <section className="surface p-5 shadow-xs sm:p-8">
                {activeTab === "basic" && (
                  <BasicStepForm
                    profile={profile}
                    lookups={lookups}
                    onUpdated={setProfile}
                    mode="edit"
                  />
                )}
                {activeTab === "category" && (
                  <CategoryStepForm
                    profile={profile}
                    lookups={lookups}
                    onUpdated={setProfile}
                    mode="edit"
                  />
                )}
                {activeTab === "education" && (
                  <EducationStepForm
                    profile={profile}
                    lookups={lookups}
                    onUpdated={setProfile}
                    mode="edit"
                  />
                )}
                {activeTab === "skills" && (
                  <SkillsStepForm
                    profile={profile}
                    lookups={lookups}
                    onUpdated={setProfile}
                    mode="edit"
                  />
                )}
                {activeTab === "experience" && (
                  <ExperienceStepForm
                    profile={profile}
                    lookups={lookups}
                    onUpdated={setProfile}
                    mode="edit"
                  />
                )}
                {activeTab === "preferences" && (
                  <PreferencesStepForm
                    profile={profile}
                    lookups={lookups}
                    onUpdated={setProfile}
                    mode="edit"
                  />
                )}
                {activeTab === "resume" && (
                  <ResumeStepForm
                    profile={profile}
                    onUpdated={setProfile}
                    mode="edit"
                  />
                )}
              </section>
            </div>
            <SessionSecuritySection />
            <DataExportSection />
            <DeleteAccountSection />
          </div>
    </CandidatePortalShell>
  );
}
