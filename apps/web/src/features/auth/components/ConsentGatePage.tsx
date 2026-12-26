"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, CheckCircle2, Loader2, LogOut, ShieldCheck } from "lucide-react";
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
    <main className="flex min-h-dvh flex-col bg-gradient-to-br from-[#F8FAFC] via-white to-[#EFF6FF] px-4 py-8 text-[#0B192C]">
      <div className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center">
        <div className="mb-6 flex justify-center">
          <Link href="/" aria-label={`${siteConfig.site_name} Home`}>
            <BrandLogo width={210} height={68} priority className="h-14 w-auto object-contain" />
          </Link>
        </div>

        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-[0_18px_45px_-28px_rgba(11,25,44,0.2)] sm:p-8">
          {loading ? (
            <div className="py-12 text-center" aria-live="polite">
              <Loader2 className="mx-auto h-7 w-7 animate-spin text-[#2563EB]" aria-hidden="true" />
              <p className="mt-3 text-sm font-semibold text-slate-600">
                Checking your account...
              </p>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#2563EB]">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>One-Time Consent</span>
              </div>

              <h1 className="font-display mt-2 text-2xl font-extrabold tracking-tight text-[#0B192C]">
                Terms &amp; Privacy Policy
              </h1>

              <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                Before accessing your profile and matched jobs on{" "}
                <strong className="text-[#0B192C]">{siteConfig.site_name}</strong>, please
                review and accept our current Terms of Service and Privacy Policy. We only
                ask for this once (or when policies are updated).
              </p>

              <div className="mt-5 flex flex-wrap gap-3 rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4 text-sm font-semibold">
                <Link
                  href="/terms"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#2563EB] underline-offset-2 hover:underline"
                >
                  Read Terms of Service
                </Link>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <Link
                  href="/privacy"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#2563EB] underline-offset-2 hover:underline"
                >
                  Read Privacy Policy
                </Link>
              </div>

              {error && (
                <div
                  role="alert"
                  className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              <div className="mt-6 flex flex-col gap-3">
                <button
                  type="button"
                  onClick={() => void handleAccept()}
                  disabled={busy !== null}
                  className="inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#2563EB] px-6 text-sm font-bold text-white transition hover:bg-[#1D4ED8] disabled:opacity-60"
                >
                  {busy === "accept" ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>I Agree &amp; Continue</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleDecline()}
                  disabled={busy !== null}
                  className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-slate-300 bg-white px-6 text-sm font-bold text-[#0B192C] transition hover:border-red-300 hover:bg-red-50 hover:text-red-700 disabled:opacity-60"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span>{busy === "decline" ? "Logging out..." : "Decline & Log Out"}</span>
                </button>
              </div>

              {user?.email && (
                <p className="mt-4 text-center text-xs text-slate-500">
                  Signed in as {user.email}
                </p>
              )}
            </>
          )}
        </section>
      </div>
    </main>
  );
}
