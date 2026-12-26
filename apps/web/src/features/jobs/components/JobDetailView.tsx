"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowUpRight,
  Bookmark,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  GraduationCap,
  IndianRupee,
  Loader2,
  MapPin,
  Share2,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { Navbar } from "@/components/common/Navbar";
import { Breadcrumbs } from "@/components/common/Breadcrumbs";
import { SmartBackButton } from "@/components/common/SmartBackButton";
import { Footer } from "@/components/common/Footer";
import { AdSlot } from "@/components/common/AdSlot";
import { JobCard } from "@/components/ui/JobCard";
import type { JobListing } from "@/data/home-data";
import {
  AuthApiError,
  getAuthenticatedCandidate,
  isCandidateOnboardingCompleted,
  isCandidateVerified,
  type AuthUser,
} from "@/features/auth/services/auth.service";
import { CandidatePortalShell } from "@/features/profile/components/CandidatePortalShell";
import {
  fetchJobDetailBySlug,
  fetchRelatedJobs,
  saveJobById,
  unsaveJobById,
  type JobDetailData,
} from "@/services/stats.service";

// The API sanitises these fields; plain-text values keep their line breaks
function RichText({ value }: { value: string }) {
  const base = "mt-2 text-sm leading-relaxed text-slate-700";
  return /<\/?[a-z!][\s\S]*>/i.test(value) ? (
    <div className={`rich-text ${base}`} dangerouslySetInnerHTML={{ __html: value }} />
  ) : (
    <p className={`${base} whitespace-pre-line`}>{value}</p>
  );
}

