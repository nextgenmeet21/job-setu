
"use client";

import {
  Search,
  ClipboardCheck,
  ExternalLink,
  Bell,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";

const steps = [
  {
    number: "1",
    title: "Discover Jobs",
    description:
      "Browse the latest government IT job openings from verified official sources.",
    icon: Search,
    iconColor: "text-blue-600",
    iconBackground: "bg-blue-100/80",
    accent: "border-b-blue-500",
  },
  {
    number: "2",
    title: "Check Eligibility",
    description:
      "Read the detailed notification, eligibility criteria, important dates and other details.",
    icon: ClipboardCheck,
    iconColor: "text-green-600",
    iconBackground: "bg-green-100/80",
    accent: "border-b-green-500",
  },
  {
    number: "3",
    title: "Apply on Official Website",
    description:
      "Proceed to the official recruitment website and complete your application.",
    icon: ExternalLink,
    iconColor: "text-orange-500",
    iconBackground: "bg-orange-100/80",
    accent: "border-b-orange-500",
  },
  {
    number: "4",
    title: "Stay Updated",
    description:
      "Get the latest job updates, application reminders and result notifications.",
    icon: Bell,
    iconColor: "text-purple-600",
    iconBackground: "bg-purple-100/80",
    accent: "border-b-purple-600",
  },
];

export function HowItWorksSection() {
  return (
    <section
      id="how-it-works"
      className="relative isolate overflow-hidden bg-white py-14 sm:py-16 lg:py-20"
    >
      {/* Soft Blue Background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,_#e4f2ff_0%,_#ffffff_58%)]"
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-48 bg-gradient-to-t from-[#dceeff] to-transparent"
      />

      <div className="mx-auto max-w-[1800px] px-4 sm:px-8 lg:px-16">

        {/* Section Header */}
        <div className="mx-auto mb-10 max-w-5xl text-center sm:mb-12">

          <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-blue-100 px-5 py-2 text-sm font-bold text-blue-700">
            <ShieldCheck className="h-5 w-5" />
            Simple &amp; Transparent Process
          </div>

          <h2 className="text-2xl font-extrabold tracking-tight text-[#102f57] sm:text-4xl lg:text-[52px]">
            How Job Setu Works

            <span className="mx-auto mt-2 block h-1.5 w-32 sm:w-40 rounded-full bg-[#f59e0b]" />
          </h2>

          <p className="mt-4 text-base font-medium leading-relaxed text-[#405873] sm:text-lg lg:text-xl">
            Find, explore and apply for government IT jobs in a few simple steps.
          </p>
        </div>

        {/* Four Step Cards */}
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4 lg:gap-7">

          {steps.map((step, index) => {
            const StepIcon = step.icon;

            return (
              <div
                key={step.number}
                className={`group relative flex min-h-[240px] sm:min-h-[250px] flex-col items-center justify-center rounded-[26px] border border-[#e5edf7] border-b-4 ${step.accent} bg-white/90 px-4 py-7 text-center shadow-[0_5px_18px_rgba(30,80,130,0.06)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_12px_28px_rgba(30,80,130,0.12)] sm:px-6`}
              >
                {/* Number Badge */}
                <div className="absolute left-5 sm:left-7 top-4 sm:top-5 flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-full bg-[#0875e8] text-base sm:text-lg font-extrabold text-white shadow-md ring-4 ring-white">
                  {step.number}
                </div>

                {/* Icon Circle */}
                <div
                  className={`mb-4 flex h-24 w-24 items-center justify-center rounded-full ${step.iconBackground} transition-transform duration-300 group-hover:scale-105`}
                >
                  <StepIcon
                    className={`h-12 w-12 ${step.iconColor}`}
                    strokeWidth={1.9}
                    aria-hidden="true"
                  />
                </div>

                {/* Step Title */}
                <h3 className="mb-3 text-xl font-extrabold leading-snug tracking-tight text-[#102f57] sm:text-2xl">
                  {step.title}
                </h3>

                {/* Step Description */}
                <p className="max-w-[330px] text-sm font-medium leading-relaxed text-[#344b68] sm:text-base">
                  {step.description}
                </p>

                {/* Arrow Connector */}
                {index !== steps.length - 1 && (
                  <div
                    aria-hidden="true"
                    className="absolute -right-[25px] top-1/2 z-20 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border-[3px] border-blue-100 bg-white text-[#1555a0] shadow-md lg:flex"
                  >
                    <ArrowRight className="h-6 w-6" />
                  </div>
                )}
              </div>
            );
          })}

        </div>
      </div>
    </section>
  );
}
