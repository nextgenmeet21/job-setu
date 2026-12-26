"use client";

import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  Compass,
  ShieldCheck,
  CheckCircle2,
  LockKeyhole,
  UserPlus,
} from "lucide-react";
import { useSiteConfig } from "@/features/content/components/SiteConfigContext";
import { useVerifiedCandidate } from "@/features/auth/hooks/useVerifiedCandidate";

export function CtaSection() {
  const { pages_copy } = useSiteConfig();
  const { authUser, portalHref } = useVerifiedCandidate();
  const homeCopy = pages_copy.home;
  return (
    <section
      id="create-account"
      className="relative overflow-hidden bg-gradient-to-b from-white via-[#F6FAFF] to-[#EFF6FF] py-12 sm:py-16"
    >
      <div className="mx-auto max-w-[1640px] px-4 sm:px-8 lg:px-12">
        <div className="relative overflow-hidden rounded-3xl border border-blue-200/90 bg-white p-7 shadow-[0_28px_65px_-30px_rgba(11,25,44,0.2)] sm:p-10 lg:p-14">
          {/* Subtle Architectural Grid & Soft Blue Ambient Corner */}
          <div
            aria-hidden="true"
            className="grid-bg pointer-events-none absolute inset-0 opacity-60"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-[#2563EB]/10 blur-3xl"
          />

          <div className="relative grid items-center gap-10 lg:grid-cols-[1.15fr_0.85fr] lg:gap-12">
            {/* Left Content */}
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-[#2563EB]/20 bg-[#EFF6FF] px-4 py-1.5 text-xs font-bold text-[#2563EB] sm:text-sm">
                <UserPlus className="h-4 w-4" aria-hidden="true" />
                <span>Start Your Public Sector Tech Journey</span>
              </span>

              <h2 className="mt-4 font-display text-3xl font-extrabold leading-[1.12] tracking-[-0.03em] text-[#0B192C] sm:text-4xl lg:text-[46px]">
                {homeCopy.cta_heading}
              </h2>

              <p className="mt-5 max-w-2xl text-base font-medium leading-relaxed text-slate-600 sm:text-lg">
                {homeCopy.cta_subtitle}
              </p>

              {/* NGT-Style Pill CTAs Matching Hero & Navbar */}
              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link
                  href={portalHref}
                  className="group/btn inline-flex h-12.5 items-center justify-center gap-2.5 rounded-full bg-[#2563EB] px-7 text-sm font-bold text-white shadow-[0_12px_26px_-8px_rgba(37,99,235,0.5)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#1D4ED8] hover:shadow-[0_16px_30px_-8px_rgba(37,99,235,0.55)] active:translate-y-0 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 sm:text-base"
                >
                  <span>
                    {authUser
                      ? authUser.onboarding_completed_at
                        ? "Dashboard"
                        : "Continue Setup"
                      : "Get Started"}
                  </span>
                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-200 group-hover/btn:translate-x-0.5"
                    strokeWidth={2.3}
                    aria-hidden="true"
                  />
                </Link>

                <a
                  href="#latest-jobs"
                  className="inline-flex h-13 items-center justify-center gap-2 rounded-full border border-[#D4E4FA] bg-white px-7 text-sm font-bold text-[#0B192C] shadow-xs transition-all duration-300 hover:-translate-y-0.5 hover:border-[#2563EB] hover:bg-[#EFF6FF] hover:text-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 sm:text-base"
                >
                  <Compass className="h-4 w-4" aria-hidden="true" />
                  <span>Explore All Jobs</span>
                </a>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2.5 border-t border-slate-200/80 pt-6 text-xs font-bold text-[#0B192C] sm:text-sm">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-[#047857]" aria-hidden="true" />
                  100% Free Forever
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-[#2563EB]" aria-hidden="true" />
                  Official Portal Links
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <LockKeyhole className="h-4 w-4 text-[#C2410C]" aria-hidden="true" />
                  DPDP Privacy Protected
                </span>
              </div>
            </div>

            {/* Right Illustration */}
            <div className="mx-auto w-full max-w-[460px]">
              <div className="overflow-hidden rounded-3xl border border-blue-100 bg-gradient-to-br from-[#EFF6FF] via-white to-[#E6F1FF] p-5 shadow-xs">
                <Image
                  src="/job-career-illustration.png"
                  alt="Candidate profile and government IT career discovery illustration"
                  width={600}
                  height={500}
                  className="h-auto w-full object-contain transition-transform duration-500 hover:scale-[1.02]"
                  sizes="(max-width: 1024px) 90vw, 460px"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
