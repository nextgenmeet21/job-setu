"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BrandLogo } from "@/features/content/components/SiteConfigContext";
import {
  Bell,
  Bookmark,
  BriefcaseBusiness,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShieldCheck,
  UserCheck,
  X,
} from "lucide-react";
import { AmbientBackground } from "@/components/common/AmbientBackground";
import { Breadcrumbs, type BreadcrumbItem } from "@/components/common/Breadcrumbs";
import {
  clearCandidatePortalActive,
  logoutCandidate,
} from "@/features/auth/services/auth.service";
import { clearCandidateProfileCache } from "@/features/profile/services/profile.service";
import { invalidateJobsCaches } from "@/services/stats.service";

export type PortalNavKey =
  | "dashboard"
  | "jobs"
  | "saved"
  | "alerts"
  | "profile"
  | "settings";

interface PortalNavItem {
  key: PortalNavKey;
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  badgeKey?: "matched" | "saved" | "closing";
}

const PORTAL_NAV_ITEMS: PortalNavItem[] = [
  { key: "dashboard", href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  {
    key: "jobs",
    href: "/dashboard/jobs",
    label: "Eligible Jobs",
    icon: BriefcaseBusiness,
    badgeKey: "matched",
  },
  {
    key: "saved",
    href: "/saved",
    label: "Saved Jobs",
    icon: Bookmark,
    badgeKey: "saved",
  },
  {
    key: "alerts",
    href: "/dashboard/alerts",
    label: "Closing Soon Alerts",
    icon: Bell,
    badgeKey: "closing",
  },
  { key: "profile", href: "/profile", label: "Profile & Resume", icon: UserCheck },
  {
    key: "settings",
    href: "/settings/notifications",
    label: "Notification Settings",
    icon: Settings,
  },
];

export interface CandidatePortalShellProps {
  activeNav: PortalNavKey;
  userName?: string | null;
  subtitleLabel?: string | null;
  counts?: {
    matched?: number;
    saved?: number;
    closing?: number;
  };
  onNavClick?: (key: PortalNavKey) => void;
  hideBreadcrumbs?: boolean;
  children: ReactNode;
}

const PORTAL_BREADCRUMB_LABELS: Record<PortalNavKey, string> = {
  dashboard: "Dashboard",
  jobs: "Eligible Jobs",
  saved: "Saved Jobs",
  alerts: "Closing Soon Alerts",
  profile: "My Profile",
  settings: "Notification Settings",
};

/** Shared candidate portal shell matching the Super Admin console glass layout & UX. */
export function CandidatePortalShell({
  activeNav,
  userName,
  subtitleLabel,
  counts,
  onNavClick,
  hideBreadcrumbs = false,
  children,
}: CandidatePortalShellProps) {
  const portalBreadcrumbs: BreadcrumbItem[] =
    activeNav === "dashboard"
      ? [{ label: "Home", href: "/" }, { label: "Dashboard" }]
      : [
          { label: "Home", href: "/" },
          { label: "Dashboard", href: "/dashboard" },
          { label: PORTAL_BREADCRUMB_LABELS[activeNav] },
        ];
  const router = useRouter();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);

  const displayName = userName?.trim() || "Candidate";
  const displaySubtitle = subtitleLabel?.trim() || "India";

  const handleSignOut = async () => {
    setIsSigningOut(true);
    try {
      await logoutCandidate();
      clearCandidatePortalActive();
      clearCandidateProfileCache();
      invalidateJobsCaches();
      router.replace("/");
    } catch {
      setIsSigningOut(false);
    }
  };

  const badgeFor = (badgeKey?: "matched" | "saved" | "closing"): number | null => {
    if (!badgeKey || !counts) return null;
    const val = counts[badgeKey];
    return typeof val === "number" ? val : null;
  };

  const handleNavItemClick = (key: PortalNavKey) => {
    setMobileNavOpen(false);
    onNavClick?.(key);
  };

  const sidebarBody = (
    <div className="flex h-full flex-col surface overflow-hidden text-[#0B192C]">
      <div className="flex items-center justify-between gap-2 px-4 pt-5 pb-5">
        <Link
          href="/dashboard"
          className="flex flex-1 items-center justify-center rounded-xl bg-white px-3 py-2 shadow-xs transition hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
        >
          <BrandLogo width={180} height={48} priority />
        </Link>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#0B192C] focus-visible:outline-2 focus-visible:outline-[#2563EB]"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav
        aria-label="Candidate portal navigation"
        className="no-scrollbar flex-1 space-y-1 overflow-y-auto px-3 pb-4"
      >
        {PORTAL_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const badge = badgeFor(item.badgeKey);
          const isActive = activeNav === item.key;

          return (
            <Link
              key={item.key}
              href={item.href}
              onClick={() => handleNavItemClick(item.key)}
              aria-current={isActive ? "page" : undefined}
              className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-[13.5px] transition-all duration-200 ease-out active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] ${
                isActive
                  ? "bg-[#0B192C] font-semibold text-white shadow-[0_8px_18px_-8px_rgba(11,25,44,0.6)]"
                  : "font-medium text-slate-600 hover:bg-[#2563EB]/10 hover:text-[#2563EB]"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{item.label}</span>
              {badge != null && badge > 0 ? (
                <span
                  className={`ml-auto grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-[10.5px] font-bold tabular-nums ${
                    isActive
                      ? "bg-[#56AEF5]/25 text-[#9CCBFA]"
                      : "bg-[#2563EB]/10 text-[#2563EB]"
                  }`}
                >
                  {badge}
                </span>
              ) : (
                isActive && (
                  <span
                    aria-hidden="true"
                    className="ml-auto h-2 w-2 rounded-full bg-[#56AEF5]"
                  />
                )
              )}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-slate-200/70 p-4">
        <div className="flex items-center gap-3 px-1">
          <span
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#2563EB] to-[#56AEF5] text-sm font-bold text-white"
          >
            {displayName.charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0">
            <div className="truncate text-[13px] font-semibold text-[#0B192C]">
              {displayName}
            </div>
            <div className="truncate text-[11.5px] text-slate-500">
              {displaySubtitle}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void handleSignOut()}
          disabled={isSigningOut}
          className="mt-3.5 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white/70 px-3 py-2 text-xs font-medium text-[#0B192C] transition hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] disabled:opacity-60"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          {isSigningOut ? "Signing out..." : "Sign Out"}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen flex-col lg:h-screen lg:overflow-hidden">
      <AmbientBackground />

      {/* Slim dark top bar matching AdminTopBar */}
      <div className="relative z-30 mx-5 mt-4 hidden h-11 items-center justify-between rounded-2xl bg-[#0D1F3F] px-6 text-xs text-slate-200 shadow-[0_14px_30px_-16px_rgba(13,31,63,0.75)] lg:flex">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-[#10B981] shadow-[0_0_0_3px_rgba(16,185,129,0.25)]" />
          <span>Candidate Portal · Secure session</span>
        </div>

        <span className="absolute left-1/2 -translate-x-1/2 text-[13px] font-bold tracking-wide text-white">
          Job Setu Candidate
        </span>

        <div className="flex items-center gap-2">
          <ShieldCheck className="h-3.5 w-3.5 text-[#56AEF5]" aria-hidden="true" />
          <span>{displayName}</span>
        </div>
      </div>

      {/* Mobile Header matching Admin mobile header */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-white/60 bg-white/70 px-4 py-2.5 backdrop-blur-xl lg:hidden">
        <Link
          href="/dashboard"
          className="flex items-center rounded-lg focus-visible:outline-2 focus-visible:outline-[#2563EB]"
        >
          <BrandLogo width={150} height={40} priority />
        </Link>
        <button
          type="button"
          onClick={() => setMobileNavOpen(true)}
          aria-label="Open navigation menu"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-[#0D1F3F] text-white transition active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
        >
          <Menu className="h-4 w-4" />
        </button>
      </header>

      {/* Mobile slide-over drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-[60] flex lg:hidden">
          <button
            type="button"
            aria-label="Dismiss navigation overlay"
            onClick={() => setMobileNavOpen(false)}
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-sm"
          />
          <div className="relative z-50 h-full w-64 max-w-[82vw] p-3 shadow-xl">
            {sidebarBody}
          </div>
        </div>
      )}

      <div className="flex flex-1 flex-col lg:min-h-0 lg:flex-row">
        {/* Desktop Fixed Left Sidebar matching AdminWorkspace */}
        <aside
          className={`hidden transition-[width] duration-300 ease-out lg:block lg:shrink-0 lg:py-4 lg:pl-5 ${
            sidebarCollapsed ? "lg:w-[96px]" : "lg:w-[284px]"
          }`}
        >
          <div className="relative h-full">
            {sidebarCollapsed ? (
              <div className="surface flex h-full flex-col items-center gap-1.5 overflow-y-auto py-5 text-[#0B192C]">
                {PORTAL_NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeNav === item.key;
                  return (
                    <Link
                      key={item.key}
                      href={item.href}
                      title={item.label}
                      aria-label={item.label}
                      onClick={() => handleNavItemClick(item.key)}
                      aria-current={isActive ? "page" : undefined}
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition focus-visible:outline-2 focus-visible:outline-[#2563EB] ${
                        isActive
                          ? "bg-[#0B192C] text-white"
                          : "text-slate-600 hover:bg-[#2563EB]/10 hover:text-[#2563EB]"
                      }`}
                    >
                      <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                    </Link>
                  );
                })}
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  title="Sign Out"
                  aria-label="Sign Out"
                  disabled={isSigningOut}
                  className="mt-auto flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-300 text-[#0B192C] transition hover:bg-white focus-visible:outline-2 focus-visible:outline-[#2563EB] disabled:opacity-60"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ) : (
              sidebarBody
            )}
            <button
              type="button"
              onClick={() => setSidebarCollapsed((prev) => !prev)}
              aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-expanded={!sidebarCollapsed}
              className="absolute -right-3.5 top-20 z-20 flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white text-[#0B192C] shadow-md transition hover:bg-[#2563EB] hover:text-white focus-visible:outline-2 focus-visible:outline-[#2563EB]"
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
              ) : (
                <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </aside>

        {/* Main Content Area matching AdminWorkspace max-w-[1280px] */}
        <main className="flex-1 min-w-0 lg:flex lg:min-h-0 lg:flex-col">
          <div className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col px-4 pt-5 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:px-8 sm:pt-6 lg:min-h-0 lg:pb-0">
            <div className="space-y-5 sm:space-y-6 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:pt-1 lg:pr-1 lg:pb-10">
              {!hideBreadcrumbs && (
                <Breadcrumbs items={portalBreadcrumbs} includeJsonLd={false} />
              )}
              {children}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
