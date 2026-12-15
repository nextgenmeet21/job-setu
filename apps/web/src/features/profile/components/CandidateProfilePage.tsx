"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Award,
  BriefcaseBusiness,
  FileText,
  GraduationCap,
  Loader2,
  LogOut,
  MapPin,
  ShieldCheck,
  User,
} from "lucide-react";
import { Navbar } from "@/components/common/Navbar";
import { Footer } from "@/components/common/Footer";
import { AuthApiError, logoutCandidate } from "@/features/auth/services/auth.service";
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
  const [isSigningOut, setIsSigningOut] = useState(false);

  useEffect(() => {
    let mounted = true;

    Promise.all([fetchCandidateProfile(), fetchLookups()])
      .then(([profileData, lookupData]) => {
        if (!mounted) return;
        if (!profileData.user.onboarding_completed) {
          router.replace("/onboarding");
          return;
        }
        setProfile(profileData);
        setLookups(lookupData);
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

  return (
    <div className="min-h-dvh overflow-x-hidden bg-gradient-to-b from-[#EFF7FF] via-[#F5F7FA] to-white pb-[calc(4.75rem+env(safe-area-inset-bottom))] lg:pb-0">
      <Navbar />

      <main className="mx-auto max-w-[1200px] px-4 py-6 sm:px-8 sm:py-10">
        {isLoading ? (
          <div className="rounded-[26px] border border-slate-200 bg-white p-14 text-center shadow-sm">
            <Loader2 className="mx-auto h-9 w-9 animate-spin text-[#0866F5]" />
            <p className="mt-4 text-sm font-bold text-[#102B55]">
              Loading your candidate profile...
            </p>
          </div>
        ) : error || !profile || !lookups ? (
          <div className="rounded-[26px] border border-red-200 bg-white p-8 text-center shadow-sm">
            <AlertCircle className="mx-auto h-9 w-9 text-red-500" />
            <h1 className="font-display mt-3 text-xl font-extrabold text-[#102B55]">
              Unable to Load Profile
            </h1>
            <p className="mt-2 text-sm text-slate-600">{error}</p>
            <Link
              href="/login?next=profile"
              className="mt-5 inline-flex min-h-[44px] items-center rounded-full bg-[#0866F5] px-6 text-sm font-bold text-white"
            >
              Sign In
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Profile Top Header */}
            <section className="relative overflow-hidden rounded-[26px] border border-[#0866F5]/15 bg-white p-5 shadow-xs sm:p-7">
              <div
                aria-hidden="true"
                className="grid-bg pointer-events-none absolute inset-0"
              />
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <Link
                    href="/dashboard"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0866F5] hover:underline"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Back to Dashboard</span>
                  </Link>
                  <h1 className="font-display mt-2 text-2xl font-extrabold text-[#102B55] sm:text-3xl">
                    Manage Candidate Profile
                  </h1>
                  <p className="mt-1 text-xs font-semibold text-slate-500 sm:text-sm">
                    {profile.user.email} • Profile Completion:{" "}
                    <span className="text-[#0866F5]">{profile.completion.percent}%</span>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  disabled={isSigningOut}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 text-xs font-bold text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            </section>

            {/* Responsive Tabbed Editor */}
            <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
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
                      className={`inline-flex min-h-[46px] shrink-0 items-center gap-2.5 rounded-2xl border px-4 text-left text-xs font-bold transition sm:text-sm ${
                        active
                          ? "border-[#0866F5] bg-[#0866F5] text-white shadow-sm"
                          : "border-slate-200 bg-white text-[#102B55] hover:bg-[#EFF7FF]"
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </nav>

              <section className="rounded-[26px] border border-slate-200/90 bg-white p-5 shadow-xs sm:p-8">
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
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
