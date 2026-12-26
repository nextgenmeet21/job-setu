"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Globe, LayoutTemplate, Loader2, Mail, RefreshCw, RotateCcw, Save } from "lucide-react";
import { AuthApiError } from "@/lib/api-client";
import {
  fetchAdminSiteSettings,
  fetchAdminStaticPages,
  regenerateAdminSitemap,
  resetAdminStaticPage,
  sendAdminSmtpTestEmail,
  updateAdminSiteSettings,
  updateAdminStaticPage,
  type AdminSiteGlanceStats,
  type AdminSitePagesCopy,
  type AdminSiteSettings,
  type AdminStaticPage,
  type AdminStaticPageContactDetails,
  type AdminStaticPageSlug,
} from "@/features/admin/services/admin.service";
import { RichTextEditor } from "@/features/admin/components/RichTextEditor";

interface AdminSiteSettingsManagerProps {
  onNotify: (msg: { type: "ok" | "err"; text: string }) => void;
}

const DEFAULT_PAGES_COPY: AdminSitePagesCopy = {
  home: {
    hero_badge: "Government IT Job Opportunities • Official Sources Only",
    hero_subtitle:
      "Find and apply for the latest IT job opportunities in Central and State Government, PSUs, Banks and other Government organizations.",
    hero_primary_cta: "Explore Jobs",
    hero_secondary_cta: "Create Free Account",
    alerts_heading: "Never Miss a Sarkari IT Opportunity",
    alerts_subtitle:
      "Get timely email alerts whenever a verified Central, State, PSU, or Bank IT recruitment matching your chosen category is officially announced.",
    cta_heading: "Ready to Build Your Career in Public Sector IT?",
    cta_subtitle:
      "Create your profile on Job Setu, discover verified opportunities and take the next step towards a government IT career.",
  },
  jobs: {
    heading: "All IT Jobs",
    subtitle:
      "Search verified Central, State, PSU, and Public Sector Bank IT recruitment notifications across India.",
  },
  login: {
    badge: "Official Government Jobs Platform",
    heading: "Welcome to Job Setu",
    subtitle: "Login or create your account to get started",
    security_title: "Your account is protected",
    security_description:
      "We use secure passwordless OTP authentication and httpOnly session cookies.",
  },
};

const DEFAULT_GLANCE_STATS: AdminSiteGlanceStats = {
  active_jobs: null,
  registered_users: null,
  organizations: null,
  total_vacancies: null,
};

const EMPTY_SETTINGS: AdminSiteSettings & {
  pages_copy: AdminSitePagesCopy;
  glance_stats: AdminSiteGlanceStats;
} = {
  site_name: "Job Setu",
  logo_url: "/job-setu-logo.png",
  tagline: "Indian Government IT Jobs Discovery Platform",
  support_email: "support@jobsetu.in",
  disclaimer_text: "",
  social_links: {
    facebook: "",
    twitter: "",
    linkedin: "",
    telegram: "",
    instagram: "",
    youtube: "",
  },
  pages_copy: DEFAULT_PAGES_COPY,
  glance_stats: DEFAULT_GLANCE_STATS,
};

const EMPTY_CONTACT: AdminStaticPageContactDetails = {
  email: "",
  phone: "",
  address: "",
  response_time: "1–2 business days",
};

type SitePageCopyTab = "home" | "jobs" | "login";

function normalizeGlanceStat(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? Math.floor(value)
    : null;
}

function normalizeSettings(
  raw: AdminSiteSettings,
): AdminSiteSettings & {
  pages_copy: AdminSitePagesCopy;
  glance_stats: AdminSiteGlanceStats;
} {
  return {
    ...EMPTY_SETTINGS,
    ...raw,
    social_links: {
      ...EMPTY_SETTINGS.social_links,
      ...(raw.social_links ?? {}),
    },
    pages_copy: {
      home: {
        ...DEFAULT_PAGES_COPY.home,
        ...(raw.pages_copy?.home ?? {}),
      },
      jobs: {
        ...DEFAULT_PAGES_COPY.jobs,
        ...(raw.pages_copy?.jobs ?? {}),
      },
      login: {
        ...DEFAULT_PAGES_COPY.login,
        ...(raw.pages_copy?.login ?? {}),
      },
    },
    glance_stats: {
      active_jobs: normalizeGlanceStat(raw.glance_stats?.active_jobs),
      registered_users: normalizeGlanceStat(raw.glance_stats?.registered_users),
      organizations: normalizeGlanceStat(raw.glance_stats?.organizations),
      total_vacancies: normalizeGlanceStat(raw.glance_stats?.total_vacancies),
    },
  };
}

