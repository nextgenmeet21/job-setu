"use client";

import Link from "next/link";
import {
  Code,
  Server,
  Shield,
  Database,
  Network,
  Cpu,
  Settings,
  Briefcase,
  ArrowUpRight,
  Layers,
} from "lucide-react";
import { JOB_CATEGORIES, dispatchJobFilter } from "@/data/home-data";

const categoryIcons = {
  Code,
  Server,
  Shield,
  Database,
  Network,
  Cpu,
  Settings,
  Briefcase,
} as const;

export interface CategoryBrowseSectionProps {
  categoryCounts?: Record<string, number>;
}

export function CategoryBrowseSection({
  categoryCounts,
}: CategoryBrowseSectionProps = {}) {
  return (
    <section id="categories" className="bg-white py-12 sm:py-16">
      <div className="mx-auto max-w-[1640px] px-4 sm:px-8 lg:px-12">
        {/* NGT-Style 2-Column Editorial Split Header */}
        <div className="grid gap-6 lg:grid-cols-2 lg:items-end lg:gap-16">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-[#F8FAFC] px-4 py-1.5 text-xs font-bold text-[#2563EB] sm:text-sm">
              <Layers className="h-4 w-4" aria-hidden="true" />
              <span>IT Career Domains</span>
            </div>

            <h2 className="mt-4 font-display text-3xl leading-[1.12] font-extrabold tracking-[-0.03em] text-balance text-[#0B192C] sm:text-4xl lg:text-[2.6rem]">
              Browse Jobs by Category
            </h2>
          </div>

          <div className="flex flex-col items-start gap-4 lg:items-end lg:text-right">
            <p className="max-w-xl text-base font-medium leading-relaxed text-slate-600 text-pretty md:text-[1.0625rem]">
              Explore specialized government technology roles organized by
              domain, skill track, and official post titles across India.
            </p>

            <Link
              href="/jobs"
              className="group/btn inline-flex h-11 items-center gap-2.5 rounded-full bg-[#0B192C] pr-1.5 pl-5 text-sm font-bold text-white transition-colors duration-300 hover:bg-[#2563EB]"
            >
              <span>View All Notifications</span>
              <span
                aria-hidden="true"
                className="grid h-8 w-8 place-items-center rounded-full bg-[#2563EB] text-white transition-all duration-500 group-hover/btn:rotate-45 group-hover/btn:bg-white group-hover/btn:text-[#2563EB]"
              >
                <ArrowUpRight className="h-4 w-4" />
              </span>
            </Link>
          </div>
        </div>

        {/* NGT-Inspired bg-[#EFF6FF] Rounded-3xl Hover-Lift Cards */}
        <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {JOB_CATEGORIES.map((cat) => {
            const CategoryIcon = categoryIcons[cat.icon] ?? Code;
            const realCount =
              categoryCounts?.[cat.slug] ?? categoryCounts?.[cat.title];

            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => dispatchJobFilter({ category: cat.title })}
                className="group flex h-full flex-col justify-between rounded-3xl border border-transparent bg-[#EFF6FF]/75 p-6 text-left transition-all duration-500 hover:-translate-y-1.5 hover:border-[#2563EB]/40 hover:bg-white hover:shadow-[0_30px_60px_-30px_rgba(11,25,44,0.35)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#0B192C] text-white transition-colors duration-500 group-hover:bg-[#2563EB]">
                      <CategoryIcon className="h-5 w-5" aria-hidden="true" />
                    </span>

                    {typeof realCount === "number" ? (
                      <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-bold text-[#2563EB]">
                        {realCount} Vacancies
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full border border-slate-200/80 bg-white px-3 py-1 text-xs font-bold text-[#0B192C] transition-colors group-hover:border-[#2563EB]/30 group-hover:text-[#2563EB]">
                        <span>Explore</span>
                        <ArrowUpRight
                          className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                          aria-hidden="true"
                        />
                      </span>
                    )}
                  </div>

                  <h3 className="mt-5 font-display text-lg font-extrabold tracking-tight text-[#0B192C] transition-colors group-hover:text-[#2563EB]">
                    {cat.title}
                  </h3>

                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {cat.description}
                  </p>
                </div>

                <div className="mt-5 flex flex-wrap gap-1.5 border-t border-slate-200/70 pt-4">
                  {cat.popularRoles.map((role) => (
                    <span
                      key={role}
                      className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600"
                    >
                      {role}
                    </span>
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
