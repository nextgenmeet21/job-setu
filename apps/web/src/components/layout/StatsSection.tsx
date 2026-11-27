import {
  BriefcaseBusiness,
  Building2,
  Users,
  ChartNoAxesCombined,
  type LucideIcon,
} from "lucide-react";
import {
  getPlatformStatistics,
  type PlatformStatistics,
} from "@/services/stats.service";

interface StatCardConfig {
  id: string;
  title: string;
  description: string;
  icon: LucideIcon;
  value: number | null;
  accentHex: string;
  iconBgClass: string;
  iconColorClass: string;
  borderAccentClass: string;
  delayClass: string;
}

function formatMetric(value: number | null | undefined): string {
  if (value === null || value === undefined) {
    return "—";
  }
  return new Intl.NumberFormat("en-IN").format(value);
}

export interface StatsSectionProps {
  initialStats?: PlatformStatistics;
}

export async function StatsSection({ initialStats }: StatsSectionProps = {}) {
  const stats = initialStats ?? (await getPlatformStatistics());

  const cards: StatCardConfig[] = [
    {
      id: "active-jobs",
      title: "Active Jobs",
      description: "Total currently published and active jobs.",
      icon: BriefcaseBusiness,
      value: stats.activeJobs,
      accentHex: "#2563eb",
      iconBgClass: "bg-blue-50 border border-blue-100",
      iconColorClass: "text-[#2563eb]",
      borderAccentClass: "border-b-[#2563eb]",
      delayClass: "animation-delay-100",
    },
    {
      id: "organizations",
      title: "Organizations",
      description: "Total registered government organizations.",
      icon: Building2,
      value: stats.organizations,
      accentHex: "#059669",
      iconBgClass: "bg-emerald-50 border border-emerald-100",
      iconColorClass: "text-[#059669]",
      borderAccentClass: "border-b-[#059669]",
      delayClass: "animation-delay-150",
    },
    {
      id: "our-users",
      title: "Our Users",
      description: "Total registered candidate accounts.",
      icon: Users,
      value: stats.activeUsers,
      accentHex: "#f97316",
      iconBgClass: "bg-orange-50 border border-orange-100",
      iconColorClass: "text-[#f97316]",
      borderAccentClass: "border-b-[#f97316]",
      delayClass: "animation-delay-200",
    },
    {
      id: "total-vacancies",
      title: "Total Vacancies",
      description: "Sum of vacancies across active published jobs.",
      icon: ChartNoAxesCombined,
      value: stats.totalVacancies,
      accentHex: "#9333ea",
      iconBgClass: "bg-purple-50 border border-purple-100",
      iconColorClass: "text-[#9333ea]",
      borderAccentClass: "border-b-[#9333ea]",
      delayClass: "animation-delay-250",
    },
  ];

  return (
    <section
      id="statistics"
      aria-labelledby="statistics-heading"
      className="relative isolate overflow-hidden bg-gradient-to-b from-[#eaf4ff]/60 via-[#f8fbff] to-white py-12 sm:py-14 lg:py-16 border-b border-[#e2e8f0]/80"
    >
      {/* Decorative radial lighting */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,_#e4f2ff_0%,_transparent_65%)]"
      />

      <div className="mx-auto max-w-[1800px] px-3.5 sm:px-8 lg:px-16">
        {/* Section Header */}
        <div className="mx-auto mb-8 max-w-4xl text-center sm:mb-12 animate-fade-in-up">
          {/* Small label */}
          <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-blue-200/70 bg-blue-50/80 px-3.5 py-1 text-[11px] sm:text-xs font-bold tracking-wider text-blue-700 uppercase shadow-xs">
            JOB SETU OVERVIEW
          </div>

          {/* Main heading */}
          <h2
            id="statistics-heading"
            className="text-2xl font-extrabold tracking-tight text-[#102f57] sm:text-4xl lg:text-[44px]"
          >
            Job Setu at a Glance
            <span
              className="mx-auto mt-2 block h-1.5 w-28 sm:w-36 rounded-full bg-[#f59e0b]"
              aria-hidden="true"
            />
          </h2>

          {/* Subtitle */}
          <p className="mt-3 text-sm font-medium leading-relaxed text-[#405873] sm:text-base lg:text-lg">
            Growing together with India&apos;s IT job seekers.
          </p>
        </div>

        {/* 4 Statistics Cards Grid: Mobile (2 cols), Tablet (2 cols), Desktop (4 cols) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5 lg:gap-6">
          {cards.map((card) => {
            const Icon = card.icon;

            return (
              <div
                key={card.id}
                className={`group relative flex h-full flex-col justify-between rounded-xl sm:rounded-2xl border border-[#e2e8f0] border-b-4 ${card.borderAccentClass} bg-white p-4 sm:p-5 lg:p-6 shadow-[0_4px_16px_rgba(16,47,87,0.04)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_12px_28px_rgba(16,47,87,0.08)] animate-fade-in-up ${card.delayClass}`}
              >
                {/* Icon Container */}
                <div className="mb-3 sm:mb-4 flex items-center">
                  <div
                    className={`flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center rounded-lg sm:rounded-xl ${card.iconBgClass} ${card.iconColorClass} transition-transform duration-200 group-hover:scale-105`}
                  >
                    <Icon className="h-5 w-5 sm:h-6 sm:w-6" aria-hidden="true" />
                  </div>
                </div>

                {/* Metric Number & Text Content */}
                <div className="flex flex-col">
                  <div
                    className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-[#102f57] tabular-nums"
                    aria-label={`${card.title}: ${formatMetric(card.value)}`}
                  >
                    {formatMetric(card.value)}
                  </div>

                  <h3 className="mt-1.5 text-xs sm:text-sm lg:text-base font-bold text-[#102f57]">
                    {card.title}
                  </h3>

                  <p className="mt-1 text-[11px] sm:text-xs lg:text-sm text-[#556987] leading-tight sm:leading-normal">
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
