"use client";

import {
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Loader2,
  Mail,
  Pencil,
  RotateCcw,
  ShieldCheck,
  X,
} from "lucide-react";
import {
  AuthApiError,
  requestEmailOtp,
  verifyEmailOtp,
  type VerifyOtpResult,
} from "@/features/auth/services/auth.service";

export interface OtpModalProps {
  isOpen: boolean;
  email: string;
  initialCooldownSeconds?: number;
  infoNotice?: string | null;
  onClose: () => void;
  onSuccess: (result: VerifyOtpResult) => void;
}

const OTP_LENGTH = 6;

export function OtpModal({
  isOpen,
  email,
  initialCooldownSeconds = 60,
  infoNotice,
  onClose,
  onSuccess,
}: OtpModalProps) {
  const [digits, setDigits] = useState<string[]>(() =>
    Array(OTP_LENGTH).fill(""),
  );
  const [cooldown, setCooldown] = useState(initialCooldownSeconds);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    infoNotice ?? null,
  );

  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  // Focus first digit when modal opens
  useEffect(() => {
    if (!isOpen) return;

    const focusTimer = setTimeout(() => {
      inputRefs.current[0]?.focus();
    }, 60);

    return () => clearTimeout(focusTimer);
  }, [isOpen]);

  // Countdown timer for 60s resend cooldown
  useEffect(() => {
    if (!isOpen || cooldown <= 0) return;

    const timer = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);

    return () => clearInterval(timer);
  }, [isOpen, cooldown]);

  // Close on Escape when idle
  useEffect(() => {
    if (!isOpen) return;

    const handleEsc = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape" && !isVerifying && !isResending) {
        onClose();
      }
    };

    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [isOpen, isVerifying, isResending, onClose]);

  if (!isOpen) {
    return null;
  }

  const otpCode = digits.join("");
  const isComplete = otpCode.length === OTP_LENGTH && /^\d{6}$/.test(otpCode);

  const submitVerification = async (codeToVerify: string) => {
    if (isVerifying) return;
    if (!/^\d{6}$/.test(codeToVerify)) {
      setErrorMessage("Please enter all 6 numeric digits from your email.");
      return;
    }

    setIsVerifying(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const result = await verifyEmailOtp({
        email,
        otp: codeToVerify,
      });
      onSuccess(result);
    } catch (error: unknown) {
      if (error instanceof AuthApiError) {
        const detail = error.fieldErrors[0]?.message || error.message;
        setErrorMessage(detail);
        if (
          error.message.toLowerCase().includes("invalidated") ||
          error.message.toLowerCase().includes("max")
        ) {
          setDigits(Array(OTP_LENGTH).fill(""));
          inputRefs.current[0]?.focus();
        }
      } else {
        setErrorMessage("Unable to verify code right now. Please try again.");
      }
    } finally {
      setIsVerifying(false);
    }
  };

  const handleDigitChange = (index: number, rawValue: string) => {
    const clean = rawValue.replace(/\D/g, "");
    if (!clean) {
      setDigits((prev) => {
        const next = [...prev];
        next[index] = "";
        return next;
      });
      return;
    }

    if (clean.length > 1) {
      const nextDigits = Array(OTP_LENGTH).fill("");
      for (let i = 0; i < Math.min(clean.length, OTP_LENGTH); i++) {
        nextDigits[i] = clean[i];
      }
      setDigits(nextDigits);
      setErrorMessage(null);
      const nextFocus = Math.min(clean.length, OTP_LENGTH - 1);
      inputRefs.current[nextFocus]?.focus();
      if (clean.length >= OTP_LENGTH) {
        void submitVerification(nextDigits.join(""));
      }
      return;
    }

    const nextDigits = [...digits];
    nextDigits[index] = clean;
    setDigits(nextDigits);
    setErrorMessage(null);

    if (index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !digits[index] && index > 0) {
      e.preventDefault();
      const nextDigits = [...digits];
      nextDigits[index - 1] = "";
      setDigits(nextDigits);
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowLeft" && index > 0) {
      e.preventDefault();
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < OTP_LENGTH - 1) {
      e.preventDefault();
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, OTP_LENGTH);
    if (!pasted) return;

    const nextDigits = Array(OTP_LENGTH).fill("");
    for (let i = 0; i < pasted.length; i++) {
      nextDigits[i] = pasted[i];
    }
    setDigits(nextDigits);
    setErrorMessage(null);

    const focusIdx = Math.min(pasted.length, OTP_LENGTH - 1);
    inputRefs.current[focusIdx]?.focus();

    if (pasted.length === OTP_LENGTH) {
      void submitVerification(nextDigits.join(""));
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || isResending || isVerifying) return;

    setIsResending(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const res = await requestEmailOtp(email);
      setDigits(Array(OTP_LENGTH).fill(""));
      setCooldown(60);
      setStatusMessage(res.message);
      inputRefs.current[0]?.focus();
    } catch (error: unknown) {
      if (error instanceof AuthApiError) {
        setErrorMessage(error.fieldErrors[0]?.message || error.message);
        if (error.retryAfterSeconds) {
          setCooldown(error.retryAfterSeconds);
        }
      } else {
        setErrorMessage("Could not resend OTP right now. Please try again.");
      }
    } finally {
      setIsResending(false);
    }
  };

  const handleFormSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void submitVerification(otpCode);
  };

  const formatCountdown = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#102B55]/55 p-3 backdrop-blur-xs animate-fade-in sm:p-4"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isVerifying && !isResending) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="otp-modal-title"
        aria-describedby="otp-modal-desc"
        className="relative max-h-[calc(100dvh-1.5rem)] w-full max-w-[460px] overflow-y-auto rounded-3xl border border-blue-200/80 bg-white shadow-[0_32px_80px_-24px_rgba(16,43,85,0.48)]"
      >
        {/* Indian Civic Tricolour Top Hairline */}
        <div
          aria-hidden="true"
          className="h-1 w-full bg-gradient-to-r from-[#FF8A00] via-slate-100 to-[#12B76A]"
        />

        {/* Soft Blue Theme Header Band */}
        <div className="relative overflow-hidden border-b border-blue-100 bg-gradient-to-b from-[#EFF7FF] via-[#F6FAFF] to-white px-4 pt-6 pb-5 sm:px-7 sm:pt-7">
          <div
            aria-hidden="true"
            className="grid-bg pointer-events-none absolute inset-0 opacity-65"
          />

          {/* Close Button */}
          <button
            type="button"
            onClick={onClose}
            disabled={isVerifying || isResending}
            aria-label="Close OTP verification modal"
            className="absolute top-3.5 right-3.5 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-200/80 bg-white/90 text-[#102B55] shadow-xs transition-colors hover:border-[#0866F5]/40 hover:bg-[#EFF7FF] hover:text-[#0866F5] disabled:opacity-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>

          <div className="relative flex flex-col items-center text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#0866F5]/20 bg-white px-3.5 py-1 text-[11px] font-bold text-[#0866F5] shadow-xs sm:text-xs">
              <span className="h-2 w-2 rounded-full bg-[#12B76A]" />
              <span>Secure Email Verification</span>
            </div>

            <div className="mt-4 flex h-13 w-13 items-center justify-center rounded-2xl bg-[#102B55] text-white shadow-sm">
              <Mail className="h-6 w-6 text-[#60A5FA]" aria-hidden="true" />
            </div>

            <h2
              id="otp-modal-title"
              className="mt-3.5 font-display text-xl font-extrabold tracking-tight text-[#102B55] sm:text-2xl"
            >
              Enter Verification{" "}
              <span className="relative inline-block text-[#0866F5]">
                Code
                <span
                  aria-hidden="true"
                  className="absolute -bottom-1 left-0 h-[3px] w-full rounded-full bg-[#FF8A00]"
                />
              </span>
            </h2>

            <p
              id="otp-modal-desc"
              className="mt-2.5 text-xs font-medium text-slate-600 sm:text-sm"
            >
              We&apos;ve sent a 6-digit verification code to
            </p>

            {/* Email Chip — prevents awkward mid-word wrapping */}
            <div className="mt-2.5 inline-flex max-w-full items-center gap-2 rounded-full border border-blue-200/90 bg-white py-1 pr-2 pl-3.5 shadow-xs">
              <span className="truncate text-xs font-bold text-[#102B55] sm:text-sm">
                {email}
              </span>
              <button
                type="button"
                onClick={onClose}
                disabled={isVerifying || isResending}
                className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#EFF7FF] px-2.5 py-1 text-[11px] font-bold text-[#0866F5] transition-colors hover:bg-[#0866F5] hover:text-white disabled:opacity-50"
              >
                <Pencil className="h-3 w-3" aria-hidden="true" />
                <span>Edit</span>
              </button>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="px-4 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-7 sm:pt-6 sm:pb-7">
          <form onSubmit={handleFormSubmit}>
            <fieldset disabled={isVerifying}>
              <legend className="sr-only">6-digit verification code</legend>

              <div className="grid grid-cols-6 gap-1.5 sm:gap-2.5">
                {digits.map((digit, index) => (
                  <input
                    key={index}
                    ref={(el) => {
                      inputRefs.current[index] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={index === 0 ? 6 : 1}
                    autoComplete={index === 0 ? "one-time-code" : "off"}
                    aria-label={`Digit ${index + 1} of 6`}
                    value={digit}
                    onChange={(e) => handleDigitChange(index, e.target.value)}
                    onKeyDown={(e) => handleKeyDown(index, e)}
                    onPaste={handlePaste}
                    className={`h-12 w-full rounded-xl border text-center font-mono text-lg font-extrabold text-[#102B55] outline-none transition-all duration-150 sm:h-14 sm:rounded-2xl sm:text-2xl ${
                      errorMessage
                        ? "border-red-400 bg-red-50/40 focus:border-red-500 focus:ring-2 focus:ring-red-100"
                        : digit
                          ? "border-[#0866F5] bg-[#EFF7FF]/70 shadow-xs focus:ring-2 focus:ring-[#0866F5]/20"
                          : "border-slate-200 bg-[#F5F7FA] focus:border-[#0866F5] focus:bg-white focus:ring-2 focus:ring-[#0866F5]/20"
                    }`}
                  />
                ))}
              </div>
            </fieldset>

            {/* Status or Error Message */}
            {errorMessage && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700"
              >
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
                <span>{errorMessage}</span>
              </div>
            )}

            {statusMessage && !errorMessage && (
              <div
                role="status"
                className="mt-4 flex items-start gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/85 px-3.5 py-2.5 text-xs font-semibold text-emerald-800"
              >
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#12B76A]"
                  aria-hidden="true"
                />
                <span>{statusMessage}</span>
              </div>
            )}

            {/* Signature Job Setu Pill CTA */}
            <button
              type="submit"
              disabled={!isComplete || isVerifying}
              className="group/btn mt-5 flex h-12 w-full items-center justify-between gap-2.5 rounded-full bg-[#102B55] pr-2 pl-6 text-sm font-bold text-white shadow-[0_14px_28px_-14px_rgba(16,43,85,0.55)] transition-colors duration-300 hover:bg-[#0866F5] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 disabled:shadow-none sm:text-base"
            >
              <span className="flex-1 text-center">
                {isVerifying ? "Verifying Code..." : "Verify & Continue"}
              </span>

              <span
                aria-hidden="true"
                className={`grid h-8 w-8 shrink-0 place-items-center rounded-full transition-all duration-500 ${
                  !isComplete || isVerifying
                    ? "bg-slate-300 text-slate-500"
                    : "bg-[#0866F5] text-white group-hover/btn:rotate-45 group-hover/btn:bg-white group-hover/btn:text-[#0866F5]"
                }`}
              >
                {isVerifying ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ArrowUpRight className="h-4 w-4" />
                )}
              </span>
            </button>
          </form>

          {/* Resend Cooldown & Security Footer */}
          <div className="mt-5 flex flex-col items-center gap-3 border-t border-slate-100 pt-4 text-center">
            <div className="inline-flex flex-wrap items-center justify-center gap-2 text-xs text-slate-600">
              <span>Didn&apos;t receive the code?</span>
              {cooldown > 0 ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#F5F7FA] px-2.5 py-1 font-mono text-[11px] font-bold text-[#102B55]">
                  <Clock className="h-3 w-3 text-[#FF8A00]" aria-hidden="true" />
                  Resend in {formatCountdown(cooldown)}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleResend()}
                  disabled={isResending || isVerifying}
                  className="inline-flex items-center gap-1 rounded-full bg-[#EFF7FF] px-3 py-1 font-bold text-[#0866F5] transition-colors hover:bg-[#0866F5] hover:text-white disabled:opacity-50"
                >
                  {isResending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>Resend OTP</span>
                </button>
              )}
            </div>

            <p className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
              <ShieldCheck
                className="h-3.5 w-3.5 shrink-0 text-[#12B76A]"
                aria-hidden="true"
              />
              <span>Code expires in 10 minutes • Maximum 5 attempts</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
