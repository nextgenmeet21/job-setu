"use client";

import {
  Code,
  Server,
  Shield,
  Database,
  Network,
  Cpu,
  ArrowRight,
  Layers,
} from "lucide-react";

import { JOB_CATEGORIES } from "@/data/home-data";

const categoryStyles = [
  {
    icon: Code,
    color: "text-blue-600",
    iconBg: "bg-blue-100/80",
    badge: "bg-blue-100 text-blue-900",
    border: "border-b-blue-500",
  },
  {
    icon: Server,
    color: "text-green-600",
    iconBg: "bg-green-100/80",
    badge: "bg-green-100 text-green-900",
    border: "border-b-green-500",
  },
  {
    icon: Shield,
    color: "text-orange-500",
    iconBg: "bg-orange-100/80",
    badge: "bg-orange-100 text-orange-900",
    border: "border-b-orange-500",
  },
  {
    icon: Database,
    color: "text-purple-600",
    iconBg: "bg-purple-100/80",
    badge: "bg-purple-100 text-purple-900",
    border: "border-b-purple-600",
  },
  {
    icon: Network,
    color: "text-blue-600",
    iconBg: "bg-blue-100/80",
    badge: "bg-blue-100 text-blue-900",
    border: "border-b-blue-500",
  },
  {
    icon: Cpu,
    color: "text-pink-600",
    iconBg: "bg-pink-100/80",
    badge: "bg-pink-100 text-pink-900",
    border: "border-b-pink-500",
  },
];

export function CategoryBrowseSection() {
  return (
    <section
      id="categories"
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

          <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-blue-100 px-4 py-1.5 text-xs font-bold text-blue-700 sm:text-sm">
            <Layers className="h-4 w-4 sm:h-5 sm:w-5" />
            Explore Government IT Domains
          </div>

          <h2 className="text-2xl font-extrabold tracking-tight text-[#102f57] sm:text-4xl lg:text-[46px]">
            Browse Jobs by Category
            <span
              className="mx-auto mt-2 block h-1.5 w-32 sm:w-44 rounded-full bg-[#f59e0b]"
              aria-hidden="true"
            />
          </h2>

          <p className="mt-3.5 text-base font-medium leading-relaxed text-[#405873] sm:text-lg lg:text-xl">
            Discover government IT jobs across key technology domains
            and find the right opportunities for you.
          </p>
        </div>

        {/* Category Cards - 3 Top + 3 Bottom */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3 lg:gap-6">

          {JOB_CATEGORIES.slice(0, 6).map((cat, index) => {
            const style = categoryStyles[index];
            const CategoryIcon = style.icon;

            return (
              <div
                key={cat.id}
                className={`group relative flex h-full min-h-[220px] sm:min-h-[230px] flex-col items-center justify-between rounded-[24px] sm:rounded-[26px] border border-[#e5edf7] border-b-4 ${style.border} bg-white/95 px-5 py-7 text-center shadow-[0_4px_18px_rgba(30,80,130,0.06)] transition-all duration-300 hover:-translate-y-1.5 hover:shadow-[0_12px_28px_rgba(30,80,130,0.12)] sm:px-6`}
              >
                {/* Number Badge */}
                <div className="absolute left-5 sm:left-7 top-4 sm:top-5 flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-full bg-[#0875e8] text-base sm:text-lg font-extrabold text-white shadow-md ring-4 ring-white">
                  {index + 1}
                </div>

                {/* Category Icon */}
                <div
                  className={`mb-3 flex h-20 w-20 sm:h-24 sm:w-24 items-center justify-center rounded-full ${style.iconBg} transition-transform duration-300 group-hover:scale-105`}
                >
                  <CategoryIcon
                    className={`h-10 w-10 sm:h-12 sm:w-12 ${style.color}`}
                    strokeWidth={1.9}
                    aria-hidden="true"
                  />
                </div>

                {/* Content */}
                <div className="flex-1 flex flex-col justify-center">
                  <h3 className="mb-2 text-xl font-extrabold leading-snug tracking-tight text-[#102f57] sm:text-2xl">
                    {cat.title}
                  </h3>

                  {/* Vacancy Count Badge */}
                  <div>
                    <span
                      className={`inline-flex items-center rounded-full px-4 py-1.5 text-sm sm:text-base font-extrabold ${style.badge}`}
                    >
                      {cat.count} Vacancies
                    </span>
                  </div>
                </div>

                {/* Card Link */}
                <a
                  href="#categories"
                  aria-label={`Explore ${cat.title} jobs`}
                  className="absolute inset-0 rounded-[24px] sm:rounded-[26px] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600"
                />
              </div>
            );
          })}

        </div>

        {/* Explore All Categories Button */}
        <div className="mt-10 flex justify-center sm:mt-12">
          <a
            href="#categories"
            className="inline-flex items-center gap-3 rounded-full bg-[#1555a0] px-8 py-4 text-base font-bold text-white shadow-md transition-all duration-300 hover:-translate-y-1 hover:bg-[#103f7b] hover:shadow-xl sm:px-10 sm:text-lg"
          >
            Explore All Categories
            <ArrowRight className="h-5 w-5 sm:h-6 sm:w-6" />
          </a>
        </div>

      </div>
    </section>
  );
}
