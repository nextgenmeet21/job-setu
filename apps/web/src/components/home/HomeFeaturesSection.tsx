import Link from "next/link";
import {
  ArrowRight,
  BellRing,
  FileSpreadsheet,
  LockKeyhole,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";

const FEATURE_CARDS = [
  {
    title: "Eligibility Matching",
    description:
      "Compare your degree, specialisation, age on cutoff date, category relaxation, and experience against every drive automatically.",
    tag: "Personalized",
    icon: SlidersHorizontal,
  },
  {
    title: "Structured Notifications",
    description:
      "Clean post-wise vacancies, pay levels, selection steps, important dates, and direct official .gov.in & PDF links in one place.",
    tag: "Verified",
    icon: FileSpreadsheet,
  },
  {
    title: "Deadline Reminders",
    description:
      "Stay ahead with live closing countdowns and automated reminders for saved notifications before application windows shut.",
    tag: "On Time",
    icon: BellRing,
  },
  {
    title: "Private Resume Storage",
    description:
      "Keep your resume secure in private cloud storage with short-lived signed downloads and strict DPDP Act privacy protection.",
    tag: "Protected",
    icon: LockKeyhole,
  },
] as const;

export function HomeFeaturesSection() {
  return (
    <section id="features" className="bg-white py-14 sm:py-16">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-slate-200/80 bg-[#F8FAFC] px-4 py-1.5 text-xs font-bold text-[#2563EB] sm:text-sm">
              <ShieldCheck className="h-4 w-4 text-[#10B981]" aria-hidden="true" />
              <span>Built for Clarity &amp; Trust</span>
            </div>

            <h2 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-[#0B192C] sm:text-4xl">
              Platform Features
            </h2>

            <p className="mt-2.5 text-base font-medium leading-relaxed text-slate-600">
              Everything public-sector IT candidates need to evaluate eligibility quickly and apply safely on official portals.
            </p>
          </div>

          <Link
            href="/features"
            className="inline-flex h-11 items-center gap-2 rounded-full border border-slate-200/80 bg-white px-5 text-sm font-bold text-[#0B192C] transition-colors hover:border-[#2563EB] hover:bg-[#EFF6FF] hover:text-[#2563EB]"
          >
            <span>Explore All Features</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURE_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.title}
                className="group flex h-full flex-col justify-between rounded-2xl border border-slate-200/80 bg-[#F8FAFC]/70 p-6 transition-colors duration-200 hover:border-[#2563EB]/50 hover:bg-white"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-[#2563EB] transition-colors group-hover:bg-[#2563EB] group-hover:text-white">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="rounded-full bg-[#EFF6FF] px-2.5 py-0.5 text-[11px] font-bold text-[#2563EB]">
                      {card.tag}
                    </span>
                  </div>

                  <h3 className="mt-5 font-display text-lg font-extrabold text-[#0B192C]">
                    {card.title}
                  </h3>

                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {card.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
