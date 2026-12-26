import Link from "next/link";
import {
  ArrowRight,
  Bell,
  Compass,
  SlidersHorizontal,
  UserPlus,
} from "lucide-react";

const THREE_STEPS = [
  {
    number: "01",
    title: "Create Profile",
    description:
      "Sign in once with Email OTP or Google, add your degree, category, domicile state, and upload your resume privately.",
    hint: "Takes under 3 minutes",
    icon: UserPlus,
  },
  {
    number: "02",
    title: "Get Matched Jobs",
    description:
      "See verified Central, State, PSU, and Public Sector Bank IT jobs filtered to your exact age and education eligibility.",
    hint: "Automated eligibility checks",
    icon: SlidersHorizontal,
  },
  {
    number: "03",
    title: "Never Miss a Deadline",
    description:
      "Bookmark important drives, receive closing reminders before dates expire, and apply safely on official .gov.in portals.",
    hint: "Direct official portals only",
    icon: Bell,
  },
] as const;

export function HomeHowItWorksSection() {
  return (
    <section
      id="how-it-works"
      className="border-y border-slate-200/80 bg-[#F8FAFC] py-14 sm:py-16"
    >
      <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-slate-200/80 bg-white px-4 py-1.5 text-xs font-bold text-[#2563EB] sm:text-sm">
              <Compass className="h-4 w-4" aria-hidden="true" />
              <span>3-Step Workflow</span>
            </div>

            <h2 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-[#0B192C] sm:text-4xl">
              How It Works
            </h2>

            <p className="mt-2.5 text-base font-medium leading-relaxed text-slate-600">
              Go from profile setup to verified government IT applications without sifting through cluttered PDFs.
            </p>
          </div>

          <Link
            href="/how-it-works"
            className="inline-flex h-11 items-center gap-2 rounded-full border border-slate-200/80 bg-white px-5 text-sm font-bold text-[#0B192C] transition-colors hover:border-[#2563EB] hover:bg-[#EFF6FF] hover:text-[#2563EB]"
          >
            <span>Detailed Guide</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {/* 3-Step Horizontal Flow */}
        <div className="relative mt-10">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-6 right-[16%] left-[16%] hidden h-0.5 bg-gradient-to-r from-[#2563EB]/30 via-[#2563EB] to-[#10B981]/60 lg:block"
          />

          <div className="relative grid grid-cols-1 gap-6 lg:grid-cols-3">
            {THREE_STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <div key={step.number} className="flex flex-col lg:items-center">
                  <div className="relative z-10 flex h-12 w-12 items-center justify-center rounded-full border-4 border-[#F8FAFC] bg-[#2563EB] font-mono text-sm font-extrabold text-white">
                    {step.number}
                  </div>

                  <div className="mt-4 flex h-full w-full flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-6 transition-colors duration-200 hover:border-[#2563EB]/50">
                    <div>
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#2563EB]">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </div>

                      <h3 className="mt-4 font-display text-lg font-extrabold text-[#0B192C]">
                        {step.title}
                      </h3>

                      <p className="mt-2 text-sm leading-relaxed text-slate-600">
                        {step.description}
                      </p>
                    </div>

                    <p className="mt-4 border-t border-slate-100 pt-3 text-xs font-bold text-[#10B981]">
                      {step.hint}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
