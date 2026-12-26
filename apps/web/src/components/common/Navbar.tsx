"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Menu,
  X,
  ChevronRight,
  ArrowRight,
} from "lucide-react";
import { BrandLogo, useSiteConfig } from "@/features/content/components/SiteConfigContext";
import { useVerifiedCandidate } from "@/features/auth/hooks/useVerifiedCandidate";

type ActiveNavKey = "home" | "jobs" | "features" | "how-it-works" | "about";

const NAV_ITEMS: Array<{ key: ActiveNavKey; label: string; href: string }> = [
  { key: "home", label: "Home", href: "/" },
  { key: "jobs", label: "Jobs", href: "/jobs" },
  { key: "how-it-works", label: "How It Works", href: "/how-it-works" },
  { key: "features", label: "Features", href: "/features" },
  { key: "about", label: "About Us", href: "/about" },
];

export function Navbar() {
  const pathname = usePathname();
  const siteConfig = useSiteConfig();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const { authUser, portalHref } = useVerifiedCandidate();

  const currentActiveNav: ActiveNavKey | null =
    pathname === "/"
      ? "home"
      : pathname?.startsWith("/jobs")
        ? "jobs"
        : pathname?.startsWith("/how-it-works")
          ? "how-it-works"
          : pathname?.startsWith("/features")
            ? "features"
            : pathname?.startsWith("/about")
              ? "about"
              : null;

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 12);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();

    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (e.key === "Escape") {
      setIsMobileMenuOpen(false);
    }
  }, []);

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

  const closeAllMenus = () => {
    setIsMobileMenuOpen(false);
  };

  return (
    <header
      className={`sticky top-0 z-50 w-full transition-all duration-300 ${
        isScrolled
          ? "border-b border-slate-200/90 bg-white/95 shadow-[0_12px_32px_-20px_rgba(11,25,44,0.28)] backdrop-blur-md"
          : "border-b border-slate-200/75 bg-white/95 backdrop-blur-md"
      }`}
    >
      {/* Indian Civic Tricolour Accent */}
      <div
        aria-hidden="true"
        className="h-[3px] w-full bg-gradient-to-r from-[#F97316] via-slate-100 to-[#10B981]"
      />

      <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12">
        <div className="flex h-[86px] items-center justify-between gap-4 lg:h-[98px]">
          {/* Job Setu Logo */}
          <Link
            href="/"
            aria-label={`${siteConfig.site_name} Home`}
            className="flex shrink-0 items-center py-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-xl"
          >
            <BrandLogo
              altSuffix="Government IT Jobs Platform"
              width={260}
              height={88}
              priority
              className="h-[62px] w-auto max-w-full object-contain object-left sm:h-[72px] lg:h-[82px]"
            />
          </Link>

          {/* Desktop Navigation */}
          <nav
            className="hidden items-center gap-1.5 rounded-full border border-[#DCE6F5] bg-[#F4F8FF]/90 px-2 py-1.5 shadow-[0_4px_16px_-6px_rgba(11,25,44,0.08),inset_0_1px_1px_rgba(255,255,255,0.9)] lg:flex xl:gap-2.5 xl:px-2.5"
            aria-label="Main navigation"
          >
            {NAV_ITEMS.map((item) => {
              const active = currentActiveNav === item.key;
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  onClick={closeAllMenus}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex h-10 items-center whitespace-nowrap rounded-full px-4 text-sm transition-colors duration-200 xl:px-6 ${
                    active
                      ? "border border-[#DCE6F5] bg-white font-bold text-[#2563EB] shadow-[0_2px_10px_-2px_rgba(37,99,235,0.2)]"
                      : "border border-transparent font-semibold text-[#0B192C] hover:bg-slate-200/50"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Desktop Right Actions */}
          <div className="hidden shrink-0 items-center gap-3 lg:flex">
            {authUser ? (
              <>
                <Link
                  href={authUser.onboarding_completed_at ? "/profile" : "/onboarding"}
                  className="inline-flex h-11 items-center justify-center rounded-full border border-[#DCE6F5] bg-white px-5 text-sm font-bold text-[#0B192C] shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#2563EB] hover:bg-[#EFF6FF] hover:text-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2"
                >
                  {authUser.onboarding_completed_at ? "My Profile" : "Setup Profile"}
                </Link>

                <Link
                  href={portalHref}
                  className="group/btn inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#2563EB] px-6 text-sm font-bold whitespace-nowrap text-white shadow-[0_8px_20px_-6px_rgba(37,99,235,0.5)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#1D4ED8] hover:shadow-[0_12px_24px_-6px_rgba(37,99,235,0.55)] active:translate-y-0 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2"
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
                className="group/btn inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#2563EB] px-6 text-sm font-bold whitespace-nowrap text-white shadow-[0_8px_20px_-6px_rgba(37,99,235,0.5)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#1D4ED8] hover:shadow-[0_12px_24px_-6px_rgba(37,99,235,0.55)] active:translate-y-0 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2"
              >
                <span>Find my jobs</span>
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
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#DCE6F5] bg-[#F8FAFF] text-[#0B192C] shadow-xs transition-colors hover:border-[#2563EB]/40 hover:bg-[#EFF6FF] hover:text-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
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
            {NAV_ITEMS.map((item) => {
              const active = currentActiveNav === item.key;
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  onClick={closeAllMenus}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-11 items-center justify-between rounded-xl px-4 py-2.5 text-sm transition-colors ${
                    active
                      ? "border border-[#DCE6F5] bg-white font-bold text-[#2563EB] shadow-xs"
                      : "border border-transparent font-semibold text-[#0B192C] hover:bg-slate-100"
                  }`}
                >
                  <span>{item.label}</span>
                  <ChevronRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
                </Link>
              );
            })}
          </nav>

          <div className="mt-4 flex flex-col gap-2.5 border-t border-slate-100 pt-4">
            {authUser ? (
              <>
                <Link
                  href={authUser.onboarding_completed_at ? "/profile" : "/onboarding"}
                  onClick={closeAllMenus}
                  className="inline-flex h-11.5 items-center justify-center rounded-full border border-[#DCE6F5] bg-white text-sm font-bold text-[#0B192C] transition-colors hover:border-[#2563EB] hover:bg-[#EFF6FF] hover:text-[#2563EB]"
                >
                  {authUser.onboarding_completed_at ? "My Profile" : "Setup Profile"}
                </Link>

                <Link
                  href={portalHref}
                  onClick={closeAllMenus}
                  className="group/btn inline-flex h-11.5 items-center justify-center gap-2 rounded-full bg-[#2563EB] text-sm font-bold text-white shadow-[0_8px_20px_-6px_rgba(37,99,235,0.45)] transition-all hover:bg-[#1D4ED8]"
                >
                  <span>
                    {authUser.onboarding_completed_at ? "Dashboard" : "Continue Setup"}
                  </span>
                  <ArrowRight className="h-4 w-4" strokeWidth={2.3} />
                </Link>
              </>
            ) : (
              <Link
                href="/login"
                onClick={closeAllMenus}
                className="group/btn inline-flex h-11.5 items-center justify-center gap-2 rounded-full bg-[#2563EB] text-sm font-bold text-white shadow-[0_8px_20px_-6px_rgba(37,99,235,0.45)] transition-all hover:bg-[#1D4ED8]"
              >
                <span>Find my jobs</span>
                <ArrowRight className="h-4 w-4" strokeWidth={2.3} />
              </Link>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
