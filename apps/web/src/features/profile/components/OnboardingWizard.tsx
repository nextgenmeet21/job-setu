"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BrandLogo } from "@/features/content/components/SiteConfigContext";
import { Breadcrumbs } from "@/components/common/Breadcrumbs";
import {
  AlertCircle,
  Check,
  Loader2,
  LogOut,
  ShieldCheck,
} from "lucide-react";
import {
  AuthApiError,
  logoutCandidate,
  markCandidatePortalActive,
} from "@/features/auth/services/auth.service";
import {
  completeCandidateOnboarding,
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

const ONBOARDING_STEPS = [
  { num: 1, label: "Basic Info", required: true },
  { num: 2, label: "Category", required: true },
  { num: 3, label: "Education", required: true },
  { num: 4, label: "Skills", required: false },
  { num: 5, label: "Experience", required: false },
  { num: 6, label: "Preferences", required: true },
  { num: 7, label: "Resume", required: true },
] as const;

export default function OnboardingWizard({
  onCompleted,
}: { onCompleted?: () => void } = {}) {
  const embedded = Boolean(onCompleted);
  const Body = embedded ? "div" : "main";
  const router = useRouter();
  const [profile, setProfile] = useState<HydratedCandidateProfile | null>(null);
  const [lookups, setLookups] = useState<MasterLookups | null>(null);
  const [activeStep, setActiveStep] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [finishError, setFinishError] = useState<string | null>(null);
  const [isFinishing, setIsFinishing] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);

  useEffect(() => {
    let mounted = true;

    Promise.all([fetchCandidateProfile(), fetchLookups()])
      .then(([profileData, lookupData]) => {
        if (!mounted) return;
        if (profileData.user.onboarding_completed) {
          if (onCompleted) onCompleted();
          else router.replace("/dashboard");
          return;
        }
        setProfile(profileData);
        setLookups(lookupData);

        const resumedStep = Math.min(
          7,
          Math.max(1, (profileData.user.onboarding_step || 0) + 1),
        );
        setActiveStep(resumedStep);
        setIsLoading(false);
      })
      .catch((error: unknown) => {
        if (!mounted) return;
        if (error instanceof AuthApiError && error.status === 401) {
          router.replace("/login?next=onboarding");
          return;
        }
        if (
          error instanceof AuthApiError &&
          error.status === 403 &&
          (error.code === "TERMS_CONSENT_REQUIRED" ||
            error.fieldErrors?.some((e) => e.code === "TERMS_CONSENT_REQUIRED"))
        ) {
          router.replace("/consent?next=onboarding");
          return;
        }
        setLoadError(getErrorMessage(error));
        setIsLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [router, onCompleted]);

  const handleFinish = async () => {
    setFinishError(null);
    setIsFinishing(true);
    try {
      await completeCandidateOnboarding();
      markCandidatePortalActive();
      if (onCompleted) onCompleted();
      else router.replace("/dashboard");
    } catch (error) {
      setFinishError(getErrorMessage(error));
      setIsFinishing(false);
    }
  };

  const handleSignOut = async () => {
    setIsSigningOut(true);
    try {
      await logoutCandidate();
      router.replace("/");
    } catch {
      setIsSigningOut(false);
    }
  };

  const isStepDone = (stepNum: number): boolean => {
    if (!profile) return false;
    if (stepNum === 1) return profile.completion.required_steps_done.basic;
    if (stepNum === 2) return profile.completion.required_steps_done.category;
    if (stepNum === 3) return profile.completion.required_steps_done.education;
    if (stepNum === 4) return profile.user.onboarding_step >= 4;
    if (stepNum === 5) return profile.user.onboarding_step >= 5;
    if (stepNum === 6) return profile.completion.required_steps_done.preferences;
    if (stepNum === 7) return profile.completion.required_steps_done.resume;
    return false;
  };

  return (
    <div
      className={
        embedded
          ? undefined
          : "min-h-dvh overflow-x-hidden bg-gradient-to-b from-[#EFF6FF] via-[#F8FAFC] to-white pb-10"
      }
    >
      {/* Top Bar */}
      {!embedded && (
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div
          aria-hidden="true"
          className="h-[3px] w-full bg-gradient-to-r from-[#F97316] via-slate-100 to-[#10B981]"
        />
        <div className="mx-auto flex h-[74px] max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/" className="flex shrink-0 items-center" aria-label="Home">
            <BrandLogo
              width={180}
              height={46}
              className="h-9 w-auto object-contain sm:h-10"
              priority
            />
          </Link>

          <div className="flex items-center gap-2.5">
            {profile && (
              <span className="hidden rounded-full border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#0B192C] sm:inline-block">
                {profile.user.email}
              </span>
            )}
            <button
              type="button"
              onClick={() => void handleSignOut()}
              disabled={isSigningOut}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 text-xs font-bold text-[#0B192C] transition hover:border-red-200 hover:bg-red-50 hover:text-red-700"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>
      )}

      <Body className={embedded ? undefined : "mx-auto max-w-4xl px-4 pt-6 sm:px-6 sm:pt-8"}>
        {!embedded && (
          <Breadcrumbs
            includeJsonLd={false}
            className="mb-4"
            items={[{ label: "Home", href: "/" }, { label: "Onboarding" }]}
          />
        )}
        {isLoading ? (
          <div className="rounded-[26px] border border-slate-200 bg-white p-12 text-center shadow-sm">
            <Loader2 className="mx-auto h-9 w-9 animate-spin text-[#2563EB]" />
            <p className="mt-4 text-sm font-bold text-[#0B192C]">
              Loading your Job Setu onboarding profile...
            </p>
          </div>
        ) : loadError || !profile || !lookups ? (
          <div className="rounded-[26px] border border-red-200 bg-white p-8 text-center shadow-sm">
            <AlertCircle className="mx-auto h-9 w-9 text-red-500" />
            <h1 className="font-display mt-3 text-xl font-extrabold text-[#0B192C]">
              Unable to Load Onboarding
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              {loadError || "Please sign in again to continue."}
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <Link
                href="/login?next=onboarding"
                className="inline-flex min-h-[44px] items-center rounded-full bg-[#2563EB] px-6 text-sm font-bold text-white"
              >
                Go to Login
              </Link>
            </div>
          </div>
        ) : (
          <>
            {/* Intro + Progress Banner */}
            <section className="relative overflow-hidden rounded-[26px] border border-[#2563EB]/15 bg-white p-5 shadow-[0_18px_45px_-28px_rgba(11,25,44,0.3)] sm:p-7">
              <div
                aria-hidden="true"
                className="grid-bg pointer-events-none absolute inset-0"
              />
              <div className="relative z-10">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-[#EFF6FF] px-3 py-1 text-xs font-bold text-[#2563EB]">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>One-Time Candidate Onboarding</span>
                  </div>
                  <h1 className="font-display mt-2.5 text-2xl font-extrabold tracking-tight text-[#0B192C] sm:text-3xl">
                    Build Your <span className="text-[#2563EB]">Eligibility Profile</span>
                  </h1>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] px-4 py-3 text-right">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                    Completion
                  </p>
                  <p className="font-display text-2xl font-extrabold text-[#2563EB]">
                    {profile.completion.percent}%
                  </p>
                </div>
              </div>

              {/* Linear progress track */}
              <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#2563EB] to-[#10B981] transition-all duration-500"
                  style={{ width: `${Math.max(8, profile.completion.percent)}%` }}
                />
              </div>

              {/* Stepper Rail */}
              <div className="mt-5 grid grid-cols-7 gap-1.5 sm:gap-2">
                {ONBOARDING_STEPS.map((st) => {
                  const isCurrent = activeStep === st.num;
                  const done = isStepDone(st.num);
                  return (
                    <button
                      key={st.num}
                      type="button"
                      onClick={() => setActiveStep(st.num)}
                      className={`group flex flex-col items-center rounded-xl border p-2 text-center transition ${
                        isCurrent
                          ? "border-[#2563EB] bg-[#EFF6FF] shadow-xs"
                          : done
                            ? "border-emerald-200 bg-emerald-50/70"
                            : "border-slate-200 bg-white hover:border-slate-300"
                      }`}
                    >
                      <span
                        className={`grid h-7 w-7 place-items-center rounded-full text-xs font-extrabold transition ${
                          isCurrent
                            ? "bg-[#2563EB] text-white"
                            : done
                              ? "bg-[#047857] text-white"
                              : "bg-slate-100 text-[#0B192C]"
                        }`}
                      >
                        {done && !isCurrent ? <Check className="h-3.5 w-3.5" /> : st.num}
                      </span>
                      <span
                        className={`mt-1 hidden text-[11px] font-bold sm:block ${
                          isCurrent
                            ? "text-[#2563EB]"
                            : done
                              ? "text-emerald-800"
                              : "text-slate-600"
                        }`}
                      >
                        {st.label}
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="mt-2.5 text-center text-xs font-bold text-[#0B192C] sm:hidden">
                Step {activeStep}: {ONBOARDING_STEPS[activeStep - 1]?.label}
              </p>
              </div>
            </section>

            {finishError && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700 sm:text-sm"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{finishError}</span>
              </div>
            )}

            {/* Active Step Card */}
            <section className="mt-5 rounded-[26px] border border-slate-200/90 bg-white p-5 shadow-[0_20px_50px_-30px_rgba(11,25,44,0.28)] sm:p-8">
              {activeStep === 1 && (
                <BasicStepForm
                  profile={profile}
                  lookups={lookups}
                  onUpdated={setProfile}
                  mode="onboarding"
                  onNext={() => setActiveStep(2)}
                />
              )}
              {activeStep === 2 && (
                <CategoryStepForm
                  profile={profile}
                  lookups={lookups}
                  onUpdated={setProfile}
                  mode="onboarding"
                  onBack={() => setActiveStep(1)}
                  onNext={() => setActiveStep(3)}
                />
              )}
              {activeStep === 3 && (
                <EducationStepForm
                  profile={profile}
                  lookups={lookups}
                  onUpdated={setProfile}
                  mode="onboarding"
                  onBack={() => setActiveStep(2)}
                  onNext={() => setActiveStep(4)}
                />
              )}
              {activeStep === 4 && (
                <SkillsStepForm
                  profile={profile}
                  lookups={lookups}
                  onUpdated={setProfile}
                  mode="onboarding"
                  onBack={() => setActiveStep(3)}
                  onNext={() => setActiveStep(5)}
                />
              )}
              {activeStep === 5 && (
                <ExperienceStepForm
                  profile={profile}
                  lookups={lookups}
                  onUpdated={setProfile}
                  mode="onboarding"
                  onBack={() => setActiveStep(4)}
                  onNext={() => setActiveStep(6)}
                />
              )}
              {activeStep === 6 && (
                <PreferencesStepForm
                  profile={profile}
                  lookups={lookups}
                  onUpdated={setProfile}
                  mode="onboarding"
                  onBack={() => setActiveStep(5)}
                  onNext={() => setActiveStep(7)}
                />
              )}
              {activeStep === 7 && (
                <ResumeStepForm
                  profile={profile}
                  onUpdated={setProfile}
                  mode="onboarding"
                  onBack={() => setActiveStep(6)}
                  onFinishOnboarding={() => void handleFinish()}
                  isFinishing={isFinishing}
                />
              )}
            </section>
          </>
        )}
      </Body>
    </div>
  );
}
