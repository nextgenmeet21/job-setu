"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { CheckCircle2, Loader2, Mail } from "lucide-react";
import {
  BrandLogo,
  useSiteConfig,
} from "@/features/content/components/SiteConfigContext";
import { subscribeToJobAlerts } from "@/services/stats.service";

export function Footer() {
  const config = useSiteConfig();
  const [email, setEmail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const footerGroups = [
    {
      title: "Job Categories",
      links: [
        { label: "Software Developer", href: "/roles/software-developer" },
        { label: "IT Officer", href: "/roles/it-officer" },
        { label: "Cyber Security", href: "/roles/cyber-security" },
        { label: "AI, ML & Cloud", href: "/jobs?category=AI%2C%20ML%20%26%20Cloud" },
        { label: "All Categories", href: "/jobs" },
      ],
    },
    {
      title: "Organizations",
      links: [
        { label: "Central Government", href: "/organisation-types/central" },
        { label: "State Governments", href: "/organisation-types/state" },
        { label: "PSUs", href: "/organisation-types/psu" },
        { label: "Public Sector Banks", href: "/organisation-types/bank" },
      ],
    },
    {
      title: "Quick Links",
      links: [
        { label: "Latest Jobs", href: "/jobs" },
        { label: "Closing Soon", href: "/dashboard/alerts" },
        { label: "Features", href: "/features" },
        { label: "How It Works", href: "/how-it-works" },
      ],
    },
    {
      title: "Help & Legal",
      links: [
        { label: "About Us", href: "/about" },
        { label: "Contact Us", href: "/contact" },
        { label: "Disclaimer", href: "/disclaimer" },
        { label: "Privacy Policy", href: "/privacy" },
        { label: "Terms of Service", href: "/terms" },
      ],
    },
  ];

  const handleSubscribe = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) {
      setFeedback({ type: "err", text: "Please enter a valid email address." });
      return;
    }

    setIsSubmitting(true);
    setFeedback(null);
    const result = await subscribeToJobAlerts(trimmed, "All Categories");
    setIsSubmitting(false);

    if (result.ok) {
      setEmail("");
      setFeedback({ type: "ok", text: result.message });
    } else {
      setFeedback({ type: "err", text: result.message });
    }
  };

  return (
    <footer
      id="footer"
      className="relative overflow-hidden bg-white text-[#0B192C]"
    >
      {/* Top 3-Segment Accent Hairline */}
      <div aria-hidden="true" className="grid h-[4px] w-full grid-cols-3">
        <span className="bg-[#F97316]" />
        <span className="bg-[#2563EB]" />
        <span className="bg-[#10B981]" />
      </div>

      <div className="mx-auto max-w-[1680px] px-4 pt-10 pb-8 sm:px-8 lg:px-12">
        {/* Email Alerts Strip */}
        <div className="rounded-2xl bg-[#F3F6FA] px-5 py-5 sm:px-7 sm:py-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="font-display text-lg font-extrabold tracking-tight text-[#0B192C] sm:text-xl">
                New government IT jobs, in your inbox
              </h2>
              <p className="mt-0.5 text-sm font-medium text-slate-500">
                Get job alerts and closing-date reminders.
              </p>
            </div>

            <form
              onSubmit={(e) => void handleSubscribe(e)}
              className="flex w-full flex-col gap-2.5 sm:flex-row sm:items-center lg:w-auto"
            >
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Your email address"
                aria-label="Email address for job alerts"
                className="h-11 w-full rounded-full border border-slate-300/90 bg-white px-5 text-sm font-medium text-[#0B192C] outline-none transition placeholder:text-slate-400 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 sm:w-72"
              />
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full bg-[#0B192C] px-6 text-sm font-bold text-white transition-colors hover:bg-[#2563EB] disabled:cursor-not-allowed disabled:opacity-70"
              >
                {isSubmitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : null}
                <span>Get alerts</span>
              </button>
            </form>
          </div>

          {feedback && (
            <p
              role={feedback.type === "err" ? "alert" : "status"}
              className={`mt-3 flex items-center gap-1.5 text-xs font-semibold ${
                feedback.type === "ok" ? "text-[#10B981]" : "text-rose-600"
              }`}
            >
              {feedback.type === "ok" && (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>{feedback.text}</span>
            </p>
          )}
        </div>

        {/* Main Footer Grid */}
        <div className="mt-12 grid grid-cols-2 gap-x-8 gap-y-10 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-[1.55fr_1fr_1fr_1fr_1fr]">
          {/* Brand Column */}
          <div className="col-span-2 md:col-span-4 lg:col-span-1">
            <Link
              href="/"
              aria-label={`${config.site_name} Home`}
              className="inline-flex shrink-0 items-center"
            >
              <BrandLogo
                width={240}
                height={80}
                className="h-16 w-auto max-w-full object-contain object-left sm:h-[72px]"
              />
            </Link>

            <p className="mt-3 max-w-xs text-sm font-medium leading-relaxed text-slate-600">
              {config.tagline ||
                "Indian government IT jobs, with direct links to official sources."}
            </p>

            <a
              href={`mailto:${config.support_email}`}
              className="mt-5 inline-flex h-10 items-center gap-2 rounded-full border border-slate-200 bg-white px-4 text-sm font-semibold text-[#0B192C] transition-colors hover:border-[#2563EB] hover:bg-[#EFF6FF] hover:text-[#2563EB]"
            >
              <Mail className="h-4 w-4 shrink-0 text-slate-600" aria-hidden="true" />
              <span>{config.support_email}</span>
            </a>
          </div>

          {/* Link Columns */}
          {footerGroups.map((group) => (
            <div key={group.title}>
              <h3 className="font-display text-sm font-extrabold text-[#0B192C]">
                {group.title}
              </h3>

              <ul className="mt-4 space-y-3">
                {group.links.map((link) => (
                  <li key={link.label}>
                    <Link
                      href={link.href}
                      className="text-sm font-medium text-slate-600 transition-colors hover:text-[#2563EB]"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Bottom Disclaimer & Copyright */}
        <div
          id="disclaimer"
          className="mt-12 flex flex-col justify-between gap-4 border-t border-slate-200/90 pt-6 text-xs leading-relaxed text-slate-600 md:flex-row md:items-center"
        >
          <p className="max-w-3xl">
            <strong className="font-bold text-[#0B192C]">Disclaimer:</strong>{" "}
            {config.disclaimer_text ||
              "Job Setu is an independent platform and is not affiliated with any government department. Always verify recruitment notices on the hiring organisation's official portal."}
          </p>

          <p className="shrink-0 font-bold text-[#0B192C]">
            © 2026 {config.site_name}. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}
