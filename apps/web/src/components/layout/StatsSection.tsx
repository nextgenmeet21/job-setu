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
  iconWrap: string;
  borderAccent: string;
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
      description: "Currently published and active IT notifications.",
      icon: BriefcaseBusiness,
      value: stats.activeJobs,
      iconWrap: "bg-[#EFF6FF] text-[#2563EB]",
      borderAccent: "border-t-[#2563EB]",
    },
    {
      id: "registered-users",
      title: "Registered Users",
      description: "IT aspirants using Job Setu for eligibility matching.",
      icon: Users,
      value: stats.activeUsers,
      iconWrap: "bg-amber-50 text-[#C2410C]",
      borderAccent: "border-t-[#F97316]",
    },
    {
      id: "organizations",
      title: "Organizations",
      description: "Registered government departments, PSUs & banks.",
      icon: Building2,
      value: stats.organizations,
      iconWrap: "bg-emerald-50 text-[#047857]",
      borderAccent: "border-t-[#10B981]",
    },
    {
      id: "total-vacancies",
      title: "Total Vacancies",
      description: "Open posts across currently active notifications.",
      icon: ChartNoAxesCombined,
      value: stats.totalVacancies,
      iconWrap: "bg-slate-100 text-[#0B192C]",
      borderAccent: "border-t-[#0B192C]",
    },
  ];

  return (
    <section
      id="statistics"
      aria-labelledby="statistics-heading"
      className="border-y border-slate-200/80 bg-[#EFF6FF]/70 py-10 sm:py-14"
    >
      <div className="mx-auto max-w-[1640px] px-4 sm:px-8 lg:px-12">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#2563EB]/20 bg-white px-3.5 py-1 text-xs font-bold tracking-wider text-[#2563EB] uppercase shadow-xs">
              Platform Statistics
            </div>

            <h2
              id="statistics-heading"
              className="mt-3 font-display text-2xl font-extrabold tracking-tight text-[#0B192C] sm:text-3xl"
            >
              Job Setu at a Glance
            </h2>
          </div>

          <p className="max-w-md text-sm font-medium text-slate-600 sm:text-base">
            Key metrics across verified Central, State &amp; PSU IT notifications.
          </p>
        </div>

        <div className="mt-7 grid grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-5">
          {cards.map((card) => {
            const Icon = card.icon;

            return (
              <div
                key={card.id}
                className={`group flex flex-col justify-between rounded-3xl border border-slate-200/90 border-t-[3px] ${card.borderAccent} bg-white p-6 shadow-[0_8px_28px_-18px_rgba(11,25,44,0.2)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_24px_48px_-28px_rgba(37,99,235,0.25)] sm:p-7`}
              >
                <div
                  className={`flex h-12 w-12 items-center justify-center rounded-2xl ${card.iconWrap}`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>

                <div className="mt-5">
                  <div
                    className="font-display text-3xl font-extrabold tracking-tight text-[#0B192C] tabular-nums sm:text-4xl"
                    aria-label={`${card.title}: ${formatMetric(card.value)}`}
                  >
                    {formatMetric(card.value)}
                  </div>

                  <h3 className="mt-1.5 text-sm font-bold text-[#0B192C] sm:text-base">
                    {card.title}
                  </h3>

                  <p className="mt-1 text-xs leading-relaxed text-slate-500">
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
