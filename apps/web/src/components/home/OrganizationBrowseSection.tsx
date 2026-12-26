"use client";

import Link from "next/link";
import {
  ArrowUpRight,
  Landmark,
  Building2,
  Factory,
  Banknote,
  GraduationCap,
  Scale,
} from "lucide-react";
import { ORGANIZATION_GROUPS, dispatchJobFilter } from "@/data/home-data";

const orgIcons = {
  Landmark,
  Building2,
  Factory,
  Banknote,
  GraduationCap,
  Scale,
} as const;

export function OrganizationBrowseSection() {
  return (
    <section
      id="organizations"
      className="border-y border-slate-200/80 bg-[#F8FAFC] py-12 sm:py-16"
    >
      <div className="mx-auto max-w-[1640px] px-4 sm:px-8 lg:px-12">
        {/* NGT Stack Section Header */}
        <div className="grid gap-8 lg:grid-cols-[1fr_auto] lg:items-end">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-1.5 text-xs font-bold text-[#2563EB] shadow-xs sm:text-sm">
              <Building2 className="h-4 w-4" aria-hidden="true" />
              <span>Public Sector Hiring Authorities</span>
            </div>

            <h2 className="mt-4 font-display text-3xl leading-[1.12] font-extrabold tracking-[-0.03em] text-balance text-[#0B192C] sm:text-4xl lg:text-[2.6rem]">
              Browse Jobs by Organization
            </h2>

            <p className="mt-3 text-base font-medium leading-relaxed text-slate-600 text-pretty md:text-[1.0625rem]">
              Discover government IT opportunities across Central and State
              departments, PSUs, Public Sector Banks, and premier research
              bodies.
            </p>
          </div>

          <Link
            href="/jobs"
            className="group/btn inline-flex h-11 items-center gap-2.5 self-start rounded-full bg-[#0B192C] pr-1.5 pl-5 text-sm font-bold text-white transition-colors duration-300 hover:bg-[#2563EB] lg:self-auto"
          >
            <span>Explore All Sectors</span>
            <span
              aria-hidden="true"
              className="grid h-8 w-8 place-items-center rounded-full bg-[#2563EB] text-white transition-all duration-500 group-hover/btn:rotate-45 group-hover/btn:bg-white group-hover/btn:text-[#2563EB]"
            >
              <ArrowUpRight className="h-4 w-4" />
            </span>
          </Link>
        </div>

        {/* Clean NGT-Style Tile Cards */}
        <div className="mt-11 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {ORGANIZATION_GROUPS.map((org) => {
            const OrgIcon = orgIcons[org.icon] ?? Building2;

            return (
              <button
                key={org.id}
                type="button"
                onClick={() => dispatchJobFilter({ organization: org.title })}
                className="group/card flex h-full flex-col justify-between rounded-3xl border border-slate-200/90 bg-white p-6 text-left shadow-[0_8px_28px_-18px_rgba(11,25,44,0.18)] transition-all duration-300 hover:-translate-y-1 hover:border-[#2563EB] hover:shadow-[0_24px_48px_-28px_rgba(11,25,44,0.35)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
              >
                <div>
                  <div className="flex items-start justify-between gap-4">
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-[#EFF6FF] text-[#2563EB] shadow-[0_6px_16px_-10px_rgba(11,25,44,0.45)] transition-all duration-300 group-hover/card:scale-110 group-hover/card:bg-[#0B192C] group-hover/card:text-white">
                      <OrgIcon className="h-5 w-5" aria-hidden="true" />
                    </span>

                    <span className="grid h-9 w-9 place-items-center rounded-full border border-slate-200 bg-[#F8FAFC] text-[#0B192C] transition-all duration-300 group-hover/card:rotate-45 group-hover/card:border-[#2563EB] group-hover/card:bg-[#2563EB] group-hover/card:text-white">
                      <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                    </span>
                  </div>

                  <h3 className="mt-5 font-display text-lg font-extrabold tracking-tight text-[#0B192C] group-hover/card:text-[#2563EB]">
                    {org.title}
                  </h3>

                  <p className="mt-1 text-xs font-bold text-[#2563EB]">
                    {org.subtitle}
                  </p>

                  <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                    {org.description}
                  </p>
                </div>

                <div className="mt-5 flex flex-wrap gap-1.5 border-t border-slate-100 pt-4">
                  {org.notableOrgs.map((name) => (
                    <span
                      key={name}
                      className="rounded-lg bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-semibold text-slate-600"
                    >
                      {name}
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
