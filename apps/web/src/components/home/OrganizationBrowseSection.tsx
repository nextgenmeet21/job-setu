"use client";

import {
  ArrowRight,
  Landmark,
  Building2,
  GraduationCap,
  Building,
} from "lucide-react";

import { ORGANIZATION_GROUPS } from "@/data/home-data";

const organizationStyles = [
  {
    icon: Landmark,
    color: "text-blue-600",
    iconBg: "bg-blue-100/80",
    badge: "bg-blue-100 text-blue-900",
    border: "border-b-blue-500",
  },
  {
    icon: Building2,
    color: "text-green-600",
    iconBg: "bg-green-100/80",
    badge: "bg-green-100 text-green-900",
    border: "border-b-green-500",
  },
  {
    icon: null,
    color: "text-orange-600",
    iconBg: "bg-orange-100/80",
    badge: "bg-orange-100 text-orange-900",
    border: "border-b-orange-500",
  },
  {
    icon: Landmark,
    color: "text-purple-600",
    iconBg: "bg-purple-100/80",
    badge: "bg-purple-100 text-purple-900",
    border: "border-b-purple-600",
  },
  {
    icon: GraduationCap,
    color: "text-blue-600",
    iconBg: "bg-blue-100/80",
    badge: "bg-blue-100 text-blue-900",
    border: "border-b-blue-500",
  },
  {
    icon: Building,
    color: "text-pink-600",
    iconBg: "bg-pink-100/80",
    badge: "bg-pink-100 text-pink-900",
    border: "border-b-pink-500",
  },
];

export function OrganizationBrowseSection() {
  return (
    <section
      id="organizations"
      className="relative isolate overflow-hidden bg-white py-14 sm:py-16 lg:py-20"
    >
      {/* Background Gradient and Soft Blue Waves */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,_#e4f2ff_0%,_#ffffff_58%)]"
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-48 bg-gradient-to-t from-[#dceeff] to-transparent"
      />

      {/* Main Container */}
      <div className="mx-auto max-w-[1800px] px-4 sm:px-8 lg:px-16">

        {/* Section Heading */}
        <div className="mx-auto mb-10 max-w-6xl text-center sm:mb-12">

          <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-blue-100 px-4 py-1.5 text-xs font-bold text-blue-700 sm:text-sm">
            <Building2 className="h-4 w-4 sm:h-5 sm:w-5" />
            Explore Government Organizations
          </div>

          <h2 className="text-2xl font-extrabold tracking-tight text-[#102f57] sm:text-4xl lg:text-[46px]">
            Browse Jobs by Organization
            <span
              className="mx-auto mt-2 block h-1.5 w-36 sm:w-52 rounded-full bg-[#f59e0b]"
              aria-hidden="true"
            />
          </h2>

          <p className="mt-3.5 text-base font-medium leading-relaxed text-[#405873] sm:text-lg lg:text-xl">
            Find government IT jobs from various organizations including
            central and state governments, PSUs, public sector banks and more.
          </p>
        </div>

        {/* Organization Cards - 3 Top + 3 Bottom */}
        <div className="grid grid-cols-1 gap-5 sm:gap-6 md:grid-cols-2 lg:grid-cols-3 lg:gap-6">

          {ORGANIZATION_GROUPS.slice(0, 6).map((org, index) => {
            const style = organizationStyles[index];
            const OrgIcon = style.icon;

            return (
              <div
                key={org.id}
                className={`group flex h-full min-h-[170px] sm:min-h-[184px] items-center gap-3.5 sm:gap-5 rounded-[22px] sm:rounded-[26px] border border-[#e5edf7] border-b-4 ${style.border} bg-white/95 p-4 sm:p-6 shadow-[0_4px_18px_rgba(30,80,130,0.06)] transition-all duration-300 hover:-translate-y-1.5 hover:shadow-[0_12px_28px_rgba(30,80,130,0.12)]`}
              >
                {/* Left Icon Area */}
                <div className="flex h-20 sm:h-24 w-[75px] xs:w-[90px] sm:w-[110px] shrink-0 items-center justify-center border-r border-[#d7e4f3] pr-3 sm:pr-4">

                  {OrgIcon ? (
                    <div className={`flex h-14 w-14 sm:h-18 sm:w-18 items-center justify-center rounded-2xl ${style.iconBg} transition-transform duration-300 group-hover:scale-105`}>
                      <OrgIcon
                        className={`h-8 w-8 sm:h-10 sm:w-10 ${style.color}`}
                        strokeWidth={1.8}
                        aria-hidden="true"
                      />
                    </div>
                  ) : (
                    <div className="relative flex items-center justify-center transition-transform duration-300 group-hover:scale-105">
                      <span className="text-2xl sm:text-3xl font-black italic tracking-tighter text-[#123d78]">
                        PSU
                      </span>
                      <span className="absolute -top-1 right-0 h-1.5 w-8 -rotate-12 rounded-full border-t-[3px] border-orange-500" />
                      <span className="absolute -bottom-1 left-0 h-1.5 w-8 -rotate-12 rounded-full border-b-[3px] border-orange-500" />
                    </div>
                  )}
                </div>

                {/* Right Content Area */}
                <div className="min-w-0 flex-1">
                  <h3 className="text-base font-extrabold leading-snug tracking-tight text-[#102f57] sm:text-lg lg:text-xl">
                    {org.title}
                  </h3>

                  <p className="mt-1 text-xs sm:text-sm font-medium leading-relaxed text-[#405873]">
                    {org.subtitle}
                  </p>

                  {/* Vacancy Badge */}
                  <div
                    className={`mt-2 sm:mt-2.5 inline-flex items-center rounded-full px-3 py-1 text-xs sm:text-sm font-extrabold ${style.badge}`}
                  >
                    {org.count}
                  </div>
                </div>

                {/* Right Arrow Button */}
                <a
                  href="#organizations"
                  aria-label={`Explore ${org.title} vacancies`}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-blue-100 bg-white text-blue-600 shadow-md transition-all duration-300 hover:scale-110 hover:border-blue-600 hover:bg-blue-600 hover:text-white sm:h-11 sm:w-11"
                >
                  <ArrowRight className="h-5 w-5" />
                </a>
              </div>
            );
          })}

        </div>

        {/* Explore All Organizations Button */}
        <div className="mt-10 flex justify-center sm:mt-12">
          <a
            href="#organizations"
            className="inline-flex items-center gap-3 rounded-full bg-[#1555a0] px-8 py-4 text-base font-bold text-white shadow-md transition-all duration-300 hover:-translate-y-1 hover:bg-[#103f7b] hover:shadow-xl sm:px-10 sm:text-lg"
          >
            Explore All Organizations
            <ArrowRight className="h-5 w-5 sm:h-6 sm:w-6" />
          </a>
        </div>

      </div>
    </section>
  );
}
