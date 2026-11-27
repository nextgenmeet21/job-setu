"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Search,
  Menu,
  X,
  ChevronDown,
  ChevronRight,
} from "lucide-react";

export function Navbar() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [navSearchQuery, setNavSearchQuery] = useState("");
  const [isScrolled, setIsScrolled] = useState(false);

  // Monitor scroll for subtle shadow & backdrop blur transition
  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 15);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();

    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Keyboard accessibility: Close mobile menu & search on Escape key
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (e.key === "Escape") {
      setIsMobileMenuOpen(false);
      setIsSearchOpen(false);
    }
  }, []);

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

  const navLinks = [
    { label: "Home", href: "/", active: true },
    { label: "Organizations", href: "#organizations", dropdown: true },
    { label: "Resources", href: "#categories", dropdown: true },
    { label: "About", href: "#why-choose", dropdown: true },
  ];

  const closeMobileMenu = () => setIsMobileMenuOpen(false);

  return (
    <header
      className={`sticky top-0 z-50 w-full transition-all duration-300 ${
        isScrolled
          ? "border-b border-slate-200/90 bg-white/95 shadow-md backdrop-blur-md"
          : "border-b border-slate-200 bg-white shadow-xs"
      }`}
    >
      <div className="mx-auto max-w-[1900px] px-4 sm:px-8 lg:px-12">
        <div className="flex min-h-[72px] sm:min-h-[120px] xl:min-h-[140px] items-center justify-between gap-3 sm:gap-7 lg:gap-9">

          {/* Job Setu Logo */}
          <Link
            href="/"
            aria-label="Job Setu Home"
            className="shrink-0 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
          >
            <Image
              src="/job-setu-logo.png"
              alt="Job Setu - Government IT Jobs Platform"
              width={440}
              height={100}
              priority
              className="h-[46px] sm:h-[90px] xl:h-[112px] max-w-[185px] sm:max-w-none w-auto object-contain transition-all"
            />
          </Link>

          {/* Vertical Divider */}
          <div className="hidden h-[82px] w-px shrink-0 bg-[#0F172A]/20 lg:block" />

          {/* Desktop Navigation */}
          <nav
            className="hidden flex-1 items-center justify-center gap-3 xl:flex 2xl:gap-5"
            aria-label="Main navigation"
          >
            {navLinks.map((link) => (
              <Link
                key={link.label}
                href={link.href}
                aria-current={link.active ? "page" : undefined}
                className={`relative inline-flex items-center gap-2 whitespace-nowrap rounded-lg px-5 py-4 2xl:px-6 text-[18px] font-semibold transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                  link.active
                    ? "bg-transparent text-[#2563EB] after:absolute after:bottom-0 after:left-5 after:right-5 after:h-[3px] after:rounded-full after:bg-[#2563EB]"
                    : "text-[#0F172A] hover:bg-[#F8FAFC] hover:text-[#2563EB]"
                }`}
              >
                {link.label}
                {link.dropdown && (
                  <ChevronDown className="h-5 w-5" aria-hidden="true" />
                )}
              </Link>
            ))}
          </nav>

          {/* Desktop Actions */}
          <div className="hidden shrink-0 items-center gap-5 xl:flex">

            {/* Search Toggle */}
            <button
              type="button"
              onClick={() => setIsSearchOpen(!isSearchOpen)}
              className="inline-flex h-[54px] w-[54px] items-center justify-center rounded-full text-[#0F172A] transition-all duration-200 hover:bg-[#F1F5F9] hover:text-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              aria-label="Toggle job search"
              aria-expanded={isSearchOpen}
            >
              <Search className="h-[30px] w-[30px]" strokeWidth={2.2} />
            </button>

            {/* Login CTA */}
            <Link
              href="#login"
              className="inline-flex h-[56px] min-h-[56px] items-center justify-center rounded-lg border border-[#2563EB] px-9 text-[18px] font-semibold text-[#2563EB] transition-all duration-200 hover:bg-blue-50 focus:outline-none focus:ring-2 focus:ring-[#2563EB] focus:ring-offset-2"
            >
              Login
            </Link>

            {/* Create Account CTA */}
            <Link
              href="#create-account"
              className="inline-flex h-[58px] min-h-[58px] items-center justify-center whitespace-nowrap rounded-lg bg-[#2563EB] px-9 text-[18px] font-semibold text-white shadow-sm transition-all duration-200 hover:bg-[#1D4ED8] hover:shadow-md focus:outline-none focus:ring-2 focus:ring-[#2563EB] focus:ring-offset-2"
            >
              Create Free Account
            </Link>
          </div>

          {/* Mobile and Tablet Action Buttons */}
          <div className="flex items-center gap-1.5 sm:gap-3 xl:hidden">
            <button
              type="button"
              onClick={() => setIsSearchOpen(!isSearchOpen)}
              className="rounded-lg p-2.5 sm:p-3 text-[#0F172A] transition-colors hover:bg-[#F1F5F9] hover:text-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              aria-label="Toggle search"
              aria-expanded={isSearchOpen}
            >
              <Search className="h-5 w-5 sm:h-6 sm:w-6" />
            </button>

            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="rounded-lg p-2.5 sm:p-3 text-[#0F172A] transition-colors hover:bg-[#F1F5F9] hover:text-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              aria-label={isMobileMenuOpen ? "Close menu" : "Open menu"}
              aria-expanded={isMobileMenuOpen}
            >
              {isMobileMenuOpen ? (
                <X className="h-6 w-6 sm:h-7 sm:w-7" />
              ) : (
                <Menu className="h-6 w-6 sm:h-7 sm:w-7" />
              )}
            </button>
          </div>
        </div>

        {/* Expandable Search Input Container */}
        {isSearchOpen && (
          <div className="border-t border-slate-100 py-3 sm:py-4 animate-fade-in">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setIsSearchOpen(false);
              }}
              className="mx-auto flex max-w-3xl items-center gap-2 sm:gap-3"
            >
              <input
                type="text"
                placeholder="Search government IT jobs..."
                value={navSearchQuery}
                onChange={(e) => setNavSearchQuery(e.target.value)}
                autoFocus
                className="min-w-0 flex-1 rounded-lg border border-slate-200 px-3.5 sm:px-5 py-2.5 sm:py-3.5 text-sm sm:text-base text-slate-900 outline-none transition focus:border-[#2563EB] focus:ring-2 focus:ring-blue-100"
              />

              <button
                type="submit"
                className="shrink-0 rounded-lg bg-[#2563EB] px-4 sm:px-7 py-2.5 sm:py-3.5 text-sm sm:text-base font-semibold text-white transition-all hover:bg-[#1D4ED8]"
              >
                Search
              </button>

              <button
                type="button"
                onClick={() => setIsSearchOpen(false)}
                className="shrink-0 rounded-lg p-2 sm:p-3 text-slate-500 hover:bg-slate-100 transition-colors"
                aria-label="Close search"
              >
                <X className="h-5 w-5 sm:h-6 sm:w-6" />
              </button>
            </form>
          </div>
        )}

        {/* Smooth Mobile Navigation Drawer */}
        <div
          className={`overflow-hidden border-t border-slate-200 bg-white transition-all duration-300 ease-in-out xl:hidden ${
            isMobileMenuOpen
              ? "max-h-[520px] opacity-100 py-4"
              : "max-h-0 opacity-0 py-0 pointer-events-none"
          }`}
        >
          <nav
            className="flex flex-col gap-1.5"
            aria-label="Mobile navigation"
          >
            {navLinks.map((link) => (
              <Link
                key={link.label}
                href={link.href}
                onClick={closeMobileMenu}
                aria-current={link.active ? "page" : undefined}
                className={`flex items-center justify-between rounded-lg px-4 py-3 text-base font-semibold transition-colors ${
                  link.active
                    ? "bg-blue-50 text-[#2563EB]"
                    : "text-[#0F172A] hover:bg-blue-50 hover:text-[#2563EB]"
                }`}
              >
                <span>{link.label}</span>
                <ChevronRight className="h-5 w-5 text-slate-400" aria-hidden="true" />
              </Link>
            ))}
          </nav>

          <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 px-2 pt-4">
            <Link
              href="#login"
              onClick={closeMobileMenu}
              className="rounded-lg border border-[#2563EB] py-3.5 text-center text-base font-semibold text-[#2563EB] transition-colors hover:bg-blue-50 active:bg-blue-100"
            >
              Login
            </Link>

            <Link
              href="#create-account"
              onClick={closeMobileMenu}
              className="rounded-lg bg-[#2563EB] py-3.5 text-center text-base font-semibold text-white shadow-sm transition-colors hover:bg-[#1D4ED8] active:bg-[#1E40AF]"
            >
              Create Free Account
            </Link>
          </div>
        </div>
      </div>
    </header>
  );
}
