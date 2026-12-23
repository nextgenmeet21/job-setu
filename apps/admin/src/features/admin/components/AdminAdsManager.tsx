"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  ArrowUpRight,
  CheckCircle2,
  Edit3,
  ExternalLink,
  Eye,
  Globe,
  ImageIcon,
  LayoutTemplate,
  Loader2,
  Megaphone,
  Plus,
  Save,
  Smartphone,
  Sparkles,
  Trash2,
} from "lucide-react";
import { AuthApiError } from "@/lib/api-client";
import { ConfirmDialog } from "./ConfirmDialog";
import {
  createAdminAd,
  deleteAdminAdById,
  fetchAdminAds,
  updateAdminAdById,
  updateAdminAds,
  type AdminAdPayload,
  type AdminAdPlacement,
  type AdminAdPlatform,
  type AdminAdProvider,
} from "@/features/admin/services/admin.service";

const PAGE_PRESETS: Array<{ value: string; label: string; routeHint: string }> = [
  { value: "home", label: "Homepage", routeHint: "/" },
  { value: "listing", label: "All Jobs Directory", routeHint: "/jobs" },
  { value: "detail", label: "Job Detail Page", routeHint: "/jobs/[slug]" },
  {
    value: "hub",
    label: "Hub Pages (States / Roles / Qualifications / Types)",
    routeHint: "/states/*, /roles/*",
  },
  {
    value: "organisation",
    label: "Organisation Pages",
    routeHint: "/organisations/*",
  },
  {
    value: "static_page",
    label: "Static Info Pages (About / Contact / Privacy / Terms)",
    routeHint: "/about, /contact",
  },
  { value: "interstitial", label: "Interstitial Slot (App)", routeHint: "App modal" },
  { value: "custom", label: "Custom Page Route / Slot", routeHint: "Custom path" },
];

const QUICK_PATH_CHIPS = [
  "/about",
  "/contact",
  "/states/*",
  "/roles/*",
  "/organisations/*",
];

const PROVIDER_LABELS: Record<AdminAdProvider, string> = {
  manual: "Manual Banner",
  adsense: "Google AdSense",
  admob: "Google AdMob",
};

interface AdFormState {
  editingId: string | null;
  placementPreset: string;
  customSlotKey: string;
  platform: AdminAdPlatform;
  provider: AdminAdProvider;
  page_path: string;
  ad_unit_id: string;
  title: string;
  description: string;
  image_url: string;
  target_url: string;
  cta_text: string;
  is_enabled: boolean;
}

const INITIAL_FORM: AdFormState = {
  editingId: null,
  placementPreset: "home",
  customSlotKey: "",
  platform: "web",
  provider: "manual",
  page_path: "",
  ad_unit_id: "",
  title: "",
  description: "",
  image_url: "",
  target_url: "",
  cta_text: "Explore Now",
  is_enabled: true,
};

function isBuiltinPreset(value: string): boolean {
  return PAGE_PRESETS.some((p) => p.value !== "custom" && p.value === value);
}

