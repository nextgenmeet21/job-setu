"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  Home,
  LayoutDashboard,
  BriefcaseBusiness,
  LayoutGrid,
  Bell,
  Bookmark,
  User,
  type LucideIcon,
} from "lucide-react";
import {
  getAuthenticatedCandidate,
  isCandidateOnboardingCompleted,
  isCandidatePortalHintActive,
  isCandidateVerified,
  subscribeCandidatePortalState,
} from "@/features/auth/services/auth.service";

type NavKey = "home" | "jobs" | "categories" | "alerts" | "saved" | "profile";

interface BottomNavItem {
  key: NavKey;
  label: string;
  href: string;
  icon: LucideIcon;
}

const GUEST_NAV_ITEMS: BottomNavItem[] = [
  {
    key: "home",
    label: "Home",
    href: "/",
    icon: Home,
  },
  {
    key: "jobs",
    label: "Jobs",
    href: "/#latest-jobs",
    icon: BriefcaseBusiness,
  },
  {
    key: "categories",
    label: "Categories",
    href: "/#categories",
    icon: LayoutGrid,
  },
  {
    key: "saved",
    label: "Saved",
    href: "/saved",
    icon: Bookmark,
  },
  {
    key: "profile",
    label: "Profile",
    href: "/profile",
    icon: User,
  },
];

const PORTAL_NAV_ITEMS: BottomNavItem[] = [
  {
    key: "home",
    label: "Dashboard",
    href: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    key: "jobs",
    label: "Jobs",
    href: "/dashboard/jobs",
    icon: BriefcaseBusiness,
  },
  {
    key: "alerts",
    label: "Alerts",
    href: "/dashboard/alerts",
    icon: Bell,
  },
  {
    key: "saved",
    label: "Saved",
    href: "/saved",
    icon: Bookmark,
  },
  {
    key: "profile",
    label: "Profile",
    href: "/profile",
    icon: User,
  },
];

