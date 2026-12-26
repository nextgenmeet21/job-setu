"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  BookmarkCheck,
  BriefcaseBusiness,
  Building2,
  CheckCircle2,
  Clock,
  Database,
  FileEdit,
  FileWarning,
  RefreshCw,
  TrendingUp,
  UserCheck,
  Users,
} from "lucide-react";
import type { AdminDashboardStats } from "@/features/admin/services/admin.service";
import {
  formatActionBadge,
  formatActivityTimestamp,
  formatChangedFields,
  formatDeadlineWithRemaining,
  pluralize,
} from "@/features/admin/utils/formatters";

interface AdminDashboardOverviewProps {
  dashboard: AdminDashboardStats | null;
  masterTotalFallback: number;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onNavigateUrl: (href: string) => void;
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading dashboard overview">
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="h-36 surface p-5 animate-pulse space-y-3"
          >
            <div className="h-3.5 w-24 rounded bg-slate-200" />
            <div className="h-8 w-16 rounded bg-slate-200" />
            <div className="h-3 w-36 rounded bg-slate-100" />
          </div>
        ))}
      </div>
      <div className="h-28 surface p-5 animate-pulse space-y-3">
        <div className="h-4 w-36 rounded bg-slate-200" />
        <div className="h-10 w-full rounded bg-slate-100" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 h-80 surface p-5 animate-pulse space-y-4">
          <div className="h-4 w-40 rounded bg-slate-200" />
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className="h-10 rounded bg-slate-100" />
          ))}
        </div>
        <div className="space-y-4">
          <div className="h-40 surface p-5 animate-pulse" />
          <div className="h-36 surface p-5 animate-pulse" />
        </div>
      </div>
    </div>
  );
}

function CountUp({ value }: { value: number }) {
  const [shown, setShown] = useState(0);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const duration = reduce ? 0 : 800;
    let frame = 0;
    let start: number | null = null;
    const tick = (now: number) => {
      start ??= now;
      const t = duration ? Math.min(1, (now - start) / duration) : 1;
      setShown(Math.round(value * (1 - Math.pow(1 - t, 3))));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);

  return <>{shown.toLocaleString("en-IN")}</>;
}