export function AdminAdsManager({
  onNotify,
}: {
  onNotify: (msg: { type: "ok" | "err"; text: string }) => void;
}) {
  const [items, setItems] = useState<AdminAdPlacement[]>([]);
  const [platformFilter, setPlatformFilter] = useState<AdminAdPlatform>("web");
  const [listFilter, setListFilter] = useState<"all" | "active" | "manual">("all");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<AdFormState>(INITIAL_FORM);
  const [pendingDelete, setPendingDelete] = useState<AdminAdPlacement | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const reloadAds = useCallback(() => {
    setReloadKey((k) => k + 1);
  }, []);

  useEffect(() => {
    let active = true;
    fetchAdminAds()
      .then((rows) => {
        if (active) setItems(rows);
      })
      .catch((err) => {
        if (active) {
          onNotify({
            type: "err",
            text: err instanceof Error ? err.message : "Failed to load ad placements.",
          });
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey, onNotify]);

  const resetForm = () => {
    setForm({ ...INITIAL_FORM, platform: platformFilter });
  };

  const applySampleTemplate = () => {
    setForm((prev) => ({
      ...prev,
      provider: "manual",
      title: "Get Instant Govt IT Notification Alerts",
      description:
        "Complete your profile once to match NIC, PSU, and Public Sector Bank IT drives automatically.",
      target_url: "/login",
      cta_text: "Get Started",
      is_enabled: true,
    }));
  };

  const startEdit = (row: AdminAdPlacement) => {
    const builtin = isBuiltinPreset(row.placement);
    setForm({
      editingId: row.id,
      placementPreset: builtin ? row.placement : "custom",
      customSlotKey: builtin ? "" : row.placement,
      platform: row.platform,
      provider: row.provider,
      page_path: row.page_path ?? "",
      ad_unit_id: row.ad_unit_id ?? "",
      title: row.title ?? "",
      description: row.description ?? "",
      image_url: row.image_url ?? "",
      target_url: row.target_url ?? "",
      cta_text: row.cta_text ?? "Explore Now",
      is_enabled: row.is_enabled,
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const resolvedPlacement =
      form.placementPreset === "custom"
        ? form.customSlotKey.trim() || "custom"
        : form.placementPreset;

    if (form.provider === "manual" && !form.title.trim()) {
      onNotify({ type: "err", text: "Enter a banner title for a Manual Ad." });
      return;
    }

    const payload: AdminAdPayload = {
      placement: resolvedPlacement,
      platform: form.platform,
      provider: form.provider,
      ad_unit_id: form.provider === "manual" ? null : form.ad_unit_id.trim() || null,
      page_path: form.page_path.trim() || null,
      title: form.provider === "manual" ? form.title.trim() || null : null,
      description: form.provider === "manual" ? form.description.trim() || null : null,
      image_url: form.provider === "manual" ? form.image_url.trim() || null : null,
      target_url: form.provider === "manual" ? form.target_url.trim() || null : null,
      cta_text: form.provider === "manual" ? form.cta_text.trim() || null : null,
      is_enabled: form.is_enabled,
    };

    setSaving(true);
    try {
      if (form.editingId) {
        await updateAdminAdById(form.editingId, payload);
        onNotify({ type: "ok", text: "Ad placement updated live." });
      } else {
        const matchingSlot = items.find(
          (i) => i.platform === payload.platform && i.placement === payload.placement,
        );
        if (matchingSlot?.id) {
          await updateAdminAdById(matchingSlot.id, payload);
          onNotify({ type: "ok", text: `Updated "${payload.placement}" ad placement.` });
        } else {
          await createAdminAd(payload);
          onNotify({ type: "ok", text: `Created ad placement "${payload.placement}".` });
        }
      }
      resetForm();
      reloadAds();
    } catch (err) {
      onNotify({
        type: "err",
        text: err instanceof AuthApiError ? err.message : "Failed to save ad placement.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleEnabled = async (row: AdminAdPlacement) => {
    const payload: AdminAdPayload = {
      placement: row.placement,
      platform: row.platform,
      provider: row.provider,
      ad_unit_id: row.ad_unit_id,
      page_path: row.page_path,
      title: row.title,
      description: row.description,
      image_url: row.image_url,
      target_url: row.target_url,
      cta_text: row.cta_text,
      is_enabled: !row.is_enabled,
    };

    try {
      if (row.id) {
        await updateAdminAdById(row.id, payload);
      } else {
        await updateAdminAds([payload]);
      }
      onNotify({
        type: "ok",
        text: `${row.placement} (${row.platform}) ${!row.is_enabled ? "enabled" : "disabled"}.`,
      });
      reloadAds();
    } catch (err) {
      onNotify({
        type: "err",
        text: err instanceof AuthApiError ? err.message : "Failed to toggle ad status.",
      });
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete?.id) return;
    setDeleting(true);
    try {
      await deleteAdminAdById(pendingDelete.id);
      onNotify({ type: "ok", text: `Deleted ad "${pendingDelete.placement}".` });
      if (form.editingId === pendingDelete.id) resetForm();
      setPendingDelete(null);
      reloadAds();
    } catch (err) {
      onNotify({
        type: "err",
        text: err instanceof AuthApiError ? err.message : "Failed to delete ad.",
      });
    } finally {
      setDeleting(false);
    }
  };

  const platformItems = items.filter((item) => item.platform === platformFilter);
  const visibleItems = platformItems.filter((item) => {
    if (listFilter === "active") return item.is_enabled;
    if (listFilter === "manual") return item.provider === "manual";
    return true;
  });
  const activeCount = platformItems.filter((i) => i.is_enabled).length;
  const manualCount = platformItems.filter((i) => i.provider === "manual").length;

  if (loading) {
    return (
      <div className="surface p-10 text-center text-sm text-slate-600">
        <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-[#0866F5]" />
        Loading ad placements...
      </div>
    );
  }

  return (
    <div className="animate-panel-enter space-y-5">
      {/* Top Studio Header */}
      <div className="surface flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0866F5] to-[#102B55] text-white shadow-xs">
            <Megaphone className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-extrabold text-[#102B55]">
                Ads &amp; Sponsored Banners Studio
              </h2>
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                {activeCount} Live
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-600">
              Publish custom partner banners or AdSense/AdMob placements across Home, Jobs, Hub, Organisation, and Static pages.
            </p>
          </div>
        </div>

        <div className="inline-flex rounded-full border border-slate-200 bg-slate-50 p-1">
          {(
            [
              ["web", "Web", Globe],
              ["app", "Mobile App", Smartphone],
            ] as const
          ).map(([p, label, Icon]) => (
            <button
              key={p}
              type="button"
              onClick={() => {
                setPlatformFilter(p);
                setForm((prev) => ({
                  ...prev,
                  platform: p,
                  provider:
                    p === "app" && prev.provider === "adsense"
                      ? "admob"
                      : prev.provider,
                }));
              }}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                platformFilter === p
                  ? "bg-[#102B55] text-white shadow-xs"
                  : "text-slate-600 hover:text-[#102B55]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[410px_1fr] lg:items-start">
        {/* Left: Create / Edit Studio Form */}
        <form onSubmit={handleSubmit} className="surface space-y-4 p-5">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <LayoutTemplate className="h-4 w-4 text-[#0866F5]" />
              <h3 className="font-display text-base font-extrabold text-[#102B55]">
                {form.editingId ? "Edit Placement" : "Create / Update Ad"}
              </h3>
            </div>
            <div className="flex items-center gap-2">
              {!form.editingId && (
                <button
                  type="button"
                  onClick={applySampleTemplate}
                  className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-[#EFF7FF] px-2.5 py-1 text-[11px] font-bold text-[#0866F5] transition hover:bg-blue-100"
                >
                  <Sparkles className="h-3 w-3" />
                  <span>Sample Promo</span>
                </button>
              )}
              {form.editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-xs font-bold text-[#0866F5] hover:underline"
                >
                  + New
                </button>
              )}
            </div>
          </div>

          {/* Segmented Ad Type Switcher */}
          <div className="space-y-1.5">
            <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Ad Mode
            </span>
            <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-1">
              {(
                [
                  ["manual", "Manual Banner"],
                  ["adsense", "AdSense"],
                  ["admob", "AdMob"],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, provider: mode }))}
                  className={`rounded-lg py-2 text-xs font-bold transition ${
                    form.provider === mode
                      ? "bg-[#102B55] text-white shadow-xs"
                      : "text-slate-600 hover:bg-white hover:text-[#102B55]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <label className="block space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Target Page Preset *
              </span>
              <select
                value={form.placementPreset}
                onChange={(e) =>
                  setForm((f) => ({ ...f, placementPreset: e.target.value }))
                }
                className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-[#102B55] focus:border-[#0866F5] focus:outline-none"
              >
                {PAGE_PRESETS.map((preset) => (
                  <option key={preset.value} value={preset.value}>
                    {preset.label} ({preset.routeHint})
                  </option>
                ))}
              </select>
            </label>

            {form.placementPreset === "custom" && (
              <label className="block space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Custom Slot Key
                </span>
                <input
                  type="text"
                  value={form.customSlotKey}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, customSlotKey: e.target.value }))
                  }
                  placeholder="e.g. about-promo or gujarat-banner"
                  className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-[#102B55] focus:border-[#0866F5] focus:outline-none"
                />
              </label>
            )}

            <div className="space-y-1.5">
              <label className="block space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Specific Route Filter (Optional)
                </span>
                <input
                  type="text"
                  value={form.page_path}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, page_path: e.target.value }))
                  }
                  placeholder="/about or /states/gujarat or /organisations/*"
                  className="min-h-[38px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-[#102B55] focus:border-[#0866F5] focus:outline-none"
                />
              </label>
              <div className="flex flex-wrap gap-1">
                {QUICK_PATH_CHIPS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, page_path: chip }))}
                    className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold transition ${
                      form.page_path === chip
                        ? "border-[#0866F5] bg-[#EFF7FF] text-[#0866F5]"
                        : "border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300"
                    }`}
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {form.provider === "manual" ? (
            <div className="space-y-3 rounded-2xl border border-slate-200 bg-[#F8FAFC] p-3.5">
              <label className="block space-y-1">
                <span className="text-[11px] font-bold uppercase text-slate-500">
                  Banner Headline *
                </span>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="Crack NIC Scientist-B & PSU IT Exams"
                  className="min-h-[38px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-[#102B55] focus:border-[#0866F5] focus:outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-bold uppercase text-slate-500">
                  Supporting Text
                </span>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, description: e.target.value }))
                  }
                  placeholder="Short description shown on the sponsored card."
                  className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs text-[#102B55] focus:border-[#0866F5] focus:outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="flex items-center gap-1 text-[11px] font-bold uppercase text-slate-500">
                  <ImageIcon className="h-3 w-3" />
                  <span>Banner Image URL (Optional)</span>
                </span>
                <input
                  type="url"
                  value={form.image_url}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, image_url: e.target.value }))
                  }
                  placeholder="https://example.com/banner.png"
                  className="min-h-[38px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-[#102B55] focus:border-[#0866F5] focus:outline-none"
                />
              </label>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="block space-y-1">
                  <span className="text-[11px] font-bold uppercase text-slate-500">
                    Click Destination
                  </span>
                  <input
                    type="text"
                    value={form.target_url}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, target_url: e.target.value }))
                    }
                    placeholder="/jobs or https://..."
                    className="min-h-[38px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-[#102B55] focus:border-[#0866F5] focus:outline-none"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold uppercase text-slate-500">
                    CTA Label
                  </span>
                  <input
                    type="text"
                    value={form.cta_text}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, cta_text: e.target.value }))
                    }
                    placeholder="Explore Now"
                    className="min-h-[38px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-[#102B55] focus:border-[#0866F5] focus:outline-none"
                  />
                </label>
              </div>

              {/* Instant Live Preview */}
              <div className="space-y-1.5 border-t border-slate-200 pt-3">
                <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  <Eye className="h-3 w-3 text-[#0866F5]" />
                  <span>Live Public Card Preview</span>
                </span>
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
                  <div className="h-[3px] w-full bg-gradient-to-r from-[#FF8A00] via-[#0866F5] to-[#12B76A]" />
                  <div className="space-y-2.5 p-3.5">
                    <div className="flex items-start gap-3">
                      {form.image_url.trim() ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={form.image_url.trim()}
                          alt="Ad preview"
                          className="h-12 w-16 shrink-0 rounded-lg border border-slate-200 object-cover"
                        />
                      ) : (
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EFF7FF] text-[#0866F5]">
                          <Sparkles className="h-4 w-4" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <span className="inline-block rounded-full bg-[#EFF7FF] px-2 py-0.5 text-[9px] font-bold uppercase tracking-widest text-[#0866F5]">
                          Sponsored
                        </span>
                        <p className="mt-1 truncate text-xs font-extrabold text-[#102B55]">
                          {form.title.trim() || "Your Sponsored Banner Headline"}
                        </p>
                        <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-600">
                          {form.description.trim() || "Supporting subtitle preview appears here."}
                        </p>
                      </div>
                    </div>
                    <div className="flex justify-end border-t border-slate-100 pt-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#102B55] px-3 py-1 text-[10px] font-bold text-white">
                        <span>{form.cta_text.trim() || "Explore Now"}</span>
                        <ArrowUpRight className="h-3 w-3" />
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <label className="block space-y-1">
              <span className="text-[11px] font-bold uppercase text-slate-500">
                {form.provider === "adsense" ? "AdSense" : "AdMob"} Unit ID
              </span>
              <input
                type="text"
                value={form.ad_unit_id}
                onChange={(e) =>
                  setForm((f) => ({ ...f, ad_unit_id: e.target.value }))
                }
                placeholder="ca-pub-xxxxxxxxxxxxxxxx/xxxxxxxxxx"
                className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-xs text-[#102B55] focus:border-[#0866F5] focus:outline-none"
              />
            </label>
          )}

          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-bold text-[#102B55]">
            <span>Show immediately on public site</span>
            <input
              type="checkbox"
              checked={form.is_enabled}
              onChange={(e) =>
                setForm((f) => ({ ...f, is_enabled: e.target.checked }))
              }
              className="h-4 w-4 accent-[#0866F5]"
            />
          </label>

          <div className="flex gap-2">
            {form.editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="min-h-[42px] rounded-full border border-slate-200 px-4 text-xs font-bold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
            )}
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-full bg-[#102B55] px-5 text-xs font-bold text-white shadow-xs transition hover:bg-[#0866F5] disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : form.editingId ? (
                <Save className="h-3.5 w-3.5" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
              <span>{form.editingId ? "Save Changes" : "Publish Ad Placement"}</span>
            </button>
          </div>
        </form>

        {/* Right: Configured Slots List */}
        <section className="surface space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h3 className="font-display text-base font-extrabold text-[#102B55]">
                {platformFilter === "web" ? "Public Web Slots" : "Mobile App Slots"}
              </h3>
              <p className="text-xs text-slate-500">
                Toggle switches apply live on the public portal after one refresh.
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ["all", `All (${platformItems.length})`],
                  ["active", `Live (${activeCount})`],
                  ["manual", `Manual (${manualCount})`],
                ] as const
              ).map(([filterKey, label]) => (
                <button
                  key={filterKey}
                  type="button"
                  onClick={() => setListFilter(filterKey)}
                  className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                    listFilter === filterKey
                      ? "bg-[#102B55] text-white"
                      : "border border-slate-200 bg-white text-slate-600 hover:border-[#0866F5] hover:text-[#0866F5]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {visibleItems.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-8 text-center text-xs text-slate-500">
              No placements match the selected filter. Create one on the left!
            </div>
          ) : (
            <div className="grid gap-3.5 md:grid-cols-2">
              {visibleItems.map((slot) => {
                const isEditing = form.editingId !== null && form.editingId === slot.id;
                return (
                  <article
                    key={`${slot.platform}:${slot.placement}`}
                    className={`flex flex-col justify-between gap-4 rounded-2xl border p-4 transition ${
                      isEditing
                        ? "border-[#0866F5] bg-[#EFF7FF]/50 shadow-sm"
                        : slot.is_enabled
                          ? "border-emerald-200/80 bg-white shadow-xs hover:shadow-sm"
                          : "border-slate-200 bg-slate-50/60 hover:bg-white"
                    }`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-full bg-[#102B55] px-2.5 py-0.5 text-[11px] font-bold text-white">
                            {slot.placement}
                          </span>
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                              slot.provider === "manual"
                                ? "border-blue-200 bg-[#EFF7FF] text-[#0866F5]"
                                : "border-slate-200 bg-white text-slate-700"
                            }`}
                          >
                            {PROVIDER_LABELS[slot.provider]}
                          </span>
                        </div>

                        {slot.is_enabled && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                            <CheckCircle2 className="h-3 w-3" />
                            Live
                          </span>
                        )}
                      </div>

                      {slot.page_path && (
                        <p className="inline-block rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#102B55]">
                          Route: {slot.page_path}
                        </p>
                      )}

                      {slot.provider === "manual" ? (
                        <div className="space-y-1">
                          <p className="line-clamp-1 text-sm font-extrabold text-[#102B55]">
                            {slot.title || "Untitled Manual Banner"}
                          </p>
                          {slot.description && (
                            <p className="line-clamp-2 text-xs text-slate-600">
                              {slot.description}
                            </p>
                          )}
                          {slot.target_url && (
                            <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0866F5]">
                              <span className="truncate max-w-[220px]">{slot.target_url}</span>
                              <ExternalLink className="h-3 w-3 shrink-0" />
                            </p>
                          )}
                        </div>
                      ) : (
                        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-3 py-2">
                          <span className="block text-[10px] font-bold uppercase text-slate-400">
                            Ad Unit ID
                          </span>
                          <span className="mt-0.5 block truncate font-mono text-xs font-semibold text-[#102B55]">
                            {slot.ad_unit_id || "Not configured yet"}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={slot.is_enabled}
                        aria-label={`Toggle ${slot.placement}`}
                        onClick={() => void handleToggleEnabled(slot)}
                        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors ${
                          slot.is_enabled ? "bg-[#0866F5]" : "bg-slate-300"
                        }`}
                      >
                        <span
                          className={`inline-block h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                            slot.is_enabled ? "translate-x-5" : "translate-x-0"
                          }`}
                        />
                      </button>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          title="Edit ad"
                          onClick={() => startEdit(slot)}
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#102B55] transition hover:border-[#0866F5] hover:text-[#0866F5]"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </button>
                        {slot.id && (
                          <button
                            type="button"
                            title="Delete ad"
                            onClick={() => setPendingDelete(slot)}
                            className="rounded-xl border border-slate-200 bg-white p-1.5 text-red-600 transition hover:border-red-200 hover:bg-red-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={pendingDelete !== null}
        busy={deleting}
        title={`Delete ad "${pendingDelete?.placement ?? ""}"?`}
        message="This ad configuration will be permanently removed from the database."
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
}
