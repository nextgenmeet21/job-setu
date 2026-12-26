"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { BrandLogo, useSiteConfig } from "@/features/content/components/SiteConfigContext";
import { Breadcrumbs } from "@/components/common/Breadcrumbs";
import {
  AlertCircle,
  ArrowRight,
  Bell,
  BriefcaseBusiness,
  CheckCircle2,
  FileBadge,
  GraduationCap,
  Landmark,
  Loader2,
  LogOut,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { OtpModal } from "@/features/auth/components/OtpModal";
import {
  AuthApiError,
  getAuthenticatedCandidate,
  // loginWithAppleIdToken,
  loginWithGoogleIdToken,
  logoutCandidate,
  requestEmailOtp,
  type AuthUser,
  type VerifyOtpResult,
} from "@/features/auth/services/auth.service";

interface GoogleAccountsApi {
  id: {
    initialize: (cfg: {
      client_id: string;
      callback: (response: { credential?: string }) => void;
    }) => void;
    prompt: (cb?: (notification: { isNotDisplayed?: () => boolean; isSkippedMoment?: () => boolean }) => void) => void;
    renderButton: (el: HTMLElement, options: Record<string, unknown>) => void;
  };
}

/*
interface AppleIdApi {
  auth: {
    init: (cfg: Record<string, unknown>) => void;
    signIn: () => Promise<{
      authorization?: { id_token?: string };
      user?: { name?: { firstName?: string; lastName?: string } };
    }>;
  };
}
*/

function loadExternalScript(src: string): Promise<void> {
  if (typeof document === "undefined") return Promise.reject(new Error("No document"));
  const existing = document.querySelector(`script[src="${src}"]`);
  if (existing) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Failed to load ${src}`));
    document.head.appendChild(script);
  });
}

const floatingItems = [
  {
    Icon: BriefcaseBusiness,
    position: "left-[5%] top-[24%]",
    color: "text-blue-600",
    bg: "bg-blue-50",
  },
  {
    Icon: GraduationCap,
    position: "right-[6%] top-[25%]",
    color: "text-emerald-600",
    bg: "bg-emerald-50",
  },
  {
    Icon: Bell,
    position: "left-[10%] top-[49%]",
    color: "text-orange-500",
    bg: "bg-orange-50",
  },
  {
    Icon: Landmark,
    position: "right-[10%] top-[48%]",
    color: "text-blue-600",
    bg: "bg-blue-50",
  },
  {
    Icon: FileBadge,
    position: "left-[7%] top-[70%]",
    color: "text-purple-600",
    bg: "bg-purple-50",
  },
  {
    Icon: ShieldCheck,
    position: "right-[7%] top-[70%]",
    color: "text-purple-600",
    bg: "bg-purple-50",
  },
];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function GoogleIcon() {
  return (
    <svg viewBox="0 0 48 48" width="21" height="21" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15Z"
      />
      <path
        fill="#34A853"
        d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.6-5.1c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.2A20 20 0 0 0 24 44Z"
      />
      <path
        fill="#FBBC05"
        d="M12.6 27.6a12 12 0 0 1 0-7.2v-5.2H5.8a20 20 0 0 0 0 17.6l6.8-5.2Z"
      />
      <path
        fill="#EA4335"
        d="M24 12c3 0 5.7 1 7.8 3.1l5.8-5.8C34.1 6 29.5 4 24 4A20 20 0 0 0 5.8 15.2l6.8 5.2C14.2 15.6 18.7 12 24 12Z"
      />
    </svg>
  );
}

function resolvePostAuthPath(
  onboardingCompleted: boolean,
  nextIntent: string | null,
): string {
  if (!onboardingCompleted) {
    return "/onboarding";
  }
  if (nextIntent === "profile") return "/profile";
  if (nextIntent === "saved") return "/saved";
  return "/dashboard";
}

export default function LoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const siteConfig = useSiteConfig();
  const nextIntent = searchParams.get("next");

  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [socialNotice, setSocialNotice] = useState<string | null>(null);
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [isSocialLoading, setIsSocialLoading] = useState<"google" | "apple" | null>(
    null,
  );

  // OTP Modal state
  const [isOtpModalOpen, setIsOtpModalOpen] = useState(false);
  const [otpTargetEmail, setOtpTargetEmail] = useState("");
  const [otpCooldown, setOtpCooldown] = useState(60);
  const [acceptedConsent, setAcceptedConsent] = useState(false);
  const [consentError, setConsentError] = useState<string | null>(null);
  const [otpNotice, setOtpNotice] = useState<string | null>(null);
  const [otpModalNonce, setOtpModalNonce] = useState(0);

  // Authenticated candidate session state
  const [isCheckingSession, setIsCheckingSession] = useState(true);
  const [authenticatedUser, setAuthenticatedUser] = useState<AuthUser | null>(null);
  const [authBanner, setAuthBanner] = useState<string | null>(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  useEffect(() => {
    let active = true;

    getAuthenticatedCandidate()
      .then((me) => {
        if (!active) return;
        if (me?.user) {
          setAuthenticatedUser(me.user);
          const isCompleted = Boolean(me.user.onboarding_completed_at);
          router.replace(resolvePostAuthPath(isCompleted, nextIntent));
        } else {
          // Drop a user kept from an earlier visit, otherwise the loader never ends.
          setAuthenticatedUser(null);
        }
        setIsCheckingSession(false);
      })
      .catch(() => {
        if (!active) return;
        setIsCheckingSession(false);
      });

    return () => {
      active = false;
    };
  }, [nextIntent, router]);

  const handleRequestOtp = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSocialNotice(null);

    if (!acceptedConsent) {
      setConsentError(
        "Please accept the Terms of Service and Privacy Policy to continue.",
      );
      return;
    }
    setConsentError(null);

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !EMAIL_PATTERN.test(normalizedEmail)) {
      setEmailError("Please enter a valid email address.");
      return;
    }

    if (normalizedEmail.length > 255) {
      setEmailError("Email address cannot exceed 255 characters.");
      return;
    }

    setEmailError(null);
    setIsSendingOtp(true);

    try {
      const result = await requestEmailOtp(normalizedEmail);
      setOtpTargetEmail(normalizedEmail);
      setOtpCooldown(60);
      setOtpNotice(result.message);
      setOtpModalNonce((n) => n + 1);
      setIsOtpModalOpen(true);
    } catch (error: unknown) {
      if (error instanceof AuthApiError) {
        if (error.code === "OTP_COOLDOWN_ACTIVE") {
          setOtpTargetEmail(normalizedEmail);
          setOtpCooldown(error.retryAfterSeconds ?? 60);
          setOtpNotice(error.fieldErrors[0]?.message || error.message);
          setOtpModalNonce((n) => n + 1);
          setIsOtpModalOpen(true);
        } else {
          setEmailError(error.fieldErrors[0]?.message || error.message);
        }
      } else {
        setEmailError(
          "Unable to reach the authentication server. Please ensure the API is running.",
        );
      }
    } finally {
      setIsSendingOtp(false);
    }
  };

  const handleOtpSuccess = (result: VerifyOtpResult) => {
    setIsOtpModalOpen(false);
    setAuthenticatedUser(result.user);
    setEmailError(null);
    setAuthBanner(
      result.is_new_user
        ? "Welcome to Job Setu! Redirecting you to set up your eligibility profile..."
        : result.onboarding_completed
          ? "Signed in! Redirecting to your candidate dashboard..."
          : "Signed in! Redirecting you to complete your profile...",
    );
    const targetPath = resolvePostAuthPath(result.onboarding_completed, nextIntent);
    router.replace(targetPath);
  };

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logoutCandidate();
      setAuthenticatedUser(null);
      setAuthBanner(null);
    } catch (error: unknown) {
      if (error instanceof AuthApiError) {
        setEmailError(error.message);
      }
    } finally {
      setIsLoggingOut(false);
    }
  };

  const contextHint =
    nextIntent === "saved"
      ? "Sign in to view and manage your saved government IT jobs"
      : nextIntent === "profile"
        ? "Sign in to manage your candidate profile & eligibility matches"
        : siteConfig.pages_copy.login.subtitle;

  return (
    <main className="relative flex min-h-dvh flex-col overflow-x-hidden bg-gradient-to-br from-[#f9f8ff] via-[#f5f8ff] to-[#e8f3ff] pb-[calc(4.5rem+env(safe-area-inset-bottom))] text-slate-900 lg:h-dvh lg:overflow-hidden lg:pb-0">
      {/* Background Decorations */}
      <div className="pointer-events-none absolute -right-32 -top-40 h-[430px] w-[430px] rounded-full border-[35px] border-blue-100/50 bg-blue-100/20" />
      <div className="pointer-events-none absolute -bottom-32 -left-28 h-[350px] w-[350px] rounded-full bg-blue-100/40 blur-2xl" />
      <div className="pointer-events-none absolute left-1/2 top-[30%] h-[480px] w-[480px] -translate-x-1/2 rounded-full border border-indigo-200/60" />

      {/* Floating Job Icons */}
      <div className="pointer-events-none absolute inset-0 hidden lg:block">
        {floatingItems.map(({ Icon, position, color, bg }, index) => (
          <div
            key={index}
            className={`absolute ${position} flex h-[76px] w-[76px] items-center justify-center rounded-[22px] border border-white/80 ${bg} shadow-[0_12px_30px_rgba(59,130,246,0.12)]`}
          >
            <Icon size={36} strokeWidth={1.8} className={color} />
          </div>
        ))}
      </div>

      {/* Header */}
      <header className="relative z-10 flex w-full shrink-0 flex-wrap items-center justify-between gap-4 px-5 py-3 sm:px-8 sm:py-3 lg:px-16">
        <Link href="/" aria-label={`${siteConfig.site_name} Home`}>
          <BrandLogo
            altSuffix="Government IT Jobs Platform"
            width={340}
            height={100}
            priority
            className="h-auto w-[220px] object-contain sm:w-[270px] lg:w-[290px]"
          />
        </Link>
        <Breadcrumbs
          includeJsonLd={false}
          items={[{ label: "Home", href: "/" }, { label: "Login" }]}
        />
      </header>

      {/* Main Content */}
      <section className="relative z-10 flex min-h-0 flex-1 items-center justify-center overflow-y-auto px-4 py-3 sm:px-6">
        {/* Login / Authenticated Card */}
        <div className="my-auto w-full max-w-[540px] rounded-[30px] border border-white/90 bg-white/95 px-5 py-7 shadow-[0_20px_60px_rgba(76,110,180,0.16)] backdrop-blur-xl sm:px-9 sm:py-8 lg:px-10 lg:py-7">
          {/* Official Badge */}
          <div className="flex justify-center">
            <div className="inline-flex items-center gap-2 rounded-full bg-blue-100/80 px-4 py-2 text-xs font-semibold text-blue-700 sm:text-sm">
              <ShieldCheck size={17} />
              {siteConfig.pages_copy.login.badge}
            </div>
          </div>

          {/* Boolean() on purpose: signed-in users only see the loader while redirecting. */}
          {isCheckingSession || Boolean(authenticatedUser) ? (
            <div className="py-14 text-center" aria-live="polite">
              <Loader2 className="mx-auto h-8 w-8 animate-spin text-[#2563EB]" />
              <p className="mt-3 text-sm font-semibold text-slate-600">
                Checking your Job Setu session...
              </p>
            </div>
          ) : authenticatedUser ? (
            <div className="mt-6 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-[#047857]">
                <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
              </div>

              <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-[#10264d] sm:text-3xl">
                {authenticatedUser.name
                  ? `Welcome, ${authenticatedUser.name}`
                  : "Signed In to Job Setu"}
              </h1>

              <p className="mt-1.5 text-sm font-semibold text-[#2563EB] break-all">
                {authenticatedUser.email}
              </p>

              {authBanner && (
                <div
                  role="status"
                  className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800 sm:text-sm"
                >
                  {authBanner}
                </div>
              )}

              <div className="mt-5 grid grid-cols-2 gap-3 rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4 text-left text-xs">
                <div>
                  <p className="font-semibold text-slate-500">Account Status</p>
                  <p className="mt-0.5 font-bold capitalize text-[#0B192C]">
                    {authenticatedUser.status}
                  </p>
                </div>
                <div>
                  <p className="font-semibold text-slate-500">Onboarding</p>
                  <p className="mt-0.5 font-bold text-[#0B192C]">
                    {authenticatedUser.onboarding_completed_at
                      ? "Completed"
                      : `Step ${authenticatedUser.onboarding_step} Pending`}
                  </p>
                </div>
              </div>

              <div className="mt-6 flex flex-col gap-3">
                <Link
                  href={resolvePostAuthPath(
                    Boolean(authenticatedUser.onboarding_completed_at),
                    nextIntent,
                  )}
                  className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-4 text-sm font-bold text-white shadow-sm transition hover:bg-[#1D4ED8] sm:text-base"
                >
                  <span>
                    {authenticatedUser.onboarding_completed_at
                      ? "Go to Candidate Dashboard"
                      : "Start Profile Setup (Onboarding)"}
                  </span>
                  <ArrowRight size={18} />
                </Link>

                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  disabled={isLoggingOut}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:border-red-300 hover:bg-red-50 hover:text-red-700 disabled:opacity-60"
                >
                  {isLoggingOut ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <LogOut className="h-4 w-4" />
                  )}
                  <span>{isLoggingOut ? "Signing out..." : "Sign Out"}</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Heading */}
              <div className="mt-5 text-center">
                <h1 className="text-[27px] font-extrabold tracking-tight text-[#10264d] sm:text-3xl lg:text-[34px]">
                  {siteConfig.pages_copy.login.heading}
                </h1>

                <p className="mt-2 text-sm text-slate-600 sm:text-base">
                  {contextHint}
                </p>
              </div>

              {/* Google Login */}
              <button
                type="button"
                disabled={isSocialLoading !== null}
                onClick={() => {
                  if (!acceptedConsent) {
                    setConsentError(
                      "Please accept the Terms of Service and Privacy Policy to continue.",
                    );
                    return;
                  }
                  setConsentError(null);
                  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim();
                  if (!clientId) {
                    setSocialNotice(
                      "Google Sign-In requires NEXT_PUBLIC_GOOGLE_CLIENT_ID configuration. Please sign in with Email OTP below.",
                    );
                    return;
                  }
                  setSocialNotice(null);
                  setIsSocialLoading("google");
                  void loadExternalScript("https://accounts.google.com/gsi/client")
                    .then(() => {
                      const g = (
                        window as unknown as {
                          google?: { accounts?: GoogleAccountsApi };
                        }
                      ).google?.accounts;
                      if (!g) {
                        throw new Error("Google Identity Services did not initialize.");
                      }
                      g.id.initialize({
                        client_id: clientId,
                        callback: (resp) => {
                          if (!resp.credential) {
                            setIsSocialLoading(null);
                            setSocialNotice("Google sign-in did not return a token.");
                            return;
                          }
                          void loginWithGoogleIdToken(resp.credential)
                            .then((res) => {
                              setAuthenticatedUser(res.user);
                              router.replace(
                                resolvePostAuthPath(res.onboarding_completed, nextIntent),
                              );
                            })
                            .catch((err: unknown) => {
                              setSocialNotice(
                                err instanceof Error
                                  ? err.message
                                  : "Google sign-in failed.",
                              );
                            })
                            .finally(() => setIsSocialLoading(null));
                        },
                      });
                      g.id.prompt((notif) => {
                        if (notif.isNotDisplayed?.() || notif.isSkippedMoment?.()) {
                          setIsSocialLoading(null);
                          setSocialNotice(
                            "Google prompt was dismissed or blocked by browser settings. You can sign in using Email OTP below.",
                          );
                        }
                      });
                    })
                    .catch((err: unknown) => {
                      setIsSocialLoading(null);
                      setSocialNotice(
                        err instanceof Error
                          ? err.message
                          : "Unable to load Google Sign-In.",
                      );
                    });
                }}
                className="mt-6 flex min-h-[52px] w-full items-center justify-center gap-3 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-900 transition hover:border-blue-400 hover:bg-blue-50/50 disabled:opacity-60 sm:text-base"
              >
                {isSocialLoading === "google" ? (
                  <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
                ) : (
                  <GoogleIcon />
                )}
                Continue with Google
              </button>

              {/* Apple Login temporarily hidden
              <button
                type="button"
                disabled={isSocialLoading !== null}
                onClick={() => {
                  const clientId = process.env.NEXT_PUBLIC_APPLE_CLIENT_ID?.trim();
                  if (!clientId) {
                    setSocialNotice(
                      "Sign in with Apple requires NEXT_PUBLIC_APPLE_CLIENT_ID configuration. Please sign in with Email OTP below.",
                    );
                    return;
                  }
                  setSocialNotice(null);
                  setIsSocialLoading("apple");
                  void loadExternalScript(
                    "https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js",
                  )
                    .then(async () => {
                      const apple = (window as unknown as { AppleID?: AppleIdApi })
                        .AppleID;
                      if (!apple) {
                        throw new Error("Apple Sign-In SDK unavailable.");
                      }
                      apple.auth.init({
                        clientId,
                        scope: "name email",
                        redirectURI: window.location.origin + "/login",
                        usePopup: true,
                      });
                      const resp = await apple.auth.signIn();
                      const idToken = resp.authorization?.id_token;
                      if (!idToken) {
                        throw new Error("Apple did not return an identity token.");
                      }
                      const res = await loginWithAppleIdToken({
                        identity_token: idToken,
                        first_name: resp.user?.name?.firstName,
                        last_name: resp.user?.name?.lastName,
                      });
                      setAuthenticatedUser(res.user);
                      router.replace(
                        resolvePostAuthPath(res.onboarding_completed, nextIntent),
                      );
                    })
                    .catch((err: unknown) => {
                      setSocialNotice(
                        err instanceof Error
                          ? err.message
                          : "Apple sign-in was cancelled or failed.",
                      );
                    })
                    .finally(() => setIsSocialLoading(null));
                }}
                className="mt-3 flex min-h-[52px] w-full items-center justify-center gap-3 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-900 transition hover:border-slate-500 hover:bg-slate-50 disabled:opacity-60 sm:text-base"
              >
                {isSocialLoading === "apple" ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <svg
                    viewBox="0 0 24 24"
                    width="21"
                    height="21"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <path d="M16.37 12.04c.02 2.08 1.83 2.77 1.85 2.78-.02.05-.29 1.01-.96 2-.58.86-1.19 1.71-2.14 1.73-.93.02-1.23-.56-2.29-.56-1.05 0-1.38.54-2.26.58-.91.03-1.6-.93-.88-1.79-1.19-1.72-2.1-4.87-.88-7 .6-1.05 1.67-1.71 2.83-1.73.88-.02 1.71.61 2.26.61.54 0 1.56-.75 2.63-.64.45.02 1.71.18 2.52 1.38-.06.04-1.51.88-1.48 2.64ZM14.7 6.44c.48-.58.81-1.38.72-2.18-.69.03-1.53.46-2.03 1.04-.45.52-.84 1.34-.73 2.12.77.06 1.56-.39 2.04-.98Z" />
                  </svg>
                )}
                Continue with Apple
              </button>
              */}

              {socialNotice && (
                <p
                  role="status"
                  className="mt-3 rounded-xl border border-blue-200 bg-[#EFF6FF] px-3.5 py-2 text-center text-xs font-semibold text-[#0B192C]"
                >
                  {socialNotice}
                </p>
              )}

              {/* Divider */}
              <div className="my-5 flex items-center gap-4">
                <div className="h-px flex-1 bg-slate-200" />
                <span className="text-xs font-semibold text-slate-500">OR</span>
                <div className="h-px flex-1 bg-slate-200" />
              </div>

              {/* Email OTP Request Form */}
              <form onSubmit={handleRequestOtp} noValidate>
                <label
                  htmlFor="email"
                  className="mb-2 block text-sm font-bold text-slate-900"
                >
                  Login with Email (OTP)
                </label>

                <div
                  className={`flex min-h-[52px] items-center gap-3 rounded-xl border bg-white px-4 transition focus-within:ring-4 ${
                    emailError
                      ? "border-red-400 focus-within:border-red-500 focus-within:ring-red-100"
                      : "border-slate-300 focus-within:border-blue-500 focus-within:ring-blue-100"
                  }`}
                >
                  <Mail size={19} className="shrink-0 text-slate-500" />

                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    required
                    aria-invalid={Boolean(emailError)}
                    aria-describedby={emailError ? "login-email-error" : undefined}
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (emailError) setEmailError(null);
                    }}
                    placeholder="Enter your email address"
                    className="w-full min-w-0 bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400 sm:text-base"
                  />
                </div>

                {emailError && (
                  <div
                    id="login-email-error"
                    role="alert"
                    className="mt-2.5 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{emailError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSendingOtp}
                  className="mt-3 flex min-h-[52px] w-full items-center justify-center gap-3 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-700 px-4 text-sm font-bold text-white shadow-md shadow-blue-500/20 transition hover:from-blue-700 hover:to-indigo-800 disabled:cursor-not-allowed disabled:opacity-65 sm:text-base"
                >
                  {isSendingOtp ? (
                    <>
                      <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                      <span>Sending OTP...</span>
                    </>
                  ) : (
                    <>
                      <span>Send OTP</span>
                      <ArrowRight size={19} />
                    </>
                  )}
                </button>

                <p className="mt-2 text-center text-xs text-slate-500">
                  We&apos;ll send a 6-digit verification code to your inbox.
                </p>
              </form>

              {/* Security Box */}
              <div className="mt-5 flex items-center gap-3 rounded-2xl bg-blue-50 px-4 py-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-100">
                  <ShieldCheck size={24} className="text-blue-600" />
                </div>

                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {siteConfig.pages_copy.login.security_title}
                  </h3>

                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {siteConfig.pages_copy.login.security_description}
                  </p>
                </div>
              </div>

              {/* Required Consent Checkbox (applies to both Google & Email OTP) */}
              <div className="mt-5 rounded-2xl border border-slate-200 bg-[#F8FAFC] px-4 py-3">
                <label className="flex min-h-[44px] cursor-pointer items-start gap-3 text-xs leading-5 text-slate-700 sm:text-sm">
                  <input
                    id="login-consent-checkbox"
                    type="checkbox"
                    checked={acceptedConsent}
                    aria-invalid={Boolean(consentError)}
                    aria-describedby={consentError ? "login-consent-error" : undefined}
                    onChange={(e) => {
                      setAcceptedConsent(e.target.checked);
                      if (e.target.checked && consentError) setConsentError(null);
                    }}
                    className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[#2563EB]"
                  />
                  <span>
                    I agree to {siteConfig.site_name}&apos;s{" "}
                    <Link
                      href="/terms"
                      className="font-semibold text-[#2563EB] underline-offset-2 hover:underline"
                    >
                      Terms of Service
                    </Link>{" "}
                    and{" "}
                    <Link
                      href="/privacy"
                      className="font-semibold text-[#2563EB] underline-offset-2 hover:underline"
                    >
                      Privacy Policy
                    </Link>
                    .
                  </span>
                </label>
                {consentError && (
                  <p
                    id="login-consent-error"
                    role="alert"
                    className="mt-1.5 flex items-center gap-1.5 text-xs font-bold text-red-700"
                  >
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{consentError}</span>
                  </p>
                )}
              </div>
            </>
          )}
        </div>
      </section>

      {/* Footer */}
      <footer className="relative z-10 mt-auto flex shrink-0 flex-col items-center justify-between gap-2 px-5 py-2 text-center text-[11px] text-slate-500 sm:flex-row sm:px-8 sm:text-left lg:px-10">
        <p>© 2026 {siteConfig.site_name}. All rights reserved.</p>

        <div className="flex items-center gap-4">
          <Link href="/privacy" className="transition hover:text-blue-600">
            Privacy Policy
          </Link>

          <span className="text-slate-300">|</span>

          <Link href="/terms" className="transition hover:text-blue-600">
            Terms of Service
          </Link>
        </div>
      </footer>

      {/* 6-Digit Email OTP Verification Modal */}
      {isOtpModalOpen && (
        <OtpModal
          key={`${otpTargetEmail}-${otpModalNonce}`}
          isOpen={isOtpModalOpen}
          email={otpTargetEmail}
          initialCooldownSeconds={otpCooldown}
          infoNotice={otpNotice}
          onClose={() => setIsOtpModalOpen(false)}
          onSuccess={handleOtpSuccess}
        />
      )}
    </main>
  );
}