export default function JobDetailView({
  slug,
  initialJob = null,
  initialRelated = [],
}: {
  slug: string;
  initialJob?: JobDetailData | null;
  initialRelated?: JobListing[];
}) {
  const router = useRouter();
  const [job, setJob] = useState<JobDetailData | null>(initialJob);
  const [related, setRelated] = useState<JobListing[]>(initialRelated);
  const [isLoading, setIsLoading] = useState(!initialJob);
  const [notFound, setNotFound] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [portalUser, setPortalUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    let mounted = true;
    Promise.all([
      fetchJobDetailBySlug(slug),
      fetchRelatedJobs(slug),
      getAuthenticatedCandidate().catch(() => null),
    ])
      .then(([detail, relList, me]) => {
        if (!mounted) return;
        if (
          me?.user &&
          isCandidateVerified(me.user) &&
          isCandidateOnboardingCompleted(me.user)
        ) {
          setPortalUser(me.user);
        }
        if (!detail) {
          setNotFound(true);
        } else {
          setJob(detail);
          setIsSaved(detail.is_saved);
          setRelated(relList);
        }
        setIsLoading(false);
      })
      .catch(() => {
        if (mounted) {
          // Keep the server-rendered job if only the personalised refresh fails.
          if (!initialJob) setNotFound(true);
          setIsLoading(false);
        }
      });

    return () => {
      mounted = false;
    };
  }, [slug, initialJob]);

  const handleToggleSave = async () => {
    if (!job) return;
    setIsSaving(true);
    try {
      if (isSaved) {
        await unsaveJobById(job.id);
        setIsSaved(false);
      } else {
        await saveJobById(job.id);
        setIsSaved(true);
      }
    } catch (err) {
      if (err instanceof AuthApiError && err.status === 401) {
        router.push("/login?next=saved");
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleShare = async () => {
    if (!job || typeof window === "undefined") return;
    const shareUrl = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: job.title, url: shareUrl });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    await navigator.clipboard.writeText(shareUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const applyTarget = job?.apply_url || job?.notification_url || job?.official_website;
  const backHref = portalUser ? "/dashboard/jobs" : "/jobs";

  const detailContent = (
    <>
      {isLoading ? (
        <div className="rounded-[26px] border border-slate-200 bg-white p-14 text-center shadow-xs">
          <Loader2 className="mx-auto h-9 w-9 animate-spin text-[#0866F5]" />
          <p className="mt-4 text-sm font-bold text-[#102B55]">
            Loading official recruitment notification...
          </p>
        </div>
      ) : notFound || !job ? (
        <div className="rounded-[26px] border border-slate-200 bg-white p-10 text-center shadow-xs">
          <AlertCircle className="mx-auto h-10 w-10 text-[#FF8A00]" />
          <h1 className="font-display mt-3 text-2xl font-extrabold text-[#102B55]">
            Notification Not Found
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            This recruitment drive may have been removed or unpublished.
          </p>
          <SmartBackButton
            fallbackHref={backHref}
            label="Back"
            className="mt-5 inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full bg-[#0866F5] px-6 text-sm font-bold text-white transition hover:bg-[#0654cc]"
          />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Structured Data JSON-LD (PRD Section 9) */}
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify({
                "@context": "https://schema.org",
                "@type": "JobPosting",
                title: job.title,
                description: job.eligibility_html || job.title,
                datePosted: job.published_at || undefined,
                validThrough: job.last_date || undefined,
                hiringOrganization: {
                  "@type": "Organization",
                  name: job.organization,
                  sameAs: job.official_website || undefined,
                },
                jobLocation: {
                  "@type": "Place",
                  address: {
                    "@type": "PostalAddress",
                    addressCountry: "IN",
                    addressRegion:
                      job.locations.length > 0 ? job.locations.join(", ") : "All India",
                  },
                },
              }).replace(/</g, "\\u003c"),
            }}
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <Breadcrumbs
              includeJsonLd={false}
              items={
                portalUser
                  ? [
                      { label: "Home", href: "/" },
                      { label: "Dashboard", href: "/dashboard" },
                      { label: "Jobs", href: "/dashboard/jobs" },
                      { label: job.title },
                    ]
                  : [
                      { label: "Home", href: "/" },
                      { label: "Jobs", href: "/jobs" },
                      { label: job.title },
                    ]
              }
            />
            <SmartBackButton fallbackHref={backHref} label="Back" />
          </div>

            {/* Hero Notification Card */}
            <script
              type="application/ld+json"
              dangerouslySetInnerHTML={{
                __html: JSON.stringify([
                  {
                    "@context": "https://schema.org",
                    "@type": "BreadcrumbList",
                    itemListElement: [
                      {
                        "@type": "ListItem",
                        position: 1,
                        name: "Home",
                        item: "https://jobsetu.in/",
                      },
                      {
                        "@type": "ListItem",
                        position: 2,
                        name: "Jobs",
                        item: "https://jobsetu.in/jobs",
                      },
                      {
                        "@type": "ListItem",
                        position: 3,
                        name: job.title,
                      },
                    ],
                  },
                  {
                    "@context": "https://schema.org",
                    "@type": "Organization",
                    name: job.organization,
                    url: job.official_website ?? undefined,
                  },
                ]),
              }}
            />
            <section className="relative overflow-hidden rounded-[28px] border border-[#0866F5]/15 bg-white p-6 shadow-[0_20px_50px_-30px_rgba(16,43,85,0.28)] sm:p-8">
              <div
                aria-hidden="true"
                className="grid-bg pointer-events-none absolute inset-0"
              />
              <div
                aria-hidden="true"
                className="absolute top-0 right-0 left-0 h-[3px] bg-gradient-to-r from-[#FF8A00] via-slate-100 to-[#12B76A]"
              />

              <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EFF7FF] px-3 py-1 text-xs font-bold text-[#0866F5]">
                      <Building2 className="h-3.5 w-3.5" />
                      {job.organization}
                    </span>
                    <span className="rounded-full bg-[#F5F7FA] px-3 py-1 text-xs font-bold text-[#102B55]">
                      {job.org_type}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-[#12B76A]">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Verified Official Link
                    </span>
                    {job.is_expired && (
                      <span className="rounded-full bg-red-50 px-3 py-1 text-xs font-bold text-red-700">
                        Expired
                      </span>
                    )}
                  </div>

                  <h1 className="font-display mt-3 text-2xl font-extrabold tracking-tight text-[#102B55] sm:text-4xl">
                    {job.title}
                  </h1>

                  <div className="mt-3 flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-600 sm:text-sm">
                    {job.advt_no && (
                      <span>
                        Advt No: <strong className="text-[#102B55]">{job.advt_no}</strong>
                      </span>
                    )}
                    {job.department && (
                      <span>
                        Department: <strong className="text-[#102B55]">{job.department}</strong>
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-4 w-4 text-[#0866F5]" />
                      {job.locations.length > 0 ? job.locations.join(", ") : "Pan India"}
                    </span>
                  </div>
                </div>

                {/* Primary Actions */}
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => void handleToggleSave()}
                    disabled={isSaving}
                    className={`inline-flex min-h-[46px] items-center gap-2 rounded-full border px-4 text-xs font-bold transition sm:text-sm ${
                      isSaved
                        ? "border-[#0866F5] bg-[#EFF7FF] text-[#0866F5]"
                        : "border-slate-200 bg-white text-[#102B55] hover:bg-slate-50"
                    }`}
                  >
                    <Bookmark className={`h-4 w-4 ${isSaved ? "fill-current" : ""}`} />
                    <span>{isSaved ? "Saved" : "Save Job"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleShare()}
                    className="inline-flex min-h-[46px] items-center gap-2 rounded-full border border-slate-200 bg-white px-4 text-xs font-bold text-[#102B55] hover:bg-slate-50 sm:text-sm"
                  >
                    <Share2 className="h-4 w-4" />
                    <span>{copiedLink ? "Link Copied!" : "Share"}</span>
                  </button>

                  {applyTarget && (
                    <a
                      href={applyTarget}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group/btn inline-flex min-h-[48px] items-center gap-2.5 rounded-full bg-[#102B55] pr-1.5 pl-6 text-sm font-bold text-white shadow-sm transition-colors duration-300 hover:bg-[#0866F5]"
                    >
                      <span>Apply on Official Website</span>
                      <span
                        aria-hidden="true"
                        className="grid h-8 w-8 place-items-center rounded-full bg-[#0866F5] text-white transition-all duration-500 group-hover/btn:rotate-45 group-hover/btn:bg-white group-hover/btn:text-[#0866F5]"
                      >
                        <ArrowUpRight className="h-4 w-4" />
                      </span>
                    </a>
                  )}
                </div>
              </div>
            </section>

            <div className="grid gap-6 lg:grid-cols-3">
              {/* Left 2 Columns: Key Highlights + Eligibility & Selection */}
              <div className="space-y-6 lg:col-span-2">
                {/* Key Highlights */}
                <section className="grid gap-4 sm:grid-cols-3">
                  <div className="rounded-2xl border border-slate-200 bg-white p-4">
                    <p className="text-[11px] font-bold uppercase text-slate-500">
                      Total Vacancies
                    </p>
                    <p className="font-display mt-1.5 text-2xl font-extrabold text-[#102B55]">
                      {job.total_vacancies ?? "Refer Notice"}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white p-4">
                    <p className="flex items-center gap-1 text-[11px] font-bold uppercase text-slate-500">
                      <Clock className="h-3.5 w-3.5 text-[#FF8A00]" />
                      <span>Last Date to Apply</span>
                    </p>
                    <p className="font-display mt-1.5 text-2xl font-extrabold text-[#102B55]">
                      {job.last_date ?? "Check PDF"}
                    </p>
                    {job.days_left !== null && job.days_left >= 0 && (
                      <p className="mt-0.5 text-xs font-bold text-[#FF8A00]">
                        {job.days_left} day(s) remaining
                      </p>
                    )}
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white p-4">
                    <p className="flex items-center gap-1 text-[11px] font-bold uppercase text-slate-500">
                      <IndianRupee className="h-3.5 w-3.5 text-[#12B76A]" />
                      <span>Pay Scale / Level</span>
                    </p>
                    <p className="font-display mt-1.5 text-base font-extrabold text-[#102B55]">
                      {job.pay_scale || "As per Govt norms"}
                    </p>
                  </div>
                </section>

                {/* Dates & Age Table */}
                <section className="rounded-[24px] border border-slate-200 bg-white p-6">
                  <h2 className="font-display text-lg font-extrabold text-[#102B55]">
                    Important Dates, Fee & Criteria
                  </h2>
                  <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                    <div className="flex items-center justify-between rounded-xl bg-[#F5F7FA] px-4 py-3">
                      <span className="flex items-center gap-2 font-semibold text-slate-600">
                        <Calendar className="h-4 w-4 text-[#0866F5]" />
                        Start Date
                      </span>
                      <strong className="text-[#102B55]">
                        {job.start_date ?? "-"}
                      </strong>
                    </div>
                    <div className="flex items-center justify-between rounded-xl bg-[#F5F7FA] px-4 py-3">
                      <span className="font-semibold text-slate-600">Last Date</span>
                      <strong className="text-[#102B55]">{job.last_date ?? "-"}</strong>
                    </div>
                    <div className="flex items-center justify-between rounded-xl bg-[#F5F7FA] px-4 py-3">
                      <span className="font-semibold text-slate-600">Age Limit</span>
                      <strong className="text-[#102B55]">
                        {job.min_age || job.max_age
                          ? `${job.min_age ?? 18} – ${job.max_age ?? "No upper"} yrs`
                          : "As per notification"}
                      </strong>
                    </div>
                    <div className="flex items-center justify-between rounded-xl bg-[#F5F7FA] px-4 py-3">
                      <span className="font-semibold text-slate-600">Application Fee</span>
                      <strong className="text-right text-[#102B55]">
                        {job.fee_text || "Refer notice"}
                      </strong>
                    </div>
                  </div>

                  {(job.degrees.length > 0 || job.roles.length > 0) && (
                    <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                      {job.degrees.map((d) => (
                        <span
                          key={d}
                          className="inline-flex items-center gap-1 rounded-full bg-[#EFF7FF] px-3 py-1 text-xs font-bold text-[#0866F5]"
                        >
                          <GraduationCap className="h-3.5 w-3.5" />
                          {d}
                        </span>
                      ))}
                      {job.roles.map((r) => (
                        <span
                          key={r}
                          className="rounded-full bg-[#F5F7FA] px-3 py-1 text-xs font-bold text-[#102B55]"
                        >
                          {r}
                        </span>
                      ))}
                    </div>
                  )}
                </section>

                {/* Detailed Sections */}
                {(job.eligibility_html || job.selection_html || job.how_to_apply_html) && (
                  <section className="space-y-5 rounded-[24px] border border-slate-200 bg-white p-6">
                    {job.eligibility_html && (
                      <div>
                        <h3 className="font-display text-base font-extrabold text-[#102B55]">
                          Eligibility Criteria
                        </h3>
                        <RichText value={job.eligibility_html} />
                      </div>
                    )}
                    {job.selection_html && (
                      <div className="border-t border-slate-100 pt-4">
                        <h3 className="font-display text-base font-extrabold text-[#102B55]">
                          Selection Process
                        </h3>
                        <RichText value={job.selection_html} />
                      </div>
                    )}
                    {job.how_to_apply_html && (
                      <div className="border-t border-slate-100 pt-4">
                        <h3 className="font-display text-base font-extrabold text-[#102B55]">
                          How to Apply
                        </h3>
                        <RichText value={job.how_to_apply_html} />
                      </div>
                    )}
                  </section>
                )}

                {job.notification_url && (
                  <div className="flex flex-wrap gap-3">
                    <a
                      href={job.notification_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[46px] items-center gap-2 rounded-full border border-[#0866F5] bg-white px-5 text-sm font-bold text-[#0866F5] hover:bg-[#EFF7FF]"
                    >
                      <FileText className="h-4 w-4" />
                      <span>Download Official Notification PDF</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                )}
              </div>

              {/* Right Column: Candidate Eligibility Checklist */}
              <aside className="h-fit space-y-5 rounded-[24px] border border-slate-200 bg-white p-6">
                <h2 className="font-display text-lg font-extrabold text-[#102B55]">
                  Your Eligibility Check
                </h2>

                {job.eligibility ? (
                  <>
                    <div
                      className={`rounded-2xl border p-4 text-sm font-bold ${
                        job.eligibility.is_eligible
                          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                          : "border-amber-200 bg-amber-50 text-amber-900"
                      }`}
                    >
                      {job.eligibility.is_eligible
                        ? "You meet all structured criteria for this post!"
                        : "One or more structured criteria did not match your profile."}
                    </div>

                    {job.eligibility.checks.length > 0 ? (
                      <ul className="space-y-3">
                        {job.eligibility.checks.map((chk) => (
                          <li
                            key={chk.rule}
                            className="flex items-start gap-2.5 rounded-xl bg-[#F5F7FA] p-3 text-xs"
                          >
                            {chk.passed ? (
                              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#12B76A]" />
                            ) : (
                              <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
                            )}
                            <div>
                              <p className="font-bold text-[#102B55]">{chk.label}</p>
                              <p className="mt-0.5 text-slate-600">{chk.reason}</p>
                            </div>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-xs text-slate-600">
                        Open to all IT candidates — review the official PDF for exact trade/post requirements.
                      </p>
                    )}

                    <Link
                      href="/profile"
                      className="block text-center text-xs font-bold text-[#0866F5] hover:underline"
                    >
                      Update Profile Details →
                    </Link>
                  </>
                ) : (
                  <div className="rounded-2xl border border-[#0866F5]/15 bg-[#EFF7FF]/70 p-4 text-center">
                    <p className="text-xs font-semibold leading-relaxed text-[#102B55]">
                      Sign in with your Job Setu profile to check instant Age, Degree,
                      and Category eligibility for this post.
                    </p>
                    <Link
                      href="/login"
                      className="mt-3 inline-flex min-h-[40px] items-center justify-center rounded-full bg-[#0866F5] px-5 text-xs font-bold text-white hover:bg-[#0654cc]"
                    >
                      Sign In & Check Eligibility
                    </Link>
                  </div>
                )}
              </aside>
            </div>

            <AdSlot placement="detail" />

            {related.length > 0 && (
              <section className="pt-4">
                <h2 className="font-display mb-4 text-xl font-extrabold text-[#102B55]">
                  Related Government IT Opportunities
                </h2>
                <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                  {related.map((r) => (
                    <JobCard key={r.id} job={r} />
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
    </>
  );

  if (portalUser) {
    return (
      <CandidatePortalShell
        activeNav="jobs"
        userName={portalUser.name}
        subtitleLabel={portalUser.email}
      >
        {detailContent}
      </CandidatePortalShell>
    );
  }

  return (
    <div className="min-h-dvh overflow-x-hidden bg-gradient-to-b from-[#EFF7FF] via-[#F5F7FA] to-white pb-[calc(4.75rem+env(safe-area-inset-bottom))] lg:pb-0">
      <Navbar />

      <main className="mx-auto max-w-[1280px] px-4 py-6 sm:px-8 sm:py-10">
        {detailContent}
      </main>

      <Footer />
    </div>
  );
}
