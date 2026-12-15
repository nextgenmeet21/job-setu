import {
  Search,
  ClipboardCheck,
  ExternalLink,
  Bell,
  Compass,
} from "lucide-react";
import { HOW_IT_WORKS_STEPS } from "@/data/home-data";

const stepIcons = {
  Search,
  ClipboardCheck,
  ExternalLink,
  Bell,
} as const;

export function HowItWorksSection() {
  return (
    <section
      id="how-it-works"
      className="border-y border-slate-200/80 bg-[#F5F7FA] py-12 sm:py-16"
    >
      <div className="mx-auto max-w-[1640px] px-4 sm:px-8 lg:px-12">
        {/* Section Header */}
        <div className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-1.5 text-xs font-bold text-[#0866F5] shadow-xs sm:text-sm">
            <Compass className="h-4 w-4" aria-hidden="true" />
            <span>Simple 4-Step Process</span>
          </div>

          <h2 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-[#102B55] sm:text-4xl">
            How Job Setu Works
          </h2>

          <p className="mt-3 text-base font-medium leading-relaxed text-slate-600 sm:text-lg">
            From discovering verified openings to applying safely on official
            government recruitment portals.
          </p>
        </div>

        {/* Desktop Horizontal Connected Stepper & Mobile Vertical Connected Stepper */}
        <div className="relative mt-12">
          {/* Desktop Horizontal Track Line */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-[12%] left-[12%] top-7 hidden h-0.5 bg-gradient-to-r from-[#0866F5]/30 via-[#0866F5] to-[#12B76A]/60 lg:block"
          />

          <div className="relative grid grid-cols-1 gap-6 lg:grid-cols-4 lg:gap-6">
            {HOW_IT_WORKS_STEPS.map((step, index) => {
              const StepIcon = stepIcons[step.icon] ?? Search;

              return (
                <div
                  key={step.number}
                  className="relative flex flex-col lg:items-center"
                >
                  {/* Vertical Mobile Track Line */}
                  {index < HOW_IT_WORKS_STEPS.length - 1 && (
                    <div
                      aria-hidden="true"
                      className="absolute top-14 bottom-[-24px] left-7 w-0.5 bg-blue-200 lg:hidden"
                    />
                  )}

                  {/* Stepper Node */}
                  <div className="flex items-center gap-4 lg:flex-col lg:gap-0">
                    <div className="relative z-10 flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-4 border-[#F5F7FA] bg-[#0866F5] font-mono text-base font-extrabold text-white shadow-md">
                      {step.number}
                    </div>
                  </div>

                  {/* Step Card */}
                  <div className="group mt-4 ml-10 flex h-full flex-col justify-between rounded-3xl border border-slate-200/90 bg-white p-6 shadow-[0_8px_28px_-18px_rgba(16,43,85,0.2)] transition-all duration-300 hover:-translate-y-1 hover:border-[#0866F5]/50 hover:shadow-[0_24px_48px_-28px_rgba(8,102,245,0.28)] lg:ml-0 lg:mt-6 lg:w-full">
                    <div>
                      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EFF7FF] text-[#0866F5] transition-colors duration-300 group-hover:bg-[#0866F5] group-hover:text-white">
                        <StepIcon className="h-5 w-5" aria-hidden="true" />
                      </div>

                      <h3 className="mt-4 font-display text-lg font-extrabold text-[#102B55]">
                        {step.title}
                      </h3>

                      <p className="mt-2 text-sm leading-relaxed text-slate-600">
                        {step.description}
                      </p>
                    </div>

                    <p className="mt-4 border-t border-slate-100 pt-3.5 text-xs font-semibold text-[#12B76A]">
                      {step.details}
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
