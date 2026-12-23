"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Globe, Loader2, Mail, Save } from "lucide-react";
import { AuthApiError } from "@/lib/api-client";
import {
  fetchAdminSiteSettings,
  fetchAdminStaticPages,
  sendAdminSmtpTestEmail,
  updateAdminSiteSettings,
  updateAdminStaticPage,
  type AdminSiteSettings,
  type AdminStaticPage,
  type AdminStaticPageSlug,
} from "@/features/admin/services/admin.service";
import { RichTextEditor } from "@/features/admin/components/RichTextEditor";

interface AdminSiteSettingsManagerProps {
  onNotify: (msg: { type: "ok" | "err"; text: string }) => void;
}

const EMPTY_SETTINGS: AdminSiteSettings = {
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
};

export function AdminSiteSettingsManager({
  onNotify,
}: AdminSiteSettingsManagerProps) {
  const [settings, setSettings] = useState<AdminSiteSettings>(EMPTY_SETTINGS);
  const [pages, setPages] = useState<AdminStaticPage[]>([]);
  const [selectedSlug, setSelectedSlug] = useState<AdminStaticPageSlug>("about");
  const [pageTitle, setPageTitle] = useState("");
  const [pageContent, setPageContent] = useState("");
  const [pageMetaDesc, setPageMetaDesc] = useState("");
  const [pageStatus, setPageStatus] = useState<"published" | "draft">("published");

  const [testEmailTo, setTestEmailTo] = useState("");
  const [loading, setLoading] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);
  const [savingPage, setSavingPage] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([fetchAdminSiteSettings(), fetchAdminStaticPages()])
      .then(([cfg, pageList]) => {
        if (!active) return;
        setSettings(cfg);
        setPages(pageList);
        const first = pageList.find((p) => p.slug === "about") ?? pageList[0];
        if (first) {
          setSelectedSlug(first.slug);
          setPageTitle(first.title);
          setPageContent(first.content);
          setPageMetaDesc(first.meta_description ?? "");
          setPageStatus(first.status);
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
      setPageTitle(match.title);
      setPageContent(match.content);
      setPageMetaDesc(match.meta_description ?? "");
      setPageStatus(match.status);
    }
  };

  async function handleSaveSettings(e: FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const updated = await updateAdminSiteSettings(settings);
      setSettings(updated);
      onNotify({ type: "ok", text: "Site settings saved." });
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
        content: pageContent,
        meta_title: pageTitle.trim(),
        meta_description: pageMetaDesc.trim() || null,
        status: pageStatus,
      });
      setPages((prev) =>
        prev.map((p) => (p.slug === updated.slug ? updated : p)),
      );
      onNotify({ type: "ok", text: `Saved "/${selectedSlug}" static page.` });
    } catch (err) {
      onNotify({
        type: "err",
        text: err instanceof AuthApiError ? err.message : "Failed to save page.",
      });
    } finally {
      setSavingPage(false);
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
            <Globe className="h-4 w-4 text-[#0866F5]" />
            <h2 className="text-base font-extrabold text-[#102B55]">
              Branding &amp; Social Links
            </h2>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="text-[11px] font-bold uppercase text-[#102B55]">
                Site Name
              </span>
              <input
                type="text"
                required
                value={settings.site_name}
                onChange={(e) =>
                  setSettings((s) => ({ ...s, site_name: e.target.value }))
                }
                className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-[#102B55]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] font-bold uppercase text-[#102B55]">
                Support Email
              </span>
              <input
                type="email"
                required
                value={settings.support_email}
                onChange={(e) =>
                  setSettings((s) => ({ ...s, support_email: e.target.value }))
                }
                className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-[#102B55]"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-[11px] font-bold uppercase text-[#102B55]">
              Logo URL
            </span>
            <input
              type="text"
              value={settings.logo_url}
              onChange={(e) =>
                setSettings((s) => ({ ...s, logo_url: e.target.value }))
              }
              className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-[#102B55]"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-[11px] font-bold uppercase text-[#102B55]">
              Tagline
            </span>
            <input
              type="text"
              value={settings.tagline}
              onChange={(e) =>
                setSettings((s) => ({ ...s, tagline: e.target.value }))
              }
              className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-[#102B55]"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-[11px] font-bold uppercase text-[#102B55]">
              Footer Disclaimer Text
            </span>
            <textarea
              rows={2}
              value={settings.disclaimer_text}
              onChange={(e) =>
                setSettings((s) => ({ ...s, disclaimer_text: e.target.value }))
              }
              className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-[#102B55]"
            />
          </label>

          <div className="grid gap-2.5 sm:grid-cols-2">
            {(
              [
                ["telegram", "Telegram URL"],
                ["linkedin", "LinkedIn URL"],
                ["twitter", "X (Twitter) URL"],
                ["youtube", "YouTube URL"],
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
                  className="min-h-[38px] w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-[#102B55]"
                />
              </label>
            ))}
          </div>

          <button
            type="submit"
            disabled={savingSettings}
            className="inline-flex items-center gap-2 rounded-full bg-[#102B55] px-6 py-2.5 text-xs font-bold text-white transition hover:bg-[#0866F5] disabled:opacity-60"
          >
            {savingSettings ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            <span>Save Site Settings</span>
          </button>
        </form>

        {/* SMTP Test Email */}
        <form onSubmit={handleSendTestEmail} className="surface space-y-4 p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <Mail className="h-4 w-4 text-[#0866F5]" />
            <h2 className="text-base font-extrabold text-[#102B55]">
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
              className="min-h-[42px] flex-1 rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-[#102B55]"
            />
            <button
              type="submit"
              disabled={sendingTest}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#0866F5] px-5 text-xs font-bold text-white transition hover:bg-[#0654CC] disabled:opacity-60"
            >
              {sendingTest && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Send Test Email</span>
            </button>
          </div>
        </form>
      </div>

      {/* Static Pages Editor */}
      <form onSubmit={handleSavePage} className="surface space-y-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base font-extrabold text-[#102B55]">
              Static Pages Editor (About, Privacy, Terms, Disclaimer, Contact)
            </h2>
            <p className="text-xs text-slate-600">
              Select a public page below to customize its content on the candidate website.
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
                    ? "bg-[#102B55] text-white"
                    : "border border-slate-200 bg-white text-[#102B55] hover:bg-[#EFF7FF]"
                }`}
              >
                /{p.slug}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className="text-[11px] font-bold uppercase text-[#102B55]">
              Page Title *
            </span>
            <input
              type="text"
              required
              value={pageTitle}
              onChange={(e) => setPageTitle(e.target.value)}
              className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-[#102B55]"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-[11px] font-bold uppercase text-[#102B55]">
              Publish Status
            </span>
            <select
              value={pageStatus}
              onChange={(e) =>
                setPageStatus(e.target.value === "draft" ? "draft" : "published")
              }
              className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-[#102B55]"
            >
              <option value="published">Published (Live on Website)</option>
              <option value="draft">Draft (Hidden)</option>
            </select>
          </label>
        </div>

        <label className="block space-y-1">
          <span className="text-[11px] font-bold uppercase text-[#102B55]">
            Summary / Meta Description
          </span>
          <input
            type="text"
            value={pageMetaDesc}
            onChange={(e) => setPageMetaDesc(e.target.value)}
            className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-[#102B55]"
          />
        </label>

        <RichTextEditor
          key={selectedSlug}
          label={`Content for /${selectedSlug}`}
          value={pageContent}
          onChange={setPageContent}
        />

        <button
          type="submit"
          disabled={savingPage}
          className="inline-flex items-center gap-2 rounded-full bg-[#102B55] px-6 py-2.5 text-xs font-bold text-white transition hover:bg-[#0866F5] disabled:opacity-60"
        >
          {savingPage ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Save className="h-3.5 w-3.5" />
          )}
          <span>Save /{selectedSlug} Page</span>
        </button>
      </form>
    </div>
  );
}
