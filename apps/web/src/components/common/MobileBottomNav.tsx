"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  Home,
  BriefcaseBusiness,
  LayoutGrid,
  Bookmark,
  User,
  type LucideIcon,
} from "lucide-react";

type NavKey = "home" | "jobs" | "categories" | "saved" | "profile";

interface BottomNavItem {
  key: NavKey;
  label: string;
  href: string;
  icon: LucideIcon;
}

const BOTTOM_NAV_ITEMS: BottomNavItem[] = [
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

export function MobileBottomNav() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [homeSection, setHomeSection] = useState<"home" | "categories" | "jobs">("home");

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
    if (pathname === "/saved") {
      return "saved";
    }
    if (pathname?.startsWith("/jobs")) {
      return "jobs";
    }
    if (
      pathname === "/profile" ||
      pathname === "/dashboard" ||
      pathname === "/onboarding"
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

  const activeKey = getActiveKey();

  if (pathname?.startsWith("/admin")) {
    return null;
  }

  const handleItemClick = (item: BottomNavItem) => {
    if (item.key === "home" || item.key === "jobs" || item.key === "categories") {
      setHomeSection(item.key);
    }
    if (item.key === "home" && pathname === "/") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-slate-200/90 bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_28px_-10px_rgba(16,43,85,0.14)] backdrop-blur-md lg:hidden"
    >
      <ul className="mx-auto grid h-[64px] max-w-xl grid-cols-5 items-center px-1.5 sm:px-4">
        {BOTTOM_NAV_ITEMS.map((item) => {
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
                {/* Rounded Active Indicator Pill */}
                <span
                  aria-hidden="true"
                  className={`flex h-7 w-11 items-center justify-center rounded-full transition-all duration-200 ${
                    isActive
                      ? "bg-[#EFF7FF] text-[#0866F5] scale-100"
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
