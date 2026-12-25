"use client";

import { useState, useEffect, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Bell,
  Building2,
  CalendarDays,
  CheckCircle2,
  Compass,
  FileCheck2,
  IndianRupee,
  Landmark,
  Search,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import {
  JOB_CATEGORIES,
  ORGANIZATION_GROUPS,
} from "@/data/home-data";
import { useSiteConfig } from "@/features/content/components/SiteConfigContext";
import { useLanguage } from "@/features/content/components/LanguageContext";
import { useVerifiedCandidate } from "@/features/auth/hooks/useVerifiedCandidate";

const ROTATING_TRACKS = [
  "Central & State",
  "PSU & Banking",
  "Cyber Security",
  "Software & Cloud",
  "Research & IT",
];

const PORTAL_NAV_ITEMS = [
  { label: "IT Domains", icon: Compass, active: true },
  { label: "Hiring Sectors", icon: Landmark, active: false },
  { label: "Eligibility Engine", icon: SlidersHorizontal, active: false },
  { label: "Official Gazettes", icon: FileCheck2, active: false },
  { label: "Deadline Alerts", icon: Bell, active: false },
];

export function HeroSection() {
  const router = useRouter();
  const { pages_copy } = useSiteConfig();
  const { t } = useLanguage();
  const { authUser, portalHref } = useVerifiedCandidate();
  const homeCopy = pages_copy.home;
  const [wordIndex, setWordIndex] = useState(0);
  const [heroSearch, setHeroSearch] = useState("");
  const [activeTab, setActiveTab] = useState<"domains" | "sectors">("domains");

  useEffect(() => {
    const timer = setInterval(() => {
      setWordIndex((prev) => (prev + 1) % ROTATING_TRACKS.length);
    }, 2600);
    return () => clearInterval(timer);
  }, []);

  const handleHeroSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = heroSearch.trim();
    router.push(trimmed ? `/jobs?search=${encodeURIComponent(trimmed)}` : "/jobs");
  };

  return (
    <section className="relative overflow-clip bg-[linear-gradient(180deg,#EFF7FF_0%,#FFFFFF_72%)] pt-6 pb-8 sm:pt-8 sm:pb-10 lg:pt-9 lg:pb-11">
      {/* Subtle Architectural Grid + Soft Ambient Glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="animate-float-slow absolute -top-36 -left-36 h-[26rem] w-[26rem] rounded-full bg-[#0866F5]/10 blur-[110px]" />
        <div
          className="animate-float-slow absolute top-16 -right-36 h-[24rem] w-[24rem] rounded-full bg-[#FF8A00]/8 blur-[110px]"
          style={{ animationDelay: "2s" }}
        />
      </div>
      <div
        aria-hidden="true"
        className="grid-bg pointer-events-none absolute inset-x-0 top-0 h-[34rem] opacity-80"
      />

      <div className="relative mx-auto max-w-[1640px] px-4 text-center sm:px-8 lg:px-12">
        {/* Eyebrow Pill */}
        <div className="animate-rise mx-auto mb-4 inline-flex items-center gap-2 rounded-full border border-[#0866F5]/20 bg-white/95 px-4 py-1 text-xs font-bold text-[#0866F5] sm:text-sm">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#12B76A] opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-[#12B76A]" />
          </span>
          <span>{homeCopy.hero_badge}</span>
        </div>

        {/* Centered Editorial Display Headline */}
        <h1 className="mx-auto max-w-5xl font-display text-[clamp(2rem,4.6vw,3.9rem)] font-extrabold leading-[1.08] tracking-[-0.035em] text-balance text-[#0B192C]">
          <span className="animate-rise block">
            Discover{" "}
            <span
              key={ROTATING_TRACKS[wordIndex]}
              className="inline-block bg-gradient-to-r from-[#0866F5] via-[#2563EB] to-[#0866F5] bg-clip-text text-transparent animate-fade-in"
            >
              {ROTATING_TRACKS[wordIndex]}
            </span>
          </span>
          <span className="animate-rise animation-delay-100 block">
            Government IT Jobs{" "}
            <span className="relative inline-block text-[#0866F5]">
              Across India
              <span
                aria-hidden="true"
                className="absolute -bottom-1 left-0 h-[4px] w-3/4 rounded-full bg-[#FF8A00] sm:-bottom-1.5 sm:h-[5px]"
              />
            </span>
          </span>
        </h1>

        {/* Supporting Copy */}
        <p className="animate-rise animation-delay-200 mx-auto mt-4 max-w-2xl text-sm font-medium leading-relaxed text-slate-600 text-pretty sm:text-base md:text-lg">
          {homeCopy.hero_subtitle}
        </p>

        {/* Primary & Secondary Pill CTAs */}
        <div className="animate-rise animation-delay-300 mt-6 flex flex-wrap items-center justify-center gap-3.5">
          <a
            href="#latest-jobs"
            className="group/btn inline-flex h-12 items-center justify-center gap-2.5 rounded-full bg-[#0B192C] pr-1.5 pl-6 text-sm font-bold whitespace-nowrap text-white transition-colors duration-300 hover:bg-[#0866F5] sm:text-base"
          >
            <Compass className="h-4 w-4" aria-hidden="true" />
            <span>{homeCopy.hero_primary_cta}</span>
            <span
              aria-hidden="true"
              className="grid h-9 w-9 place-items-center rounded-full bg-[#0866F5] text-white transition-all duration-500 group-hover/btn:rotate-45 group-hover/btn:bg-white group-hover/btn:text-[#0866F5]"
            >
              <ArrowUpRight className="h-4 w-4" />
            </span>
          </a>

          <Link
            href={portalHref}
            className="inline-flex h-12 items-center justify-center rounded-full border border-[#0866F5] bg-white px-7 text-sm font-bold text-[#0866F5] transition-colors duration-200 hover:bg-[#EFF7FF] sm:text-base"
          >
            {authUser
              ? authUser.onboarding_completed_at
                ? "Dashboard"
                : "Continue Setup"
              : homeCopy.hero_secondary_cta}
          </Link>
        </div>

        {/* 3-Item Trust Strip */}
        <div className="animate-rise animation-delay-300 mt-5 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-bold text-[#0B192C] sm:text-sm">
          <span className="inline-flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#12B76A]" aria-hidden="true" />
            {t("hero.verified")}
          </span>
          <span
            className="hidden h-3.5 w-px bg-slate-300 sm:inline-block"
            aria-hidden="true"
          />
          <span className="inline-flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-[#FF8A00]" aria-hidden="true" />
            {t("hero.daily")}
          </span>
          <span
            className="hidden h-3.5 w-px bg-slate-300 sm:inline-block"
            aria-hidden="true"
          />
          <span className="inline-flex items-center gap-2">
            <IndianRupee className="h-4 w-4 text-[#0866F5]" aria-hidden="true" />
            {t("hero.free")}
          </span>
        </div>

        {/* Interactive Portal Showcase Frame (tightened to fit cleanly above fold on 1440px) */}
        <div className="relative mx-auto mt-8 max-w-[66rem] pb-3 md:mt-9 md:px-14 lg:px-20">
          <div className="animate-rise animation-delay-300 overflow-hidden rounded-2xl border border-slate-200/80 bg-white text-left shadow-[0_18px_45px_-28px_rgba(11,25,44,0.22)]">
            {/* Browser Top Chrome */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-[#F8FAFC] px-4 py-2.5">
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#0B192C]/20" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#0B192C]/20" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#0B192C]/20" />
              </div>

              <div className="mx-auto flex w-full max-w-xs items-center justify-center gap-1.5 rounded-lg border border-slate-200/80 bg-white px-3 py-1 text-[11px] font-semibold text-slate-500">
                <Search className="h-3 w-3 text-[#0866F5]" aria-hidden="true" />
                <span>portal.jobsetu.in/discover</span>
              </div>

              <span className="hidden items-center gap-1.5 rounded-full bg-[#12B76A]/10 px-2.5 py-0.5 text-[11px] font-bold text-[#12B76A] sm:inline-flex">
                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                Official .gov.in Links
              </span>
            </div>

            {/* Browser Interior */}
            <div className="grid md:grid-cols-[13rem_1fr]">
              {/* Mini Portal Sidebar */}
              <aside className="hidden border-r border-slate-200/80 bg-[#F8FAFC] p-3.5 md:block">
                <div className="flex items-center gap-2 font-display text-sm font-extrabold text-[#0B192C]">
                  <span className="grid h-7 w-7 place-items-center rounded-lg bg-[#0866F5] text-white">
                    <Landmark className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <span>Job Setu Portal</span>
                </div>

                <ul className="mt-4 space-y-1 text-xs">
                  {PORTAL_NAV_ITEMS.map((item) => {
                    const Icon = item.icon;
                    return (
                      <li
                        key={item.label}
                        className={`flex items-center gap-2.5 rounded-xl px-3 py-1.5 font-semibold ${
                          item.active
                            ? "bg-[#EFF7FF] text-[#0866F5]"
                            : "text-slate-600"
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{item.label}</span>
                      </li>
                    );
                  })}
                </ul>

                <div className="mt-4 rounded-xl border border-slate-200/80 bg-white p-2.5">
                  <p className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                    Candidate Privacy
                  </p>
                  <p className="mt-0.5 font-display text-xs font-extrabold text-[#0B192C]">
                    DPDP Act Compliant
                  </p>
                  <p className="text-[11px] font-semibold text-[#12B76A]">
                    Zero middlemen
                  </p>
                </div>
              </aside>

              {/* Main Interactive Discovery Area */}
              <div className="p-4 sm:p-5">
                <form
                  onSubmit={handleHeroSearch}
                  className="flex flex-col gap-2 rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-1.5 sm:flex-row sm:items-center"
                >
                  <div className="flex flex-1 items-center gap-2.5 px-2.5 py-1">
                    <Search
                      className="h-4 w-4 shrink-0 text-[#0866F5]"
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      value={heroSearch}
                      onChange={(e) => setHeroSearch(e.target.value)}
                      placeholder="Search by IT role, qualification, department, or city..."
                      aria-label="Search government IT jobs"
                      className="w-full min-w-0 bg-transparent text-xs font-medium text-[#0B192C] outline-none placeholder:text-slate-400 sm:text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    className="inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[#0866F5] px-4 text-xs font-bold text-white transition-colors hover:bg-[#0654cc]"
                  >
                    <span>Search Jobs</span>
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </form>

                {/* Switcher Tabs: IT Domains vs Government Sectors */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5">
                  <div className="inline-flex rounded-full border border-slate-200/80 bg-[#F8FAFC] p-1">
                    <button
                      type="button"
                      onClick={() => setActiveTab("domains")}
                      className={`cursor-pointer rounded-full px-3.5 py-1 text-xs font-bold transition-colors ${
                        activeTab === "domains"
                          ? "bg-white text-[#0866F5] border border-slate-200/70"
                          : "text-slate-600 hover:text-[#0B192C]"
                      }`}
                    >
                      IT Domains ({JOB_CATEGORIES.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab("sectors")}
                      className={`cursor-pointer rounded-full px-3.5 py-1 text-xs font-bold transition-colors ${
                        activeTab === "sectors"
                          ? "bg-white text-[#0866F5] border border-slate-200/70"
                          : "text-slate-600 hover:text-[#0B192C]"
                      }`}
                    >
                      Govt Sectors ({ORGANIZATION_GROUPS.length})
                    </button>
                  </div>

                  <span className="text-[11px] font-semibold text-slate-500">
                    Click any item to filter live notifications
                  </span>
                </div>

                {/* Quick Interactive Grid */}
                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {activeTab === "domains"
                    ? JOB_CATEGORIES.slice(0, 4).map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() =>
                            router.push(
                              `/jobs?category=${encodeURIComponent(cat.title)}`,
                            )
                          }
                          className="group flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-2.5 text-left transition-colors hover:border-[#0866F5] hover:bg-[#EFF7FF]/60"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-display text-sm font-extrabold text-[#0B192C] group-hover:text-[#0866F5]">
                              {cat.title}
                            </p>
                            <p className="truncate text-[11px] text-slate-500">
                              {cat.popularRoles.slice(0, 2).join(" • ")}
                            </p>
                          </div>
                          <ArrowUpRight
                            className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-[#0866F5]"
                            aria-hidden="true"
                          />
                        </button>
                      ))
                    : ORGANIZATION_GROUPS.slice(0, 4).map((org) => (
                        <button
                          key={org.id}
                          type="button"
                          onClick={() =>
                            router.push(
                              `/jobs?organization=${encodeURIComponent(org.title)}`,
                            )
                          }
                          className="group flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-2.5 text-left transition-colors hover:border-[#0866F5] hover:bg-[#EFF7FF]/60"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-display text-sm font-extrabold text-[#0B192C] group-hover:text-[#0866F5]">
                              {org.title}
                            </p>
                            <p className="truncate text-[11px] text-slate-500">
                              {org.notableOrgs.slice(0, 3).join(", ")}
                            </p>
                          </div>
                          <ArrowUpRight
                            className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-[#0866F5]"
                            aria-hidden="true"
                          />
                        </button>
                      ))}
                </div>
              </div>
            </div>
          </div>

          {/* Left Floating Card */}
          <div
            aria-hidden="true"
            className="animate-float-slow absolute -bottom-2 left-0 hidden w-56 -rotate-2 rounded-2xl border border-slate-200/80 bg-white p-3.5 text-left shadow-[0_14px_34px_-22px_rgba(11,25,44,0.22)] lg:block"
          >
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-[#EFF7FF] px-2.5 py-0.5 text-[10px] font-bold text-[#0866F5]">
                ELIGIBILITY ENGINE
              </span>
              <SlidersHorizontal className="h-4 w-4 text-[#12B76A]" />
            </div>
            <p className="mt-2 font-display text-sm font-extrabold text-[#0B192C]">
              Degree &amp; Age Matched
            </p>
            <p className="mt-0.5 text-xs leading-snug text-slate-500">
              AICTE/UGC degrees, category relaxation &amp; experience checked once.
            </p>
          </div>

          {/* Right Floating Card */}
          <div
            aria-hidden="true"
            className="animate-float-slow absolute right-0 -bottom-3 hidden w-56 rotate-2 rounded-2xl border border-slate-200/80 bg-[#0B192C] p-3.5 text-left text-white shadow-[0_14px_34px_-22px_rgba(11,25,44,0.35)] lg:block"
            style={{ animationDelay: "1.4s" }}
          >
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-[#0866F5]/25 px-2.5 py-0.5 text-[10px] font-bold text-blue-200">
                OFFICIAL SOURCES
              </span>
              <Building2 className="h-4 w-4 text-[#FF8A00]" />
            </div>
            <p className="mt-2 font-display text-sm font-extrabold text-white">
              Direct .gov.in Links
            </p>
            <p className="mt-0.5 text-xs leading-snug text-slate-300">
              Authentic gazette PDFs and official department recruitment portals.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
