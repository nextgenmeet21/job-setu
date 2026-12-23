"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import {
  Bell,
  Mail,
  ShieldCheck,
  CheckCircle2,
  ArrowUpRight,
  Loader2,
  LockKeyhole,
} from "lucide-react";
import { JOB_CATEGORIES } from "@/data/home-data";
import { subscribeToJobAlerts } from "@/services/stats.service";
import { useSiteConfig } from "@/features/content/components/SiteConfigContext";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function JobAlertsBanner() {
  const { pages_copy } = useSiteConfig();
  const homeCopy = pages_copy.home;
  const [email, setEmail] = useState("");
  const [category, setCategory] = useState(JOB_CATEGORIES[0].title);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "info" | "error";
    text: string;
  } | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedEmail = email.trim();

    if (!trimmedEmail || !EMAIL_PATTERN.test(trimmedEmail)) {
      setValidationError("Please enter a valid email address.");
      setFeedback(null);
      return;
    }

    setValidationError(null);
    setIsSubmitting(true);
    setFeedback(null);

    const result = await subscribeToJobAlerts(trimmedEmail, category);

    if (result.ok) {
      setFeedback({ type: "success", text: result.message });
      setEmail("");
    } else if (result.status === "unconfigured") {
      setFeedback({ type: "info", text: result.message });
    } else {
      setFeedback({ type: "error", text: result.message });
    }

    setIsSubmitting(false);
  };

  return (
    <section id="job-alerts" className="bg-white py-12 sm:py-16">
      <div className="mx-auto max-w-[1640px] px-4 sm:px-8 lg:px-12">
        <div className="relative overflow-hidden rounded-3xl border border-blue-200/80 bg-gradient-to-br from-[#EFF7FF] via-white to-[#EFF7FF] p-6 shadow-[0_24px_60px_-32px_rgba(16,43,85,0.2)] sm:p-10 lg:p-14">
          <div
            aria-hidden="true"
            className="grid-bg pointer-events-none absolute inset-0 opacity-60"
          />
          <div className="relative grid items-center gap-8 lg:grid-cols-[0.6fr_1.15fr_1fr] lg:gap-10">
            {/* Notification Illustration */}
            <div className="flex items-center justify-center">
              <div className="relative flex h-40 w-40 items-center justify-center rounded-full bg-gradient-to-br from-blue-100 to-[#EFF7FF] sm:h-48 sm:w-48">
                <div className="relative flex h-24 w-32 items-center justify-center rounded-2xl border-4 border-[#102B55] bg-white shadow-md sm:h-28 sm:w-36">
                  <div className="flex h-14 w-16 items-center justify-center rounded-xl bg-[#0866F5] text-white">
                    <Mail className="h-8 w-8" aria-hidden="true" />
                  </div>
                </div>
                <div className="absolute -top-1 right-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FF8A00] text-white shadow-md">
                  <Bell className="h-6 w-6" aria-hidden="true" />
                </div>
                <div className="absolute bottom-2 left-2 flex h-9 w-9 items-center justify-center rounded-xl bg-[#12B76A] text-white shadow-sm">
                  <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                </div>
              </div>
            </div>

            {/* Content & Reassurance */}
            <div className="text-center lg:text-left">
              <div className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-1.5 text-xs font-bold text-[#0866F5] shadow-xs sm:text-sm">
                <Bell className="h-4 w-4" aria-hidden="true" />
                <span>Real-Time Email Job Alerts</span>
              </div>

              <h2 className="mt-4 font-display text-2xl font-extrabold tracking-tight text-[#102B55] sm:text-3xl lg:text-4xl">
                {homeCopy.alerts_heading}
              </h2>

              <p className="mt-3 text-sm font-medium leading-relaxed text-slate-600 sm:text-base">
                {homeCopy.alerts_subtitle}
              </p>

              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5 text-xs font-bold text-[#102B55] lg:justify-start">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5">
                  <ShieldCheck className="h-4 w-4 text-[#12B76A]" aria-hidden="true" />
                  100% Free
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5">
                  <LockKeyhole className="h-4 w-4 text-[#0866F5]" aria-hidden="true" />
                  No Spam • Unsubscribe Anytime
                </span>
              </div>
            </div>

            {/* Subscription Form */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
              <form onSubmit={handleSubmit} noValidate className="space-y-4">
                <div>
                  <label
                    htmlFor="alert-email"
                    className="mb-1.5 block text-xs font-bold text-[#102B55]"
                  >
                    Email Address
                  </label>
                  <div
                    className={`flex min-h-[44px] items-center gap-2.5 rounded-xl border bg-[#F5F7FA] px-3.5 py-2.5 focus-within:bg-white focus-within:ring-2 ${
                      validationError
                        ? "border-red-400 focus-within:border-red-500 focus-within:ring-red-100"
                        : "border-slate-200 focus-within:border-[#0866F5] focus-within:ring-[#0866F5]/15"
                    }`}
                  >
                    <Mail className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                    <input
                      id="alert-email"
                      type="email"
                      required
                      aria-invalid={Boolean(validationError)}
                      aria-describedby={validationError ? "alert-email-error" : undefined}
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (validationError) setValidationError(null);
                      }}
                      placeholder="e.g. candidate@example.com"
                      className="w-full min-w-0 bg-transparent text-sm font-medium text-[#102B55] outline-none placeholder:text-slate-400"
                    />
                  </div>
                  {validationError && (
                    <p
                      id="alert-email-error"
                      role="alert"
                      className="mt-1.5 text-xs font-semibold text-red-600"
                    >
                      {validationError}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="alert-category"
                    className="mb-1.5 block text-xs font-bold text-[#102B55]"
                  >
                    IT Job Category
                  </label>
                  <select
                    id="alert-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-[#F5F7FA] px-3.5 py-2.5 text-sm font-semibold text-[#102B55] outline-none focus:border-[#0866F5] focus:bg-white focus:ring-2 focus:ring-[#0866F5]/15"
                  >
                    {JOB_CATEGORIES.map((cat) => (
                      <option key={cat.id} value={cat.title}>
                        {cat.title}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="group/btn inline-flex h-12 w-full items-center justify-center gap-2.5 rounded-full bg-[#102B55] pr-2 pl-6 text-sm font-bold text-white shadow-sm transition-colors duration-300 hover:bg-[#0866F5] disabled:opacity-60"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>Subscribing...</span>
                    </>
                  ) : (
                    <>
                      <span>Subscribe to Job Alerts</span>
                      <span
                        aria-hidden="true"
                        className="grid h-8 w-8 place-items-center rounded-full bg-[#0866F5] text-white transition-all duration-500 group-hover/btn:rotate-45 group-hover/btn:bg-white group-hover/btn:text-[#0866F5]"
                      >
                        <ArrowUpRight className="h-4 w-4" />
                      </span>
                    </>
                  )}
                </button>

                <p className="text-center text-[11px] text-slate-500">
                  We respect your privacy under DPDP Act guidelines. Your email
                  is never shared with third parties.
                </p>

                {feedback && (
                  <div
                    role="status"
                    className={`rounded-xl px-3.5 py-2.5 text-xs font-semibold animate-fade-in ${
                      feedback.type === "success"
                        ? "bg-[#12B76A]/10 text-[#12B76A]"
                        : feedback.type === "info"
                          ? "bg-[#EFF7FF] text-[#102B55]"
                          : "bg-amber-50 text-[#FF8A00]"
                    }`}
                  >
                    <p>{feedback.text}</p>
                    {feedback.type === "info" && (
                      <Link
                        href="/login"
                        className="mt-1 inline-flex items-center gap-1 font-bold text-[#0866F5] hover:underline"
                      >
                        <span>Go to Create Free Account</span>
                        <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                      </Link>
                    )}
                  </div>
                )}
              </form>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