export function AdminSiteSettingsManager({
  onNotify,
}: AdminSiteSettingsManagerProps) {
  const [settings, setSettings] = useState(EMPTY_SETTINGS);
  const [copyTab, setCopyTab] = useState<SitePageCopyTab>("home");

  const [pages, setPages] = useState<AdminStaticPage[]>([]);
  const [selectedSlug, setSelectedSlug] = useState<AdminStaticPageSlug>("about");
  const [pageTitle, setPageTitle] = useState("");
  const [pageBadgeLabel, setPageBadgeLabel] = useState("");
  const [pageSubtitle, setPageSubtitle] = useState("");
  const [pageMetaTitle, setPageMetaTitle] = useState("");
  const [pageContent, setPageContent] = useState("");
  const [pageMetaDesc, setPageMetaDesc] = useState("");
  const [pageStatus, setPageStatus] = useState<"published" | "draft">("published");
  const [contactDetails, setContactDetails] =
    useState<AdminStaticPageContactDetails>(EMPTY_CONTACT);

  const [testEmailTo, setTestEmailTo] = useState("");
  const [loading, setLoading] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);
  const [regeneratingSitemap, setRegeneratingSitemap] = useState(false);
  const [lastSitemapRefresh, setLastSitemapRefresh] = useState<string | null>(null);
  const [savingPage, setSavingPage] = useState(false);
  const [resettingPage, setResettingPage] = useState(false);

  const applyPageToForm = (match: AdminStaticPage) => {
    setPageTitle(match.title);
    setPageBadgeLabel(match.badge_label ?? "");
    setPageSubtitle(match.subtitle ?? "");
    setPageMetaTitle(match.meta_title ?? match.title);
    setPageContent(match.content);
    setPageMetaDesc(match.meta_description ?? "");
    setPageStatus(match.status);
    setContactDetails({
      ...EMPTY_CONTACT,
      ...(match.contact_details ?? {}),
    });
  };

  useEffect(() => {
    let active = true;
    Promise.all([fetchAdminSiteSettings(), fetchAdminStaticPages()])
      .then(([cfg, pageList]) => {
        if (!active) return;
        setSettings(normalizeSettings(cfg));
        setPages(pageList);
        const first = pageList.find((p) => p.slug === "about") ?? pageList[0];
        if (first) {
          setSelectedSlug(first.slug);
          setPageTitle(first.title);
          setPageBadgeLabel(first.badge_label ?? "");
          setPageSubtitle(first.subtitle ?? "");
          setPageMetaTitle(first.meta_title ?? first.title);
          setPageContent(first.content);
          setPageMetaDesc(first.meta_description ?? "");
          setPageStatus(first.status);
          setContactDetails({
            ...EMPTY_CONTACT,
            ...(first.contact_details ?? {}),
          });
        }
      })
      .catch((err) => {
        if (!active) return;
        onNotify({
          type: "err",
          text: err instanceof AuthApiError ? err.message : "Failed to load site settings.",
        });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [onNotify]);

  const handleSelectPage = (slug: AdminStaticPageSlug) => {
    setSelectedSlug(slug);
    const match = pages.find((p) => p.slug === slug);
    if (match) {
      applyPageToForm(match);
    }
  };

  async function handleSaveSettings(e: FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const updated = await updateAdminSiteSettings(settings);
      setSettings(normalizeSettings(updated));
      onNotify({ type: "ok", text: "Site settings & page copy saved live." });
    } catch (err) {
      onNotify({
        type: "err",
        text: err instanceof AuthApiError ? err.message : "Failed to save settings.",
      });
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleSendTestEmail(e: FormEvent) {
    e.preventDefault();
    if (!testEmailTo.trim()) return;
    setSendingTest(true);
    try {
      await sendAdminSmtpTestEmail(testEmailTo.trim());
      onNotify({ type: "ok", text: `SMTP test email sent to ${testEmailTo.trim()}.` });
      setTestEmailTo("");
    } catch (err) {
      onNotify({
        type: "err",
        text: err instanceof AuthApiError ? err.message : "SMTP test email failed.",
      });
    } finally {
      setSendingTest(false);
    }
  }

  async function handleSavePage(e: FormEvent) {
    e.preventDefault();
    setSavingPage(true);
    try {
      const updated = await updateAdminStaticPage(selectedSlug, {
        title: pageTitle.trim(),
        badge_label: pageBadgeLabel.trim() || null,
        subtitle: pageSubtitle.trim() || null,
        content: pageContent,
        meta_title: pageMetaTitle.trim() || pageTitle.trim(),
        meta_description: pageMetaDesc.trim() || null,
        contact_details: selectedSlug === "contact" ? contactDetails : undefined,
        status: pageStatus,
      });
      setPages((prev) =>
        prev.map((p) => (p.slug === updated.slug ? updated : p)),
      );
      applyPageToForm(updated);
      onNotify({ type: "ok", text: `Saved "/${selectedSlug}" static page live.` });
    } catch (err) {
      onNotify({
        type: "err",
        text: err instanceof AuthApiError ? err.message : "Failed to save page.",
      });
    } finally {
      setSavingPage(false);
    }
  }

  async function handleResetPage() {
    setResettingPage(true);
    try {
      const reset = await resetAdminStaticPage(selectedSlug);
      setPages((prev) =>
        prev.map((p) => (p.slug === reset.slug ? reset : p)),
      );
      applyPageToForm(reset);
      onNotify({ type: "ok", text: `Reset "/${selectedSlug}" to default content.` });
    } catch (err) {
      onNotify({
        type: "err",
        text: err instanceof AuthApiError ? err.message : "Failed to reset page.",
      });
    } finally {
      setResettingPage(false);
    }
  }

  if (loading) {
    return (
      <div className="surface p-10 text-center text-sm text-slate-600">
        Loading site settings and static pages...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start">
        {/* Global Branding & Social Links */}
        <form onSubmit={handleSaveSettings} className="surface space-y-4 p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-[#2563EB]" />
            <h2 className="text-base font-extrabold text-[#0B192C]">
              Branding &amp; Social Links
            </h2>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="text-[11px] font-bold uppercase text-[#0B192C]">
                Site Name
              </span>
              <input
                type="text"
                required
                value={settings.site_name}
                onChange={(e) =>
                  setSettings((s) => ({ ...s, site_name: e.target.value }))
                }
                className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-[#0B192C]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] font-bold uppercase text-[#0B192C]">
                Support Email
              </span>
              <input
                type="email"
                required
                value={settings.support_email}
                onChange={(e) =>
                  setSettings((s) => ({ ...s, support_email: e.target.value }))
                }
                className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-[#0B192C]"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-[11px] font-bold uppercase text-[#0B192C]">
              Logo URL
            </span>
            <input
              type="text"
              value={settings.logo_url}
              onChange={(e) =>
                setSettings((s) => ({ ...s, logo_url: e.target.value }))
              }
              className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-[#0B192C]"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-[11px] font-bold uppercase text-[#0B192C]">
              Tagline
            </span>
            <input
              type="text"
              value={settings.tagline}
              onChange={(e) =>
                setSettings((s) => ({ ...s, tagline: e.target.value }))
              }
              className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-[#0B192C]"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-[11px] font-bold uppercase text-[#0B192C]">
              Footer Disclaimer Text
            </span>
            <textarea
              rows={2}
              value={settings.disclaimer_text}
              onChange={(e) =>
                setSettings((s) => ({ ...s, disclaimer_text: e.target.value }))
              }
              className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-[#0B192C]"
            />
          </label>

          <div className="grid gap-2.5 sm:grid-cols-2">
            {(
              [
                ["telegram", "Telegram URL"],
                ["linkedin", "LinkedIn URL"],
                ["twitter", "X (Twitter) URL"],
                ["youtube", "YouTube URL"],
                ["instagram", "Instagram URL"],
                ["facebook", "Facebook URL"],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="block space-y-1">
                <span className="text-[10px] font-bold uppercase text-slate-600">
                  {label}
                </span>
                <input
                  type="url"
                  placeholder="https://..."
                  value={settings.social_links[key]}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      social_links: {
                        ...s.social_links,
                        [key]: e.target.value,
                      },
                    }))
                  }
                  className="min-h-[38px] w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-[#0B192C]"
                />
              </label>
            ))}
          </div>

          <button
            type="submit"
            disabled={savingSettings}
            className="inline-flex items-center gap-2 rounded-full bg-[#0B192C] px-6 py-2.5 text-xs font-bold text-white transition hover:bg-[#2563EB] disabled:opacity-60"
          >
            {savingSettings ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            <span>Save Branding &amp; Page Copy</span>
          </button>
        </form>

        {/* Core Site Pages Exact Fields (Home /, Jobs /jobs, Login /login) + SMTP Test */}
        <div className="space-y-5">
          <form onSubmit={handleSaveSettings} className="surface space-y-4 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <LayoutTemplate className="h-4 w-4 text-[#2563EB]" />
                <h2 className="text-base font-extrabold text-[#0B192C]">
                  Core Site Pages Copy
                </h2>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ["home", "Home (/)"],
                    ["jobs", "Jobs (/jobs)"],
                    ["login", "Login (/login)"],
                  ] as const
                ).map(([tabKey, label]) => (
                  <button
                    key={tabKey}
                    type="button"
                    onClick={() => setCopyTab(tabKey)}
                    className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                      copyTab === tabKey
                        ? "bg-[#0B192C] text-white"
                        : "border border-slate-200 bg-white text-[#0B192C] hover:bg-[#EFF6FF]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {copyTab === "home" && (
              <div className="space-y-3">
                <label className="block space-y-1">
                  <span className="text-[11px] font-bold uppercase text-[#0B192C]">
                    Hero Eyebrow Badge
                  </span>
                  <input
                    type="text"
                    value={settings.pages_copy.home.hero_badge}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        pages_copy: {
                          ...s.pages_copy,
                          home: { ...s.pages_copy.home, hero_badge: e.target.value },
                        },
                      }))
                    }
                    className="min-h-[38px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-[#0B192C]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold uppercase text-[#0B192C]">
                    Hero Supporting Subtitle
                  </span>
                  <textarea
                    rows={2}
                    value={settings.pages_copy.home.hero_subtitle}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        pages_copy: {
                          ...s.pages_copy,
                          home: { ...s.pages_copy.home, hero_subtitle: e.target.value },
                        },
                      }))
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs text-[#0B192C]"
                  />
                </label>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block space-y-1">
                    <span className="text-[11px] font-bold uppercase text-[#0B192C]">
                      Primary CTA Button
                    </span>
                    <input
                      type="text"
                      value={settings.pages_copy.home.hero_primary_cta}
                      onChange={(e) =>
                        setSettings((s) => ({
                          ...s,
                          pages_copy: {
                            ...s.pages_copy,
                            home: {
                              ...s.pages_copy.home,
                              hero_primary_cta: e.target.value,
                            },
                          },
                        }))
                      }
                      className="min-h-[38px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-[#0B192C]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] font-bold uppercase text-[#0B192C]">
                      Secondary CTA Button
                    </span>
                    <input
                      type="text"
                      value={settings.pages_copy.home.hero_secondary_cta}
                      onChange={(e) =>
                        setSettings((s) => ({
                          ...s,
                          pages_copy: {
                            ...s.pages_copy,
                            home: {
                              ...s.pages_copy.home,
                              hero_secondary_cta: e.target.value,
                            },
                          },
                        }))
                      }
                      className="min-h-[38px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-[#0B192C]"
                    />
                  </label>
                </div>

                <div className="rounded-2xl border border-blue-200/80 bg-[#EFF6FF]/60 p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#0B192C]">
                        Job Setu at a Glance (Homepage Numbers)
                      </span>
                      <p className="text-[11px] text-slate-600">
                        Enter numbers to show on the landing page, or leave blank to use live database counts.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setSettings((s) => ({
                          ...s,
                          glance_stats: { ...DEFAULT_GLANCE_STATS },
                        }))
                      }
                      className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-[#0B192C] hover:border-[#2563EB] hover:text-[#2563EB]"
                    >
                      Reset to Live DB
                    </button>
                  </div>

                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {(
                      [
                        ["active_jobs", "Active Jobs"],
                        ["registered_users", "Registered Users"],
                        ["organizations", "Organizations"],
                        ["total_vacancies", "Total Vacancies"],
                      ] as const
                    ).map(([field, label]) => (
                      <label key={field} className="block space-y-1">
                        <span className="text-[10px] font-bold uppercase text-[#0B192C]">
                          {label}
                        </span>
                        <input
                          type="number"
                          min={0}
                          step={1}
                          placeholder="Auto (Live DB)"
                          value={settings.glance_stats[field] ?? ""}
                          onChange={(e) => {
                            const raw = e.target.value.trim();
                            const parsed =
                              raw === "" ? null : Math.max(0, Math.floor(Number(raw)));
                            setSettings((s) => ({
                              ...s,
                              glance_stats: {
                                ...s.glance_stats,
                                [field]:
                                  parsed !== null && Number.isFinite(parsed) ? parsed : null,
                              },
                            }));
                          }}
                          className="min-h-[38px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold tabular-nums text-[#0B192C]"
                        />
                      </label>
                    ))}
                  </div>
                </div>

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold uppercase text-[#0B192C]">
                    Bottom CTA Heading
                  </span>
                  <input
                    type="text"
                    value={settings.pages_copy.home.cta_heading}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        pages_copy: {
                          ...s.pages_copy,
                          home: { ...s.pages_copy.home, cta_heading: e.target.value },
                        },
                      }))
                    }
                    className="min-h-[38px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-[#0B192C]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold uppercase text-[#0B192C]">
                    Bottom CTA Subtitle
                  </span>
                  <textarea
                    rows={2}
                    value={settings.pages_copy.home.cta_subtitle}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        pages_copy: {
                          ...s.pages_copy,
                          home: { ...s.pages_copy.home, cta_subtitle: e.target.value },
                        },
                      }))
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs text-[#0B192C]"
                  />
                </label>
              </div>
            )}

            {copyTab === "jobs" && (
              <div className="space-y-3">
                <label className="block space-y-1">
                  <span className="text-[11px] font-bold uppercase text-[#0B192C]">
                    /jobs Page Heading
                  </span>
                  <input
                    type="text"
                    value={settings.pages_copy.jobs.heading}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        pages_copy: {
                          ...s.pages_copy,
                          jobs: { ...s.pages_copy.jobs, heading: e.target.value },
                        },
                      }))
                    }
                    className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-[#0B192C]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold uppercase text-[#0B192C]">
                    /jobs Page Subtitle
                  </span>
                  <textarea
                    rows={3}
                    value={settings.pages_copy.jobs.subtitle}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        pages_copy: {
                          ...s.pages_copy,
                          jobs: { ...s.pages_copy.jobs, subtitle: e.target.value },
                        },
                      }))
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-[#0B192C]"
                  />
                </label>
              </div>
            )}

            {copyTab === "login" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block space-y-1">
                    <span className="text-[11px] font-bold uppercase text-[#0B192C]">
                      Login Badge
                    </span>
                    <input
                      type="text"
                      value={settings.pages_copy.login.badge}
                      onChange={(e) =>
                        setSettings((s) => ({
                          ...s,
                          pages_copy: {
                            ...s.pages_copy,
                            login: { ...s.pages_copy.login, badge: e.target.value },
                          },
                        }))
                      }
                      className="min-h-[38px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-[#0B192C]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] font-bold uppercase text-[#0B192C]">
                      Login Card Heading
                    </span>
                    <input
                      type="text"
                      value={settings.pages_copy.login.heading}
                      onChange={(e) =>
                        setSettings((s) => ({
                          ...s,
                          pages_copy: {
                            ...s.pages_copy,
                            login: { ...s.pages_copy.login, heading: e.target.value },
                          },
                        }))
                      }
                      className="min-h-[38px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-[#0B192C]"
                    />
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold uppercase text-[#0B192C]">
                    Login Subtitle
                  </span>
                  <input
                    type="text"
                    value={settings.pages_copy.login.subtitle}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        pages_copy: {
                          ...s.pages_copy,
                          login: { ...s.pages_copy.login, subtitle: e.target.value },
                        },
                      }))
                    }
                    className="min-h-[38px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-[#0B192C]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold uppercase text-[#0B192C]">
                    Security Box Title
                  </span>
                  <input
                    type="text"
                    value={settings.pages_copy.login.security_title}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        pages_copy: {
                          ...s.pages_copy,
                          login: {
                            ...s.pages_copy.login,
                            security_title: e.target.value,
                          },
                        },
                      }))
                    }
                    className="min-h-[38px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-[#0B192C]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold uppercase text-[#0B192C]">
                    Security Box Description
                  </span>
                  <textarea
                    rows={2}
                    value={settings.pages_copy.login.security_description}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        pages_copy: {
                          ...s.pages_copy,
                          login: {
                            ...s.pages_copy.login,
                            security_description: e.target.value,
                          },
                        },
                      }))
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs text-[#0B192C]"
                  />
                </label>
              </div>
            )}

            <button
              type="submit"
              disabled={savingSettings}
              className="inline-flex items-center gap-2 rounded-full bg-[#0B192C] px-6 py-2.5 text-xs font-bold text-white transition hover:bg-[#2563EB] disabled:opacity-60"
            >
              {savingSettings ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              <span>Save Page Copy</span>
            </button>
          </form>

          {/* SMTP Test Email */}
          <form onSubmit={handleSendTestEmail} className="surface space-y-4 p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-[#2563EB]" />
              <h2 className="text-base font-extrabold text-[#0B192C]">
                SMTP Test Email
              </h2>
            </div>
            <p className="text-xs text-slate-600">
              Verify your production SMTP credentials by dispatching a sample system email.
            </p>
            <div className="flex flex-wrap gap-2.5">
              <input
                type="email"
                required
                value={testEmailTo}
                onChange={(e) => setTestEmailTo(e.target.value)}
                placeholder="admin@jobsetu.in"
                className="min-h-[42px] flex-1 rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-[#0B192C]"
              />
              <button
                type="submit"
                disabled={sendingTest}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#2563EB] px-5 text-xs font-bold text-white transition hover:bg-[#1D4ED8] disabled:opacity-60"
              >
                {sendingTest && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Send Test Email</span>
              </button>
            </div>
          </form>

          {/* Sitemap & Web Cache Revalidation */}
          <div className="surface space-y-3 p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <RefreshCw className="h-4 w-4 text-[#2563EB]" />
                <h2 className="text-base font-extrabold text-[#0B192C]">
                  Sitemap &amp; Web Cache
                </h2>
              </div>
              {lastSitemapRefresh && (
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                  Synced {new Date(lastSitemapRefresh).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-600">
              Purge cached pages on the public portal and refresh dynamic sitemap URLs immediately after publishing changes.
            </p>
            <button
              type="button"
              disabled={regeneratingSitemap}
              onClick={async () => {
                setRegeneratingSitemap(true);
                try {
                  const res = await regenerateAdminSitemap();
                  setLastSitemapRefresh(res.regenerated_at);
                  onNotify({ type: "ok", text: "Sitemap and web cache regenerated successfully." });
                } catch (err) {
                  onNotify({
                    type: "err",
                    text: err instanceof AuthApiError ? err.message : "Failed to regenerate sitemap.",
                  });
                } finally {
                  setRegeneratingSitemap(false);
                }
              }}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-slate-200 bg-white px-5 text-xs font-bold text-[#0B192C] transition hover:border-[#2563EB] hover:bg-[#EFF6FF] disabled:opacity-60"
            >
              {regeneratingSitemap ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#2563EB]" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5 text-[#2563EB]" />
              )}
              <span>Regenerate Sitemap &amp; Purge Cache</span>
            </button>
          </div>
        </div>
      </div>

      {/* Static Pages Editor */}
      <form onSubmit={handleSavePage} className="surface space-y-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base font-extrabold text-[#0B192C]">
              Static Pages Editor (/about, /privacy, /terms, /disclaimer, /contact)
            </h2>
            <p className="text-xs text-slate-600">
              Customize every page&apos;s exact fields and content. Updates appear live on the next page refresh.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {pages.map((p) => (
              <button
                key={p.slug}
                type="button"
                onClick={() => handleSelectPage(p.slug)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold capitalize transition ${
                  selectedSlug === p.slug
                    ? "bg-[#0B192C] text-white"
                    : "border border-slate-200 bg-white text-[#0B192C] hover:bg-[#EFF6FF]"
                }`}
              >
                /{p.slug}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block space-y-1">
            <span className="text-[11px] font-bold uppercase text-[#0B192C]">
              Page Heading (H1) *
            </span>
            <input
              type="text"
              required
              value={pageTitle}
              onChange={(e) => setPageTitle(e.target.value)}
              className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-[#0B192C]"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-[11px] font-bold uppercase text-[#0B192C]">
              Eyebrow Badge Label
            </span>
            <input
              type="text"
              value={pageBadgeLabel}
              onChange={(e) => setPageBadgeLabel(e.target.value)}
              className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-[#0B192C]"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-[11px] font-bold uppercase text-[#0B192C]">
              Browser Meta Title
            </span>
            <input
              type="text"
              value={pageMetaTitle}
              onChange={(e) => setPageMetaTitle(e.target.value)}
              className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-[#0B192C]"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-[11px] font-bold uppercase text-[#0B192C]">
              Publish Status
            </span>
            <select
              value={pageStatus}
              onChange={(e) =>
                setPageStatus(e.target.value === "draft" ? "draft" : "published")
              }
              className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-[#0B192C]"
            >
              <option value="published">Published (Live on Website)</option>
              <option value="draft">Draft (Hidden)</option>
            </select>
          </label>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className="text-[11px] font-bold uppercase text-[#0B192C]">
              Intro Subtitle
            </span>
            <input
              type="text"
              value={pageSubtitle}
              onChange={(e) => setPageSubtitle(e.target.value)}
              placeholder="Displayed directly under the page heading"
              className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-[#0B192C]"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-[11px] font-bold uppercase text-[#0B192C]">
              SEO Meta Description
            </span>
            <input
              type="text"
              value={pageMetaDesc}
              onChange={(e) => setPageMetaDesc(e.target.value)}
              className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-[#0B192C]"
            />
          </label>
        </div>

        {selectedSlug === "contact" && (
          <div className="rounded-2xl border border-[#DCE6F5] bg-[#EFF6FF]/60 p-4 space-y-3">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#2563EB]">
              /contact Page Support Card Fields
            </p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <label className="block space-y-1">
                <span className="text-[11px] font-bold uppercase text-[#0B192C]">
                  Contact Email (optional override)
                </span>
                <input
                  type="email"
                  value={contactDetails.email}
                  placeholder={settings.support_email}
                  onChange={(e) =>
                    setContactDetails((c) => ({ ...c, email: e.target.value }))
                  }
                  className="min-h-[38px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-[#0B192C]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-bold uppercase text-[#0B192C]">
                  Support Phone / Helpline
                </span>
                <input
                  type="text"
                  value={contactDetails.phone}
                  placeholder="+91 ..."
                  onChange={(e) =>
                    setContactDetails((c) => ({ ...c, phone: e.target.value }))
                  }
                  className="min-h-[38px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-[#0B192C]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-bold uppercase text-[#0B192C]">
                  Response Time Label
                </span>
                <input
                  type="text"
                  value={contactDetails.response_time}
                  placeholder="1–2 business days"
                  onChange={(e) =>
                    setContactDetails((c) => ({ ...c, response_time: e.target.value }))
                  }
                  className="min-h-[38px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-[#0B192C]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-bold uppercase text-[#0B192C]">
                  Office / Postal Address
                </span>
                <input
                  type="text"
                  value={contactDetails.address}
                  placeholder="Optional office location"
                  onChange={(e) =>
                    setContactDetails((c) => ({ ...c, address: e.target.value }))
                  }
                  className="min-h-[38px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-[#0B192C]"
                />
              </label>
            </div>
          </div>
        )}

        <RichTextEditor
          key={selectedSlug}
          label={`Content for /${selectedSlug}`}
          value={pageContent}
          onChange={setPageContent}
        />

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={savingPage || resettingPage}
            className="inline-flex items-center gap-2 rounded-full bg-[#0B192C] px-6 py-2.5 text-xs font-bold text-white transition hover:bg-[#2563EB] disabled:opacity-60"
          >
            {savingPage ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            <span>Save /{selectedSlug} Page</span>
          </button>

          <button
            type="button"
            disabled={savingPage || resettingPage}
            onClick={() => void handleResetPage()}
            className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-5 py-2.5 text-xs font-bold text-[#0B192C] transition hover:bg-slate-50 disabled:opacity-60"
          >
            {resettingPage ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RotateCcw className="h-3.5 w-3.5" />
            )}
            <span>Reset /{selectedSlug} to Default</span>
          </button>
        </div>
      </form>
    </div>
  );
}