export function MobileBottomNav() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [homeSection, setHomeSection] = useState<"home" | "categories" | "jobs">("home");
  const [verifiedPortal, setVerifiedPortal] = useState(false);
  const portalHint = useSyncExternalStore(
    subscribeCandidatePortalState,
    isCandidatePortalHintActive,
    () => false,
  );
  const isOnboardingRoute = Boolean(pathname?.startsWith("/onboarding"));
  const isPortalRoute =
    pathname === "/dashboard" || pathname === "/profile" || pathname === "/saved" ||
    Boolean(pathname?.startsWith("/dashboard/")) ||
    Boolean(pathname?.startsWith("/settings"));
  const isPortalSession = isPortalRoute || portalHint || verifiedPortal;

  useEffect(() => {
    if (isOnboardingRoute || isPortalRoute || portalHint) {
      return;
    }

    let active = true;

    getAuthenticatedCandidate()
      .then((me) => {
        if (!active) return;
        const activePortal = Boolean(
          me?.user &&
            isCandidateVerified(me.user) &&
            isCandidateOnboardingCompleted(me.user),
        );
        setVerifiedPortal(activePortal);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [isOnboardingRoute, isPortalRoute, portalHint]);

  // Track active homepage section cleanly on scroll & hash change
  useEffect(() => {
    if (pathname !== "/") return;

    const syncFromScrollOrHash = () => {
      const hash = window.location.hash;
      const jobsEl = document.getElementById("latest-jobs");
      const catsEl = document.getElementById("categories");

      if (window.scrollY < 160 && !hash) {
        setHomeSection("home");
        return;
      }

      if (jobsEl) {
        const rect = jobsEl.getBoundingClientRect();
        if (rect.top <= 240 && rect.bottom >= 140) {
          setHomeSection("jobs");
          return;
        }
      }

      if (catsEl) {
        const rect = catsEl.getBoundingClientRect();
        if (rect.top <= 240 && rect.bottom >= 140) {
          setHomeSection("categories");
          return;
        }
      }

      if (hash === "#latest-jobs") {
        setHomeSection("jobs");
      } else if (hash === "#categories") {
        setHomeSection("categories");
      } else {
        setHomeSection("home");
      }
    };

    window.addEventListener("scroll", syncFromScrollOrHash, { passive: true });
    window.addEventListener("hashchange", syncFromScrollOrHash);

    return () => {
      window.removeEventListener("scroll", syncFromScrollOrHash);
      window.removeEventListener("hashchange", syncFromScrollOrHash);
    };
  }, [pathname]);

  const getActiveKey = (): NavKey => {
    if (pathname === "/dashboard/jobs") return "jobs";
    if (pathname === "/dashboard/alerts") return "alerts";
    if (pathname === "/dashboard/checklist") return "profile";
    if (pathname === "/saved") {
      return "saved";
    }
    if (pathname?.startsWith("/jobs")) {
      return "jobs";
    }
    if (pathname === "/dashboard") {
      return isPortalSession ? "home" : "profile";
    }
    if (
      pathname === "/profile" ||
      pathname === "/onboarding" ||
      pathname?.startsWith("/settings")
    ) {
      return "profile";
    }
    if (pathname === "/login") {
      return searchParams.get("next") === "saved" ? "saved" : "profile";
    }
    if (pathname === "/") {
      return homeSection;
    }
    return "home";
  };

  const navItems = isPortalSession ? PORTAL_NAV_ITEMS : GUEST_NAV_ITEMS;
  const activeKey = getActiveKey();

  const handleItemClick = (item: BottomNavItem) => {
    if (item.key === "home" || item.key === "jobs" || item.key === "categories") {
      setHomeSection(item.key);
    }
    if (item.key === "home" && pathname === "/") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  if (isOnboardingRoute) {
    return null;
  }

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className={`fixed inset-x-0 bottom-0 z-50 border-t pb-[env(safe-area-inset-bottom)] lg:hidden ${
        isPortalSession
          ? "border-white/70 bg-white/80 px-1 shadow-[0_-4px_20px_rgba(16,43,85,0.06)] backdrop-blur-xl"
          : "border-slate-200/90 bg-white/95 shadow-[0_-8px_28px_-10px_rgba(16,43,85,0.14)] backdrop-blur-md"
      }`}
    >
      <ul className="mx-auto grid h-[64px] max-w-xl grid-cols-5 items-center px-1.5 sm:px-4">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeKey === item.key;

          return (
            <li key={item.key} className="h-full">
              <Link
                href={item.href}
                onClick={() => handleItemClick(item)}
                aria-current={isActive ? "page" : undefined}
                className={`group relative flex h-full min-h-[44px] w-full flex-col items-center justify-center gap-0.5 rounded-xl px-1 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0866F5] focus-visible:ring-inset ${
                  isActive
                    ? "text-[#0866F5]"
                    : "text-[#102B55]/70 hover:text-[#0866F5]"
                }`}
              >
                {isPortalSession && (
                  <span
                    aria-hidden="true"
                    className={`absolute top-0 h-[3px] w-10 rounded-b-full bg-[#0866F5] transition-opacity duration-200 ${
                      isActive ? "opacity-100" : "opacity-0"
                    }`}
                  />
                )}
                {/* Rounded Active Indicator Pill */}
                <span
                  aria-hidden="true"
                  className={`flex h-7 w-12 items-center justify-center rounded-full transition-all duration-200 ${
                    isActive
                      ? `${isPortalSession ? "animate-nav-pop bg-[#E5F0FF]" : "bg-[#EFF7FF]"} text-[#0866F5] scale-100`
                      : "bg-transparent text-[#102B55]/70 group-hover:bg-slate-100/80 group-hover:text-[#0866F5]"
                  }`}
                >
                  <Icon
                    className="h-[19px] w-[19px] transition-transform duration-200"
                    strokeWidth={isActive ? 2.3 : 1.9}
                    aria-hidden="true"
                  />
                </span>

                <span
                  className={`max-w-full truncate text-[11px] leading-tight tracking-tight transition-colors duration-200 ${
                    isActive ? "font-bold text-[#0866F5]" : "font-medium"
                  }`}
                >
                  {item.label}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
