import {
  ShieldCheck,
  SlidersHorizontal,
  Clock,
  BookOpenCheck,
  UserCheck,
  HeartHandshake,
  ArrowUpRight,
} from "lucide-react";
import Link from "next/link";
import { WHY_CHOOSE_ITEMS } from "@/data/home-data";

const benefitIcons = {
  ShieldCheck,
  SlidersHorizontal,
  Clock,
  BookOpenCheck,
  UserCheck,
  HeartHandshake,
} as const;

export function WhyChooseSection() {
  return (
    <section
      id="why-choose"
      className="relative overflow-hidden bg-gradient-to-b from-white via-[#F8FBFF] to-[#EFF7FF]/70 py-12 sm:py-16"
    >
      <div
        aria-hidden="true"
        className="grid-bg pointer-events-none absolute inset-0 opacity-65"
      />

      <div className="relative mx-auto max-w-[1640px] px-4 sm:px-8 lg:px-12">
        {/* Split Editorial Header */}
        <div className="grid gap-8 lg:grid-cols-2 lg:items-end lg:gap-16">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-1.5 text-xs font-bold text-[#0866F5] shadow-xs sm:text-sm">
              <ShieldCheck className="h-4 w-4 text-[#12B76A]" aria-hidden="true" />
              <span>Why Job Setu</span>
            </div>

            <h2 className="mt-4 font-display text-3xl leading-[1.12] font-extrabold tracking-[-0.03em] text-balance text-[#102B55] sm:text-4xl lg:text-[2.6rem]">
              Why Choose{" "}
              <span className="text-[#0866F5]">Job Setu</span>
            </h2>
          </div>

          <div className="flex flex-col items-start gap-4 lg:items-end lg:text-right">
            <p className="max-w-xl text-base font-medium leading-relaxed text-slate-600 text-pretty md:text-[1.0625rem]">
              Designed for clarity, verified official sources, and accurate
              eligibility matching across India&apos;s public sector IT roles.
            </p>

            <Link
              href="/login"
              className="group/btn inline-flex h-11 items-center gap-2.5 rounded-full bg-[#102B55] pr-1.5 pl-5 text-sm font-bold text-white transition-colors duration-300 hover:bg-[#0866F5]"
            >
              <span>Create Free Profile</span>
              <span
                aria-hidden="true"
                className="grid h-8 w-8 place-items-center rounded-full bg-[#0866F5] text-white transition-all duration-500 group-hover/btn:rotate-45 group-hover/btn:bg-white group-hover/btn:text-[#0866F5]"
              >
                <ArrowUpRight className="h-4 w-4" />
              </span>
            </Link>
          </div>
        </div>

        {/* 6 Crisp Elevated Cards */}
        <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {WHY_CHOOSE_ITEMS.map((item, idx) => {
            const Icon = benefitIcons[item.icon] ?? ShieldCheck;

            return (
              <div
                key={item.title}
                className="group flex h-full flex-col justify-between rounded-3xl border border-slate-200/90 bg-white p-7 shadow-[0_8px_28px_-18px_rgba(16,43,85,0.2)] transition-all duration-300 hover:-translate-y-1 hover:border-[#0866F5]/50 hover:shadow-[0_24px_50px_-28px_rgba(8,102,245,0.28)]"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#EFF7FF] text-[#0866F5] transition-colors duration-300 group-hover:bg-[#0866F5] group-hover:text-white">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="font-mono text-xs font-bold tracking-widest text-slate-400">
                      0{idx + 1}
                    </span>
                  </div>

                  <h3 className="mt-6 font-display text-lg font-extrabold text-[#102B55] group-hover:text-[#0866F5]">
                    {item.title}
                  </h3>

                  <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                    {item.description}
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
