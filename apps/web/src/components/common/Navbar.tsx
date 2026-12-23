"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import {
  Menu,
  X,
  ChevronDown,
  ChevronRight,
  ArrowRight,
} from "lucide-react";
import { BrandLogo, useSiteConfig } from "@/features/content/components/SiteConfigContext";
import {
  getAuthenticatedCandidate,
  isCandidateVerified,
  type AuthUser,
} from "@/features/auth/services/auth.service";
import {
  JOB_CATEGORIES,
  ORGANIZATION_GROUPS,
  dispatchJobFilter,
} from "@/data/home-data";

type DropdownKey = "organizations" | "categories" | "resources" | "about" | null;
type ActiveNavKey = "home" | "organizations" | "categories" | "resources" | "about";

const RESOURCE_LINKS = [
  { label: "Latest IT Notifications", href: "#latest-jobs" },
  { label: "How Job Setu Works", href: "#how-it-works" },
  { label: "Platform Statistics", href: "#statistics" },
  { label: "Email Job Alerts", href: "#job-alerts" },
];

const ABOUT_LINKS = [
  { label: "Why Choose Job Setu", href: "#why-choose" },
  { label: "Official Sources & Disclaimer", href: "#disclaimer" },
  { label: "Contact Us", href: "#footer" },
];

