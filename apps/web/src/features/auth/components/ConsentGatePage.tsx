"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  Download,
  Loader2,
  Lock,
  Sparkles,
} from "lucide-react";
import { BrandLogo, useSiteConfig } from "@/features/content/components/SiteConfigContext";
import {
  acceptCandidateTermsConsent,
  clearCandidatePortalActive,
  getAuthenticatedCandidate,
  isCandidateOnboardingCompleted,
  isCandidateTermsAccepted,
  logoutCandidate,
  type AuthUser,
} from "@/features/auth/services/auth.service";
import { sanitizeReturnPath } from "@/features/auth/services/consent-redirect";
import { clearCandidateProfileCache } from "@/features/profile/services/profile.service";
import { invalidateJobsCaches } from "@/services/stats.service";

function resolveNextDestination(
  onboardingCompleted: boolean,
  nextIntent: string | null,
  returnTo: string | null,
): string {
  if (!onboardingCompleted) return "/onboarding";
  if (returnTo) return sanitizeReturnPath(returnTo, "/dashboard");
  if (nextIntent === "saved") return "/saved";
  if (nextIntent === "jobs") return "/dashboard/jobs";
  if (nextIntent === "alerts") return "/dashboard/alerts";
  if (nextIntent === "profile") return "/profile";
  return "/dashboard";
}

export default function ConsentGatePage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const siteConfig = useSiteConfig();
  const nextIntent = searchParams.get("next");
  const returnTo = searchParams.get("returnTo");

  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<"accept" | "decline" | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getAuthenticatedCandidate()
      .then((me) => {
        if (!active) return;
        if (!me?.user) {
          router.replace("/login");
          return;
        }
        if (isCandidateTermsAccepted(me.user)) {
          router.replace(
            resolveNextDestination(
              isCandidateOnboardingCompleted(me.user),
              nextIntent,
              returnTo,
            ),
          );
          return;
        }
        setUser(me.user);
        setLoading(false);
      })
      .catch(() => {
        if (active) router.replace("/login");
      });
    return () => {
      active = false;
    };
  }, [nextIntent, returnTo, router]);

  const handleAccept = async () => {
    setBusy("accept");
    setError(null);
    try {
      await acceptCandidateTermsConsent();
      const onboardingDone = isCandidateOnboardingCompleted(user);
      router.replace(resolveNextDestination(onboardingDone, nextIntent, returnTo));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not save your consent. Please try again.",
      );
      setBusy(null);
    }
  };

  const handleDecline = async () => {
    setBusy("decline");
    setError(null);
    try {
      await logoutCandidate();
    } catch {
      // Clear local markers even if logout request fails
    } finally {
      clearCandidatePortalActive();
      clearCandidateProfileCache();
      invalidateJobsCaches();
      router.replace("/");
    }
  };

  return (
    <div className="flex min-h-dvh flex-col bg-gradient-to-br from-[#F8FAFC] via-white to-[#EFF6FF] text-[#0B192C]">
      <header className="w-full border-b border-slate-200/80 bg-white/90 backdrop-blur-sm">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-1.5 sm:px-6 sm:py-2">
          <Link
            href="/"
            aria-label={`${siteConfig.site_name} Home`}
            className="inline-flex min-h-[44px] shrink-0 items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2"
          >
            <BrandLogo
              width={260}
              height={88}
              priority
              className="h-[62px] w-auto max-w-full object-contain object-left sm:h-[72px] lg:h-[82px]"
            />
          </Link>

          {user?.email && (
            <p className="min-w-0 max-w-full truncate text-xs font-medium text-slate-600 sm:text-sm">
              Signed in as{" "}
              <span className="font-semibold text-[#0B192C]">{user.email}</span>
            </p>
          )}
        </div>
      </header>

      <main className="flex flex-1 flex-col items-center justify-center px-4 py-8 sm:px-6 sm:py-12">
        <section className="w-full max-w-[560px] rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_18px_45px_-28px_rgba(11,25,44,0.2)] sm:rounded-3xl sm:p-8">
          {loading ? (
            <div className="py-12 text-center" aria-live="polite">
              <Loader2
                className="mx-auto h-7 w-7 animate-spin text-[#2563EB]"
                aria-hidden="true"
              />
              <p className="mt-3 text-sm font-semibold text-slate-600">
                Checking your account...
              </p>
            </div>
          ) : (
            <>
              <p className="text-xs font-bold uppercase tracking-wider text-[#2563EB]">
                One last step
              </p>

              <h1 className="font-display mt-2 text-2xl font-extrabold tracking-tight text-[#0B192C] sm:text-[28px] sm:leading-tight">
                Your details, your control
              </h1>

              <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                Please accept our terms to see jobs matched to you. We ask only
                once, or when they change.
              </p>

              <ul className="mt-6 divide-y divide-slate-100 rounded-2xl border border-slate-200/80 bg-[#F8FAFC]/80">
                <li className="flex items-start gap-3.5 p-4">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB]">
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-sm font-bold text-[#0B192C]">
                      Used to match jobs
                    </h2>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-600 sm:text-[13px]">
                      Your profile is checked against each job&apos;s eligibility
                      rules.
                    </p>
                  </div>
                </li>

                <li className="flex items-start gap-3.5 p-4">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB]">
                    <Lock className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-sm font-bold text-[#0B192C]">
                      Resume stored privately
                    </h2>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-600 sm:text-[13px]">
                      It has no public link. Job Setu admins can view it.
                    </p>
                  </div>
                </li>

                <li className="flex items-start gap-3.5 p-4">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB]">
                    <Download className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-sm font-bold text-[#0B192C]">
                      Export or delete anytime
                    </h2>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-600 sm:text-[13px]">
                      Download your data or delete your account from your profile.
                    </p>
                  </div>
                </li>
              </ul>

              <p className="mt-5 text-xs leading-relaxed text-slate-600 sm:text-[13px]">
                By continuing, you agree to the{" "}
                <Link
                  href="/terms"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center font-semibold text-[#2563EB] underline underline-offset-2 hover:text-[#1D4ED8] focus-visible:rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 sm:inline sm:min-h-0"
                >
                  Terms of Service
                </Link>{" "}
                and{" "}
                <Link
                  href="/privacy"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center font-semibold text-[#2563EB] underline underline-offset-2 hover:text-[#1D4ED8] focus-visible:rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 sm:inline sm:min-h-0"
                >
                  Privacy Policy
                </Link>
                .
              </p>

              {error && (
                <div
                  role="alert"
                  className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700"
                >
                  <AlertCircle
                    className="mt-0.5 h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                  <span className="min-w-0 break-words">{error}</span>
                </div>
              )}

              <div className="mt-5 flex flex-col items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleAccept()}
                  disabled={busy !== null}
                  className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#2563EB] px-6 text-sm font-bold text-white transition hover:bg-[#1D4ED8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {busy === "accept" && (
                    <Loader2
                      className="h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
                  )}
                  <span>
                    {busy === "accept"
                      ? "Saving consent..."
                      : "I agree and continue"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleDecline()}
                  disabled={busy !== null}
                  className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-lg px-4 text-sm font-semibold text-slate-600 underline-offset-2 transition hover:text-red-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {busy === "decline"
                    ? "Logging out..."
                    : "Decline and log out"}
                </button>
              </div>
            </>
          )}
        </section>
      </main>

      <footer className="w-full px-4 py-5 text-center text-xs text-slate-500 sm:px-6">
        Job Setu is not affiliated with any government body.
      </footer>
    </div>
  );
}