function StatCardLink({
  href,
  title,
  value,
  icon,
  iconToneClass,
  footer,
  onNavigate,
}: {
  href: string;
  title: string;
  value: number;
  icon: React.ReactNode;
  iconToneClass: string;
  footer: React.ReactNode;
  onNavigate: (href: string) => void;
}) {
  return (
    <Link
      href={href}
      onClick={(e) => {
        if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
          e.preventDefault();
          onNavigate(href);
        }
      }}
      className="group block min-w-0 surface p-3.5 sm:p-5 transition duration-200 motion-safe:hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
    >
      <div className="flex flex-col-reverse items-start gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
        <span className="min-w-0 max-w-full break-words text-[11px] sm:text-xs font-semibold uppercase tracking-wide text-slate-600 group-hover:text-[#2563EB]">
          {title}
        </span>
        <span
          aria-hidden="true"
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${iconToneClass}`}
        >
          {icon}
        </span>
      </div>
      <div className="mt-3 text-2xl sm:text-3xl font-bold tracking-tight text-[#0B192C] tabular-nums">
        <CountUp value={value} />
      </div>
      <div className="mt-2 sm:mt-3 text-[11px] sm:text-xs text-slate-600">{footer}</div>
    </Link>
  );
}

function formatShortIstDate(ymd: string): string {
  const [y, m, d] = ymd.split("-").map(Number);
  if (!y || !m || !d) return ymd;
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

export function AdminDashboardOverview({
  dashboard,
  masterTotalFallback,
  loading,
  error,
  onRetry,
  onNavigateUrl,
}: AdminDashboardOverviewProps) {
  if (loading && !dashboard) {
    return <DashboardSkeleton />;
  }

  if (error && !dashboard) {
    return (
      <div
        role="alert"
        className="rounded-2xl border border-red-200 bg-red-50 p-6 text-[#0B192C]"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="h-5 w-5 shrink-0 text-red-700 mt-0.5" />
            <div>
              <h2 className="text-sm font-bold text-red-900">
                Could not load dashboard metrics
              </h2>
              <p className="mt-1 text-xs text-red-800">{error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-xl border border-red-300 bg-white px-4 py-2 text-xs font-semibold text-red-800 hover:bg-red-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (!dashboard) return null;

  const candidatesTotal = dashboard.candidates.total;
  const onboardedCount = dashboard.candidates.onboarding_completed_count;
  const onboardingPct = dashboard.candidates.onboarding_completion_percent;

  const closingIn7d =
    dashboard.needs_attention?.closing_in_7d ??
    dashboard.jobs.closing_this_week;
  const expiredPublished = dashboard.needs_attention?.expired_published ?? 0;
  const draftsCount =
    dashboard.needs_attention?.drafts ?? dashboard.jobs.draft;
  const failedImports = dashboard.needs_attention?.failed_imports ?? 0;
  const incompleteListings =
    dashboard.needs_attention?.incomplete_listings ?? 0;
  const failedBgJobs = dashboard.needs_attention?.failed_bg_jobs ?? 0;
  const notificationsToday = dashboard.notifications_today ?? {
    email_sent: 0,
    push_sent: 0,
    failed: 0,
  };

  const attentionRows = [
    {
      id: "failed_bg_jobs",
      label: "Failed background tasks",
      hint: "Background CSV imports or broadcast deliveries that reported an error",
      count: failedBgJobs,
      severity: "Urgent",
      tone: "border-red-200 bg-red-50 text-red-900",
      badgeTone: "bg-red-100 text-red-900 border-red-300",
      icon: (
        <AlertTriangle className="h-4 w-4 text-red-700" aria-hidden="true" />
      ),
      href: "/admin?tab=notifications",
    },
    {
      id: "closing_7d",
      label: "Closing within 7 days",
      hint: "Published jobs whose deadline falls within the next 7 IST days",
      count: closingIn7d,
      severity: "Warning",
      tone: "border-amber-200 bg-amber-50 text-amber-900",
      badgeTone: "bg-amber-100 text-amber-900 border-amber-300",
      icon: <Clock className="h-4 w-4 text-amber-800" aria-hidden="true" />,
      href: "/admin?tab=jobs&attention=closing_7d",
    },
    {
      id: "expired_published",
      label: "Expired but published",
      hint: "Live listings past deadline that still show as published",
      count: expiredPublished,
      severity: "Urgent",
      tone: "border-red-200 bg-red-50 text-red-900",
      badgeTone: "bg-red-100 text-red-900 border-red-300",
      icon: (
        <AlertTriangle className="h-4 w-4 text-red-700" aria-hidden="true" />
      ),
      href: "/admin?tab=jobs&attention=expired_published",
    },
    {
      id: "drafts",
      label: "Drafts awaiting publish",
      hint: "Saved drafts not yet visible to candidates",
      count: draftsCount,
      severity: "Pending",
      tone: "border-slate-200 bg-slate-50 text-slate-800",
      badgeTone: "bg-slate-200 text-slate-800 border-slate-300",
      icon: <FileEdit className="h-4 w-4 text-slate-700" aria-hidden="true" />,
      href: "/admin?tab=jobs&status=draft",
    },
    {
      id: "failed_imports",
      label: "Failed CSV imports",
      hint: "Bulk uploads that ended with failed status",
      count: failedImports,
      severity: "Urgent",
      tone: "border-red-200 bg-red-50 text-red-900",
      badgeTone: "bg-red-100 text-red-900 border-red-300",
      icon: (
        <FileWarning className="h-4 w-4 text-red-700" aria-hidden="true" />
      ),
      href: "/admin?tab=csv&csvFilter=failed",
    },
    {
      id: "incomplete_listings",
      label: "Incomplete listings",
      hint: "Draft or published jobs missing deadline, vacancies, notification, or apply URL",
      count: incompleteListings,
      severity: "Warning",
      tone: "border-amber-200 bg-amber-50 text-amber-900",
      badgeTone: "bg-amber-100 text-amber-900 border-amber-300",
      icon: (
        <AlertCircle className="h-4 w-4 text-amber-800" aria-hidden="true" />
      ),
      href: "/admin?tab=jobs&attention=incomplete",
    },
  ].filter((row) => row.count > 0);

  const totalAttentionItems = attentionRows.reduce((s, r) => s + r.count, 0);
  const signupsSeries = dashboard.signups_30d ?? [];
  const maxDailySignup = Math.max(1, ...signupsSeries.map((d) => d.count));
  const peakDailySignup =
    signupsSeries.length > 0
      ? Math.max(...signupsSeries.map((d) => d.count))
      : 0;

  return (
    <div className="space-y-6">
      {/* Row 1: Four Clickable Stat Cards */}
      <section aria-label="Platform statistics">
        <div className="stagger grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
          <StatCardLink
            href="/?tab=candidates"
            onNavigate={onNavigateUrl}
            title="Candidates"
            value={candidatesTotal}
            icon={<Users className="h-4 w-4" />}
            iconToneClass="bg-[#EFF6FF] text-[#2563EB]"
            footer={
              candidatesTotal < 10 ? (
                <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                  <span className="font-semibold text-emerald-700 tabular-nums">
                    {onboardedCount} of {candidatesTotal} onboarded
                  </span>
                  <span className="tabular-nums">
                    +{dashboard.candidates.new_7d} in 7d
                  </span>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <div
                    className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100"
                    role="progressbar"
                    aria-valuenow={onboardingPct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`Onboarding completion ${onboardingPct}%`}
                  >
                    <div
                      className="h-full rounded-full bg-[#10B981]"
                      style={{ width: `${Math.min(100, onboardingPct)}%` }}
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 tabular-nums">
                    <span className="font-semibold text-emerald-700">
                      {onboardingPct}% onboarded
                    </span>
                    <span>+{dashboard.candidates.new_7d} in 7d</span>
                  </div>
                </div>
              )
            }
          />

          <StatCardLink
            href="/?tab=jobs&status=published"
            onNavigate={onNavigateUrl}
            title="Published Jobs"
            value={dashboard.jobs.published}
            icon={<BriefcaseBusiness className="h-4 w-4" />}
            iconToneClass="bg-amber-50 text-amber-800"
            footer={
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
                <span>{closingIn7d} closing in 7d</span>
                <span>{pluralize(dashboard.jobs.draft, "draft")}</span>
              </div>
            }
          />

          <StatCardLink
            href="/?tab=organisations"
            onNavigate={onNavigateUrl}
            title="Organisations"
            value={dashboard.organisations_total}
            icon={<Building2 className="h-4 w-4" />}
            iconToneClass="bg-emerald-50 text-emerald-700"
            footer={
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                <span>Central, State, PSU &amp; Banks</span>
                <span className="font-semibold text-[#2563EB]">Browse</span>
              </div>
            }
          />

          <StatCardLink
            href="/?tab=master&resource=skills"
            onNavigate={onNavigateUrl}
            title="Master Data"
            value={dashboard.master_total ?? masterTotalFallback}
            icon={<Database className="h-4 w-4" />}
            iconToneClass="bg-slate-100 text-[#0B192C]"
            footer={
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                <span>10 active taxonomies</span>
                <span className="font-semibold text-[#2563EB]">Manage</span>
              </div>
            }
          />
        </div>
      </section>

      {/* Needs attention + signups, then recent activity + most saved */}
      <div className="animate-rise [animation-delay:280ms] grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
      <section
        aria-labelledby="needs-attention-heading"
        className="animate-rise [animation-delay:280ms] surface shadow-xs overflow-hidden"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <AlertCircle
              className={`h-4 w-4 ${
                totalAttentionItems > 0 ? "text-amber-700" : "text-emerald-700"
              }`}
              aria-hidden="true"
            />
            <h2
              id="needs-attention-heading"
              className="text-sm font-bold text-[#0B192C]"
            >
              Needs attention
            </h2>
          </div>
          {totalAttentionItems > 0 ? (
            <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900 tabular-nums">
              {pluralize(totalAttentionItems, "item")} across{" "}
              {pluralize(attentionRows.length, "category", "categories")}
            </span>
          ) : (
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
              Healthy
            </span>
          )}
        </div>

        {attentionRows.length === 0 ? (
          <div className="flex items-center gap-3 px-5 py-5 text-sm text-emerald-900 bg-emerald-50/50">
            <CheckCircle2
              className="h-5 w-5 shrink-0 text-emerald-700"
              aria-hidden="true"
            />
            <div>
              <span className="font-semibold">All caught up</span>
              <span className="ml-2 text-xs text-slate-600">
                No closing deadlines, expired live jobs, pending drafts, failed
                imports, or incomplete listings require action.
              </span>
            </div>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {attentionRows.map((row) => (
              <li key={row.id}>
                <Link
                  href={row.href}
                  onClick={(e) => {
                    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                      e.preventDefault();
                      onNavigateUrl(row.href);
                    }
                  }}
                  className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-5 py-3.5 transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#2563EB]"
                >
                  <div className="flex items-start sm:items-center gap-3 min-w-0">
                    <span className="mt-0.5 sm:mt-0 shrink-0">{row.icon}</span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs sm:text-sm font-semibold text-[#0B192C]">
                          {row.label}
                        </span>
                        <span
                          className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${row.badgeTone}`}
                        >
                          {row.severity}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600">{row.hint}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
                    <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-bold text-[#0B192C] tabular-nums">
                      {row.count.toLocaleString("en-IN")}
                    </span>
                    <ArrowRight
                      className="h-4 w-4 text-slate-500"
                      aria-hidden="true"
                    />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

          <section
            aria-labelledby="signups-30d-heading"
            className="surface p-5 shadow-xs space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
              <div className="flex items-center gap-2">
                <TrendingUp
                  className="h-4 w-4 text-[#2563EB]"
                  aria-hidden="true"
                />
                <h2
                  id="signups-30d-heading"
                  className="text-sm font-bold text-[#0B192C]"
                >
                  Candidate signups (30d)
                </h2>
              </div>
              <span className="text-sm font-bold text-[#0B192C] tabular-nums">
                {dashboard.candidates.new_30d.toLocaleString("en-IN")}
              </span>
            </div>

            {signupsSeries.length === 0 ? (
              <p className="py-4 text-center text-xs text-slate-600">
                Daily signup series unavailable.
              </p>
            ) : (
              <>
                <div
                  className="flex h-24 items-end gap-[3px] pt-2"
                  role="img"
                  aria-label={`Daily candidate signups over the last 30 days, total ${dashboard.candidates.new_30d}`}
                >
                  {signupsSeries.map((point) => {
                    const heightPct =
                      point.count > 0
                        ? Math.max(12, Math.round((point.count / maxDailySignup) * 100))
                        : 4;
                    return (
                      <div
                        key={point.date}
                        title={`${formatShortIstDate(point.date)}: ${pluralize(
                          point.count,
                          "signup",
                        )}`}
                        className={`animate-bar flex-1 rounded-t-sm transition-colors ${
                          point.count > 0
                            ? "bg-[#2563EB] hover:bg-[#1D4ED8]"
                            : "bg-slate-200"
                        }`}
                        style={{ height: `${heightPct}%` }}
                      />
                    );
                  })}
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-600 tabular-nums border-t border-slate-100 pt-2">
                  <span>{formatShortIstDate(signupsSeries[0].date)}</span>
                  <span>Peak: {peakDailySignup}/day</span>
                  <span>
                    {formatShortIstDate(
                      signupsSeries[signupsSeries.length - 1].date,
                    )}
                  </span>
                </div>
              </>
            )}
          </section>
        <section
          aria-labelledby="recent-activity-heading"
          className="surface shadow-xs overflow-hidden"
        >
          <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Activity
                className="h-4 w-4 text-[#2563EB]"
                aria-hidden="true"
              />
              <h2
                id="recent-activity-heading"
                className="text-sm font-bold text-[#0B192C]"
              >
                Recent activity
              </h2>
            </div>
            <Link
              href="/?tab=activity"
              onClick={(e) => {
                if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                  e.preventDefault();
                  onNavigateUrl("/?tab=activity");
                }
              }}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
            >
              View all <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          {dashboard.recent_activity.length === 0 ? (
            <div className="px-5 py-10 text-center text-xs text-slate-600">
              No administrative activity recorded yet.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {dashboard.recent_activity.map((item) => {
                const badge = formatActionBadge(item.action);
                const changed = formatChangedFields(item.changes);
                const timeInfo = formatActivityTimestamp(item.created_at);

                return (
                  <li
                    key={item.id}
                    className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 px-5 py-3.5 hover:bg-slate-50/70"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <span
                        className={`mt-0.5 inline-flex w-[68px] shrink-0 items-center justify-center rounded-md px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase ${badge.cls}`}
                      >
                        {badge.label}
                      </span>
                      <div className="min-w-0 space-y-1">
                        <div className="text-xs sm:text-[13px] font-medium text-[#0B192C] break-words">
                          {item.description || item.action}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-600">
                          <span
                            className="inline-flex items-center gap-1 font-medium text-slate-700"
                            title={item.actor?.email || undefined}
                          >
                            <UserCheck
                              className="h-3 w-3 text-slate-500"
                              aria-hidden="true"
                            />
                            {item.actor?.name || "Admin"}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{item.subject_type}</span>
                          {changed.length > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-slate-700">
                                Changed: {changed.join(", ")}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <time
                      dateTime={item.created_at ?? undefined}
                      title={timeInfo.fullIst}
                      className="shrink-0 text-[11px] font-medium text-slate-600 tabular-nums cursor-help sm:pt-0.5"
                    >
                      {timeInfo.relative}
                    </time>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

          <section
            aria-labelledby="most-saved-heading"
            className="surface shadow-xs overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <BookmarkCheck
                  className="h-4 w-4 text-[#10B981]"
                  aria-hidden="true"
                />
                <h2
                  id="most-saved-heading"
                  className="text-sm font-bold text-[#0B192C]"
                >
                  Most saved jobs
                </h2>
              </div>
              <Link
                href="/?tab=jobs"
                onClick={(e) => {
                  if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                    e.preventDefault();
                    onNavigateUrl("/?tab=jobs");
                  }
                }}
                className="text-xs font-semibold text-[#2563EB] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
              >
                All jobs
              </Link>
            </div>

            {dashboard.top_saved_jobs.length === 0 ? (
              <div className="px-5 py-7 text-center text-xs text-slate-600">
                No candidate job saves recorded yet.
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {dashboard.top_saved_jobs.map((job) => {
                  const deadline = formatDeadlineWithRemaining(job.last_date);
                  return (
                    <li
                      key={job.job_id}
                      className="flex items-center justify-between gap-3 px-5 py-3.5"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="truncate text-xs font-semibold text-[#0B192C]">
                          {job.title}
                        </div>
                        <div className="text-[11px] text-slate-600">
                          {deadline ? (
                            <span
                              className={
                                deadline.isOverdue
                                  ? "font-medium text-red-700"
                                  : deadline.isUrgent
                                    ? "font-medium text-amber-800"
                                    : undefined
                              }
                            >
                              {deadline.text}
                            </span>
                          ) : (
                            <span>No deadline</span>
                          )}
                          <span className="mx-1.5" aria-hidden="true">
                            ·
                          </span>
                          <span className="capitalize">{job.status}</span>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full border border-blue-200 bg-[#EFF6FF] px-2.5 py-0.5 text-[11px] font-bold text-[#2563EB] tabular-nums">
                        {pluralize(job.saves, "save")}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section
            aria-labelledby="notifications-today-heading"
            className="surface p-5 shadow-xs space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <h2
                id="notifications-today-heading"
                className="text-sm font-bold text-[#0B192C]"
              >
                Notifications Today (IST)
              </h2>
              <Link
                href="/?tab=notifications"
                onClick={(e) => {
                  if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                    e.preventDefault();
                    onNavigateUrl("/?tab=notifications");
                  }
                }}
                className="text-xs font-semibold text-[#2563EB] hover:underline"
              >
                Broadcasts
              </Link>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-[#EFF6FF] px-2 py-2.5">
                <div className="text-lg font-bold text-[#0B192C] tabular-nums">
                  {notificationsToday.email_sent.toLocaleString("en-IN")}
                </div>
                <div className="text-[11px] font-medium text-slate-600">
                  Emails Sent
                </div>
              </div>
              <div className="rounded-xl bg-emerald-50 px-2 py-2.5">
                <div className="text-lg font-bold text-emerald-900 tabular-nums">
                  {notificationsToday.push_sent.toLocaleString("en-IN")}
                </div>
                <div className="text-[11px] font-medium text-emerald-800">
                  Push Sent
                </div>
              </div>
              <div className="rounded-xl bg-red-50 px-2 py-2.5">
                <div className="text-lg font-bold text-red-900 tabular-nums">
                  {notificationsToday.failed.toLocaleString("en-IN")}
                </div>
                <div className="text-[11px] font-medium text-red-800">
                  Failures
                </div>
              </div>
            </div>
          </section>

      </div>
    </div>
  );
}