export function Navbar() {
  const siteConfig = useSiteConfig();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<DropdownKey>(null);
  const [activeNav, setActiveNav] = useState<ActiveNavKey>("home");
  const [isScrolled, setIsScrolled] = useState(false);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const navRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    let mounted = true;
    getAuthenticatedCandidate()
      .then((me) => {
        if (mounted && me?.user && isCandidateVerified(me.user)) {
          setAuthUser(me.user);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 12);

      const sections: { id: string; key: ActiveNavKey }[] = [
        { id: "why-choose", key: "about" },
        { id: "job-alerts", key: "resources" },
        { id: "statistics", key: "resources" },
        { id: "how-it-works", key: "resources" },
        { id: "organizations", key: "organizations" },
        { id: "categories", key: "categories" },
        { id: "latest-jobs", key: "home" },
      ];

      if (window.scrollY < 220) {
        setActiveNav("home");
        return;
      }

      for (const sec of sections) {
        const el = document.getElementById(sec.id);
        if (el) {
          const rect = el.getBoundingClientRect();
          if (rect.top <= 160 && rect.bottom >= 120) {
            setActiveNav(sec.key);
            return;
          }
        }
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();

    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (e.key === "Escape") {
      setIsMobileMenuOpen(false);
      setOpenDropdown(null);
    }
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(event.target as Node)) {
        setOpenDropdown(null);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [handleKeyDown]);

  const closeAllMenus = () => {
    setIsMobileMenuOpen(false);
    setOpenDropdown(null);
  };

  return (
    <header
      ref={navRef}
      className={`sticky top-0 z-50 w-full transition-all duration-300 ${
        isScrolled
          ? "border-b border-slate-200/90 bg-white/95 shadow-[0_12px_32px_-20px_rgba(16,43,85,0.28)] backdrop-blur-md"
          : "border-b border-slate-200/75 bg-white/95 backdrop-blur-md"
      }`}
    >
      {/* Indian Civic Tricolour Accent */}
      <div
        aria-hidden="true"
        className="h-[3px] w-full bg-gradient-to-r from-[#FF8A00] via-slate-100 to-[#12B76A]"
      />

      <div className="mx-auto max-w-[1640px] px-4 sm:px-8 lg:px-12">
        <div className="flex h-[82px] items-center justify-between gap-4 lg:h-[92px]">
          {/* Job Setu Logo */}
          <Link
            href="/"
            aria-label={`${siteConfig.site_name} Home`}
            className="flex shrink-0 items-center rounded-2xl py-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866F5]"
          >
            <BrandLogo
              altSuffix="Government IT Jobs Platform"
              width={360}
              height={100}
              priority
              className="h-[58px] w-auto object-contain transition-transform duration-200 hover:scale-[1.02] sm:h-[66px] lg:h-[74px]"
            />
          </Link>

          {/* Desktop Navigation */}
          <nav
            className="hidden items-center gap-1.5 rounded-full border border-[#DCE6F5] bg-[#F4F8FF]/90 px-2 py-1.5 shadow-[0_4px_16px_-6px_rgba(16,43,85,0.08),inset_0_1px_1px_rgba(255,255,255,0.9)] lg:flex xl:gap-3 xl:px-2.5"
            aria-label="Main navigation"
          >
            <Link
              href="/"
              onClick={() => setActiveNav("home")}
              aria-current={activeNav === "home" ? "page" : undefined}
              className={`inline-flex h-10 items-center whitespace-nowrap rounded-full px-4 text-sm transition-all duration-200 xl:px-6 ${
                activeNav === "home"
                  ? "bg-white font-bold text-[#0866F5] shadow-[0_2px_10px_-2px_rgba(8,102,245,0.2)] ring-1 ring-[#0866F5]/12"
                  : "font-semibold text-[#102B55] hover:bg-white/80 hover:text-[#0866F5]"
              }`}
            >
              Home
            </Link>

            {/* Organizations Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() =>
                  setOpenDropdown((prev) =>
                    prev === "organizations" ? null : "organizations",
                  )
                }
                aria-expanded={openDropdown === "organizations"}
                className={`inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-sm transition-all duration-200 xl:px-6 ${
                  activeNav === "organizations" || openDropdown === "organizations"
                    ? "bg-white font-bold text-[#0866F5] shadow-[0_2px_10px_-2px_rgba(8,102,245,0.2)] ring-1 ring-[#0866F5]/12"
                    : "font-semibold text-[#102B55] hover:bg-white/80 hover:text-[#0866F5]"
                }`}
              >
                <span>Organizations</span>
                <ChevronDown
                  className={`h-4 w-4 transition-transform duration-200 ${
                    openDropdown === "organizations" ? "rotate-180" : ""
                  }`}
                  aria-hidden="true"
                />
              </button>

              {openDropdown === "organizations" && (
                <div className="absolute left-0 top-full mt-3 w-80 rounded-2xl border border-[#DCE6F5] bg-white p-2 shadow-[0_24px_48px_-18px_rgba(16,43,85,0.22)] animate-fade-in">
                  {ORGANIZATION_GROUPS.map((org) => (
                    <button
                      key={org.id}
                      type="button"
                      onClick={() => {
                        setActiveNav("organizations");
                        closeAllMenus();
                        dispatchJobFilter({ organization: org.title });
                      }}
                      className="flex w-full flex-col rounded-xl px-3.5 py-2.5 text-left transition-colors hover:bg-[#EFF7FF]"
                    >
                      <span className="text-sm font-bold text-[#102B55]">
                        {org.title}
                      </span>
                      <span className="text-xs text-slate-500">
                        {org.subtitle}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Job Categories Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() =>
                  setOpenDropdown((prev) =>
                    prev === "categories" ? null : "categories",
                  )
                }
                aria-expanded={openDropdown === "categories"}
                className={`inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-sm transition-all duration-200 xl:px-6 ${
                  activeNav === "categories" || openDropdown === "categories"
                    ? "bg-white font-bold text-[#0866F5] shadow-[0_2px_10px_-2px_rgba(8,102,245,0.2)] ring-1 ring-[#0866F5]/12"
                    : "font-semibold text-[#102B55] hover:bg-white/80 hover:text-[#0866F5]"
                }`}
              >
                <span>Job Categories</span>
                <ChevronDown
                  className={`h-4 w-4 transition-transform duration-200 ${
                    openDropdown === "categories" ? "rotate-180" : ""
                  }`}
                  aria-hidden="true"
                />
              </button>

              {openDropdown === "categories" && (
                <div className="absolute left-0 top-full mt-3 grid w-[440px] grid-cols-2 gap-1 rounded-2xl border border-[#DCE6F5] bg-white p-2.5 shadow-[0_24px_48px_-18px_rgba(16,43,85,0.22)] animate-fade-in">
                  {JOB_CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setActiveNav("categories");
                        closeAllMenus();
                        dispatchJobFilter({ category: cat.title });
                      }}
                      className="rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-[#EFF7FF]"
                    >
                      <span className="block text-sm font-bold text-[#102B55]">
                        {cat.title}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Resources Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() =>
                  setOpenDropdown((prev) =>
                    prev === "resources" ? null : "resources",
                  )
                }
                aria-expanded={openDropdown === "resources"}
                className={`inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-sm transition-all duration-200 xl:px-6 ${
                  activeNav === "resources" || openDropdown === "resources"
                    ? "bg-white font-bold text-[#0866F5] shadow-[0_2px_10px_-2px_rgba(8,102,245,0.2)] ring-1 ring-[#0866F5]/12"
                    : "font-semibold text-[#102B55] hover:bg-white/80 hover:text-[#0866F5]"
                }`}
              >
                <span>Resources</span>
                <ChevronDown
                  className={`h-4 w-4 transition-transform duration-200 ${
                    openDropdown === "resources" ? "rotate-180" : ""
                  }`}
                  aria-hidden="true"
                />
              </button>

              {openDropdown === "resources" && (
                <div className="absolute left-0 top-full mt-3 w-60 rounded-2xl border border-[#DCE6F5] bg-white p-2 shadow-[0_24px_48px_-18px_rgba(16,43,85,0.22)] animate-fade-in">
                  {RESOURCE_LINKS.map((item) => (
                    <a
                      key={item.label}
                      href={item.href}
                      onClick={() => {
                        setActiveNav("resources");
                        closeAllMenus();
                      }}
                      className="block rounded-xl px-3.5 py-2.5 text-sm font-semibold text-[#102B55] transition-colors hover:bg-[#EFF7FF] hover:text-[#0866F5]"
                    >
                      {item.label}
                    </a>
                  ))}
                </div>
              )}
            </div>

            {/* About Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() =>
                  setOpenDropdown((prev) => (prev === "about" ? null : "about"))
                }
                aria-expanded={openDropdown === "about"}
                className={`inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-sm transition-all duration-200 xl:px-6 ${
                  activeNav === "about" || openDropdown === "about"
                    ? "bg-white font-bold text-[#0866F5] shadow-[0_2px_10px_-2px_rgba(8,102,245,0.2)] ring-1 ring-[#0866F5]/12"
                    : "font-semibold text-[#102B55] hover:bg-white/80 hover:text-[#0866F5]"
                }`}
              >
                <span>About</span>
                <ChevronDown
                  className={`h-4 w-4 transition-transform duration-200 ${
                    openDropdown === "about" ? "rotate-180" : ""
                  }`}
                  aria-hidden="true"
                />
              </button>

              {openDropdown === "about" && (
                <div className="absolute right-0 top-full mt-3 w-64 rounded-2xl border border-[#DCE6F5] bg-white p-2 shadow-[0_24px_48px_-18px_rgba(16,43,85,0.22)] animate-fade-in">
                  {ABOUT_LINKS.map((item) => (
                    <a
                      key={item.label}
                      href={item.href}
                      onClick={() => {
                        setActiveNav("about");
                        closeAllMenus();
                      }}
                      className="block rounded-xl px-3.5 py-2.5 text-sm font-semibold text-[#102B55] transition-colors hover:bg-[#EFF7FF] hover:text-[#0866F5]"
                    >
                      {item.label}
                    </a>
                  ))}
                </div>
              )}
            </div>
          </nav>

          {/* Desktop Right Actions */}
          <div className="hidden shrink-0 items-center gap-3 lg:flex">
            {authUser ? (
              <>
                <Link
                  href={authUser.onboarding_completed_at ? "/profile" : "/onboarding"}
                  className="inline-flex h-11 items-center justify-center rounded-full border border-[#DCE6F5] bg-white px-5 text-sm font-bold text-[#102B55] shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0866F5] hover:bg-[#EFF7FF] hover:text-[#0866F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0866F5] focus-visible:ring-offset-2"
                >
                  {authUser.onboarding_completed_at ? "My Profile" : "Setup Profile"}
                </Link>

                <Link
                  href={authUser.onboarding_completed_at ? "/dashboard" : "/onboarding"}
                  className="group/btn inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#0866F5] px-6 text-sm font-bold whitespace-nowrap text-white shadow-[0_8px_20px_-6px_rgba(8,102,245,0.5)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#0654CC] hover:shadow-[0_12px_24px_-6px_rgba(8,102,245,0.55)] active:translate-y-0 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0866F5] focus-visible:ring-offset-2"
                >
                  <span>
                    {authUser.onboarding_completed_at ? "Dashboard" : "Continue Setup"}
                  </span>
                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-200 group-hover/btn:translate-x-0.5"
                    strokeWidth={2.3}
                    aria-hidden="true"
                  />
                </Link>
              </>
            ) : (
              <Link
                href="/login"
                className="group/btn inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#0866F5] px-6 text-sm font-bold whitespace-nowrap text-white shadow-[0_8px_20px_-6px_rgba(8,102,245,0.5)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#0654CC] hover:shadow-[0_12px_24px_-6px_rgba(8,102,245,0.55)] active:translate-y-0 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0866F5] focus-visible:ring-offset-2"
              >
                <span>Get Started</span>
                <ArrowRight
                  className="h-4 w-4 transition-transform duration-200 group-hover/btn:translate-x-0.5"
                  strokeWidth={2.3}
                  aria-hidden="true"
                />
              </Link>
            )}
          </div>

          {/* Mobile & Tablet Menu Button */}
          <div className="flex items-center lg:hidden">
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen((prev) => !prev)}
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#DCE6F5] bg-[#F8FAFF] text-[#102B55] shadow-xs transition-colors hover:border-[#0866F5]/40 hover:bg-[#EFF7FF] hover:text-[#0866F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0866F5]"
              aria-label={isMobileMenuOpen ? "Close menu" : "Open menu"}
              aria-expanded={isMobileMenuOpen}
            >
              {isMobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        <div
          className={`overflow-hidden transition-all duration-300 ease-in-out lg:hidden ${
            isMobileMenuOpen
              ? "max-h-[600px] border-t border-slate-200 py-4 opacity-100"
              : "pointer-events-none max-h-0 py-0 opacity-0"
          }`}
        >
          <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
            {[
              { label: "Home", href: "/" },
              { label: "Job Categories", href: "#categories" },
              { label: "Organizations", href: "#organizations" },
              { label: "Latest IT Jobs", href: "#latest-jobs" },
              { label: "How Job Setu Works", href: "#how-it-works" },
              { label: "Why Choose Job Setu", href: "#why-choose" },
              { label: "Email Job Alerts", href: "#job-alerts" },
            ].map((link) => (
              <Link
                key={link.label}
                href={link.href}
                onClick={closeAllMenus}
                className="flex min-h-11 items-center justify-between rounded-xl px-4 py-2.5 text-sm font-semibold text-[#102B55] transition-colors hover:bg-[#EFF7FF] hover:text-[#0866F5]"
              >
                <span>{link.label}</span>
                <ChevronRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
              </Link>
            ))}
          </nav>

          <div className="mt-4 flex flex-col gap-2.5 border-t border-slate-100 pt-4">
            {authUser ? (
              <>
                <Link
                  href={authUser.onboarding_completed_at ? "/profile" : "/onboarding"}
                  onClick={closeAllMenus}
                  className="inline-flex h-11.5 items-center justify-center rounded-full border border-[#DCE6F5] bg-white text-sm font-bold text-[#102B55] transition-colors hover:border-[#0866F5] hover:bg-[#EFF7FF] hover:text-[#0866F5]"
                >
                  {authUser.onboarding_completed_at ? "My Profile" : "Setup Profile"}
                </Link>

                <Link
                  href={authUser.onboarding_completed_at ? "/dashboard" : "/onboarding"}
                  onClick={closeAllMenus}
                  className="group/btn inline-flex h-11.5 items-center justify-center gap-2 rounded-full bg-[#0866F5] text-sm font-bold text-white shadow-[0_8px_20px_-6px_rgba(8,102,245,0.45)] transition-all hover:bg-[#0654CC]"
                >
                  <span>
                    {authUser.onboarding_completed_at ? "Go to Dashboard" : "Continue Setup"}
                  </span>
                  <ArrowRight className="h-4 w-4" strokeWidth={2.3} />
                </Link>
              </>
            ) : (
              <Link
                href="/login"
                onClick={closeAllMenus}
                className="group/btn inline-flex h-11.5 items-center justify-center gap-2 rounded-full bg-[#0866F5] text-sm font-bold text-white shadow-[0_8px_20px_-6px_rgba(8,102,245,0.45)] transition-all hover:bg-[#0654CC]"
              >
                <span>Get Started</span>
                <ArrowRight className="h-4 w-4" strokeWidth={2.3} />
              </Link>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
