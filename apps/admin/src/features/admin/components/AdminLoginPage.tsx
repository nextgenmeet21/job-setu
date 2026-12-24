"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowUpRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { AmbientBackground } from "@/features/admin/components/shell/AmbientBackground";
import { AdminTopBar } from "@/features/admin/components/shell/AdminTopBar";
import { RotatingWord } from "@/features/admin/components/shell/RotatingWord";
import { AuthApiError } from "@/lib/api-client";
import {
  adminLogin,
  clearAdminToken,
  fetchAdminProfile,
  getAdminToken,
} from "@/features/admin/services/admin.service";

function OtpBoxes({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] ?? "");

  const setAt = (i: number, ch: string) => {
    const next = digits.slice();
    next[i] = ch;
    onChange(next.join("").slice(0, 6));
  };

  return (
    <div className="flex gap-2" role="group" aria-label="2FA authenticator code">
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          type="text"
          inputMode="numeric"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          maxLength={1}
          value={d}
          autoFocus={i === 0}
          aria-label={`Digit ${i + 1}`}
          onChange={(e) => {
            const ch = e.target.value.replace(/\D/g, "").slice(-1);
            setAt(i, ch);
            if (ch && i < 5) refs.current[i + 1]?.focus();
          }}
          onKeyDown={(e) => {
            if (e.key === "Backspace" && !digits[i] && i > 0) refs.current[i - 1]?.focus();
          }}
          onPaste={(e) => {
            const text = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
            if (!text) return;
            e.preventDefault();
            onChange(text);
            refs.current[Math.min(text.length, 5)]?.focus();
          }}
          className="h-12 min-w-0 flex-1 text-center text-lg font-bold text-[#102B55]"
        />
      ))}
    </div>
  );
}

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [requires2Fa, setRequires2Fa] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = getAdminToken();
    if (!token) return;

    fetchAdminProfile()
      .then(() => {
        router.replace("/");
      })
      .catch(() => {
        clearAdminToken();
      });
  }, [router]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !password) {
      setError("Enter your admin email and password.");
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await adminLogin({
        email: email.trim().toLowerCase(),
        password,
        ...(requires2Fa && totpCode.trim() ? { totp_code: totpCode.trim() } : {}),
      });

      if (result.requires_2fa) {
        setRequires2Fa(true);
        setIsSubmitting(false);
        return;
      }

      router.replace("/");
    } catch (err) {
      if (err instanceof AuthApiError) {
        setError(err.fieldErrors[0]?.message || err.message);
      } else {
        setError(
          "Unable to reach the admin authentication API. Ensure the backend is running.",
        );
      }
      setIsSubmitting(false);
    }
  };

  return (
    <>
    <AmbientBackground />
    <AdminTopBar />
    <main className="relative flex min-h-dvh flex-col overflow-x-hidden px-4 py-6 sm:px-6 lg:min-h-[calc(100dvh-3.75rem)]">

      <header className="relative z-10 mx-auto flex w-full max-w-5xl items-center justify-between">
        <Link href="/" className="inline-flex items-center">
          <Image
            src="/job-setu-logo.png"
            alt="Job Setu"
            width={180}
            height={46}
            style={{ width: "auto" }}
            className="h-9 object-contain sm:h-10"
            priority
          />
        </Link>
        <a
          href={`${(process.env.NEXT_PUBLIC_WEB_URL || "http://localhost:3000").replace(/\/+$/, "")}/login`}
          className="text-xs font-bold text-[#0866F5] hover:underline sm:text-sm"
        >
          Candidate Login →
        </a>
      </header>

      <section className="relative z-10 flex flex-1 items-center justify-center py-8">
        <div className="relative w-full max-w-[460px] overflow-hidden rounded-[28px] border border-slate-200/90 glass-card p-6 shadow-[0_24px_60px_-24px_rgba(16,43,85,0.28)] sm:p-9">
          <div
            aria-hidden="true"
            className="absolute top-0 right-0 left-0 h-[3px] bg-gradient-to-r from-[#FF8A00] via-slate-100 to-[#12B76A]"
          />

              <div className="text-center">
                <div className="inline-flex items-center gap-2 rounded-full border border-[#0866F5]/15 bg-[#EFF7FF] px-3.5 py-1.5 text-xs font-bold text-[#0866F5]">
                  <ShieldCheck className="h-4 w-4" />
                  <span>Super Admin Console • Isolated Auth</span>
                </div>

                <h1 className="font-display mt-4 text-2xl font-extrabold tracking-tight text-[#102B55] sm:text-3xl">
                  Sign in to manage{" "}
                  <RotatingWord words={["Jobs", "Organisations", "Candidates", "Imports"]} />
                </h1>
                <p className="mt-1.5 text-sm text-slate-600">
                  Manage verified Government IT jobs, organisations, and CSV imports.
                </p>
              </div>

              {error && (
                <div
                  role="alert"
                  className="mt-5 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-xs font-semibold text-red-700"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
                <div>
                  <label
                    htmlFor="admin-email"
                    className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-[#102B55]"
                  >
                    Admin Email
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="admin-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="admin@jobsetu.in"
                      className="min-h-[48px] w-full surface-sm pr-3.5 pl-10 text-sm font-medium text-[#102B55] transition focus:border-[#0866F5] focus:outline-none focus:ring-4 focus:ring-[#0866F5]/10"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="admin-password"
                    className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-[#102B55]"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="admin-password"
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••••••"
                      className="min-h-[48px] w-full surface-sm pr-11 pl-10 text-sm font-medium text-[#102B55] transition focus:border-[#0866F5] focus:outline-none focus:ring-4 focus:ring-[#0866F5]/10"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-[#102B55]"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                {requires2Fa && (
                  <div>
                    <label
                      htmlFor="admin-totp"
                      className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-[#0866F5]"
                    >
                      2FA Authenticator Code
                    </label>
                    <OtpBoxes value={totpCode} onChange={setTotpCode} />
                    <p className="mt-2 text-xs text-slate-500">
                      Enter the 6-digit code from your authenticator app.
                    </p>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="group/btn mt-2 flex min-h-[50px] w-full items-center justify-center gap-2.5 rounded-full bg-[#102B55] pr-2 pl-6 text-sm font-bold text-white shadow-sm transition-colors duration-300 hover:bg-[#0866F5] disabled:opacity-60"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Signing in...</span>
                    </>
                  ) : (
                    <>
                      <span>{requires2Fa ? "Verify 2FA & Sign In" : "Sign In to Admin Console"}</span>
                      <span
                        aria-hidden="true"
                        className="grid h-8 w-8 place-items-center rounded-full bg-[#0866F5] text-white transition-all duration-500 group-hover/btn:rotate-45 group-hover/btn:bg-white group-hover/btn:text-[#0866F5]"
                      >
                        <ArrowUpRight className="h-4 w-4" />
                      </span>
                    </>
                  )}
                </button>
              </form>

              <div className="mt-6 border-t border-slate-200/70 pt-4 text-center text-xs text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  Secure admin session
                </span>
              </div>
        </div>
      </section>
      <footer className="relative z-10 pb-2 text-center text-xs text-slate-500">
        Job Setu &copy; 2026
      </footer>
    </main>
    </>
  );
}
