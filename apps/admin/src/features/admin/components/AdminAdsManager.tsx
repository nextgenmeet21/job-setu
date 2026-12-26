"use client";

import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { createPortal } from "react-dom";
import {
  ArrowUpRight,
  CheckCircle2,
  Edit3,
  ExternalLink,
  Eye,
  Globe,
  ImageIcon,
  Link2,
  Loader2,
  Megaphone,
  Plus,
  Save,
  Smartphone,
  Sparkles,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { AuthApiError } from "@/lib/api-client";
import { ConfirmDialog } from "./ConfirmDialog";
import {
  createAdminAd,
  deleteAdminAdById,
  fetchAdminAds,
  updateAdminAdById,
  type AdminAdPayload,
  type AdminAdPlacement,
  type AdminAdPlatform,
  type AdminAdProvider,
} from "@/features/admin/services/admin.service";

interface WebRouteOption {
  key: string;
  label: string;
  route: string;
  badgePath: string;
  group: "Public Pages" | "Candidate Portal" | "Info Pages";
}

const WEB_ROUTE_OPTIONS: WebRouteOption[] = [
  {
    key: "home",
    label: "Landing Page",
    route: "/",
    badgePath: "/",
    group: "Public Pages",
  },
  {
    key: "detail",
    label: "Job Detail Pages",
    route: "/jobs/*",
    badgePath: "/jobs/*",
    group: "Public Pages",
  },
  {
    key: "organisation",
    label: "Organisation Pages",
    route: "/organisations/*",
    badgePath: "/organisations/*",
    group: "Public Pages",
  },
  {
    key: "hub",
    label: "Hub Pages (States, Roles, Quals)",
    route: "/states/*,/roles/*,/qualifications/*,/organisation-types/*",
    badgePath: "/states/*, /roles/*",
    group: "Public Pages",
  },
  {
    key: "dashboard",
    label: "Candidate Dashboard",
    route: "/dashboard",
    badgePath: "/dashboard",
    group: "Candidate Portal",
  },
  {
    key: "dashboard_jobs",
    label: "Eligible Jobs (Portal)",
    route: "/dashboard/jobs",
    badgePath: "/dashboard/jobs",
    group: "Candidate Portal",
  },
  {
    key: "dashboard_alerts",
    label: "Closing Soon Alerts",
    route: "/dashboard/alerts",
    badgePath: "/dashboard/alerts",
    group: "Candidate Portal",
  },
  {
    key: "saved",
    label: "Saved Jobs",
    route: "/saved",
    badgePath: "/saved",
    group: "Candidate Portal",
  },
  {
    key: "about",
    label: "About Page",
    route: "/about",
    badgePath: "/about",
    group: "Info Pages",
  },
  {
    key: "contact",
    label: "Contact Page",
    route: "/contact",
    badgePath: "/contact",
    group: "Info Pages",
  },
  {
    key: "privacy",
    label: "Privacy Policy",
    route: "/privacy",
    badgePath: "/privacy",
    group: "Info Pages",
  },
  {
    key: "terms",
    label: "Terms of Service",
    route: "/terms",
    badgePath: "/terms",
    group: "Info Pages",
  },
  {
    key: "disclaimer",
    label: "Disclaimer",
    route: "/disclaimer",
    badgePath: "/disclaimer",
    group: "Info Pages",
  },
];

const APP_SLOT_PRESETS: Array<{ value: string; label: string }> = [
  { value: "home", label: "App Home Screen" },
  { value: "dashboard", label: "Candidate Dashboard" },
  { value: "listing", label: "Jobs Feed" },
  { value: "detail", label: "Job Detail Screen" },
  { value: "saved", label: "Saved Jobs Screen" },
  { value: "interstitial", label: "Interstitial Modal" },
];

const PROVIDER_LABELS: Record<AdminAdProvider, string> = {
  manual: "Manual Banner",
  adsense: "Google AdSense",
  admob: "Google AdMob",
};

const LANDING_DASHBOARD_KEYS = ["home", "dashboard"];
const CANDIDATE_PORTAL_KEYS = [
  "dashboard",
  "dashboard_jobs",
  "dashboard_alerts",
  "saved",
];
const ALL_ROUTE_KEYS = WEB_ROUTE_OPTIONS.map((o) => o.key);

interface AdFormState {
  editingId: string | null;
  editingPlacement: string | null;
  selectedWebRoutes: string[];
  appSlot: string;
  platform: AdminAdPlatform;
  provider: AdminAdProvider;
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
  editingPlacement: null,
  selectedWebRoutes: ["home", "dashboard"],
  appSlot: "home",
  platform: "web",
  provider: "manual",
  ad_unit_id: "",
  title: "",
  description: "",
  image_url: "",
  target_url: "",
  cta_text: "Explore Now",
  is_enabled: true,
};

function getWebPortalBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_WEB_URL || "http://localhost:3000").replace(
    /\/+$/,
    "",
  );
}

function resolveClickableLink(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  if (
    trimmed.toLowerCase().startsWith("https://") ||
    trimmed.toLowerCase().startsWith("http://")
  ) {
    return trimmed;
  }
  if (trimmed.startsWith("/") && !trimmed.startsWith("//") && !trimmed.includes("*")) {
    return `${getWebPortalBaseUrl()}${trimmed}`;
  }
  return null;
}

function normalizeRouteToken(raw: string): string {
  const clean = raw.trim().toLowerCase();
  if (clean.length > 1 && clean.endsWith("/")) {
    return clean.slice(0, -1);
  }
  return clean;
}

function normalizeImageLinkInput(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (
    trimmed.toLowerCase().startsWith("https://") ||
    trimmed.toLowerCase().startsWith("http://")
  ) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.hostname.includes("google.") && parsed.pathname === "/imgres") {
        const inner = parsed.searchParams.get("imgurl");
        if (
          inner &&
          (inner.toLowerCase().startsWith("https://") ||
            inner.toLowerCase().startsWith("http://"))
        ) {
          return inner;
        }
      }
    } catch {
      // Keep original link as-is if URL parser rejects unusual query characters
    }
  }
  return trimmed;
}

function sameKeySet(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  const setA = new Set(a);
  return b.every((k) => setA.has(k));
}

function inferWebRoutesFromPlacement(
  slot: Pick<AdminAdPlacement, "placement" | "page_path">,
): string[] {
  if (slot.page_path?.trim()) {
    const tokens = new Set(
      slot.page_path
        .split(",")
        .map((t) => normalizeRouteToken(t))
        .filter(Boolean),
    );
    const matched = WEB_ROUTE_OPTIONS.filter((opt) =>
      opt.route.split(",").some((part) => tokens.has(normalizeRouteToken(part))),
    ).map((opt) => opt.key);
    if (matched.length > 0) return matched;
  }
  if (slot.placement === "static_page") {
    return ["about", "contact", "privacy", "terms", "disclaimer"];
  }
  if (WEB_ROUTE_OPTIONS.some((opt) => opt.key === slot.placement)) {
    return [slot.placement];
  }
  return ["home"];
}

function buildPagePathFromRouteKeys(keys: string[]): string {
  const seen = new Set<string>();
  const parts: string[] = [];
  for (const key of keys) {
    const option = WEB_ROUTE_OPTIONS.find((opt) => opt.key === key);
    if (!option) continue;
    for (const token of option.route.split(",")) {
      const clean = token.trim();
      if (clean && !seen.has(clean)) {
        seen.add(clean);
        parts.push(clean);
      }
    }
  }
  return parts.join(",");
}

function shortRouteHash(input: string): string {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash.toString(36);
}

function resolveUniquePlacementKey(
  selectedKeys: string[],
  platform: AdminAdPlatform,
  appSlot: string,
  editingId: string | null,
  editingPlacement: string | null,
  existingItems: AdminAdPlacement[],
): string {
  if (editingId && editingPlacement) return editingPlacement;

  let base =
    platform === "app"
      ? appSlot || "home"
      : selectedKeys.length === 1
        ? selectedKeys[0]
        : `routes-${[...selectedKeys].sort().join("-")}`;

  if (base.length > 52) {
    base = `routes-${selectedKeys.slice(0, 2).join("-")}-${selectedKeys.length}-${shortRouteHash(base)}`;
  }

  const savedKeys = new Set(
    existingItems
      .filter((item) => item.id !== null && item.platform === platform)
      .map((item) => item.placement),
  );

  if (!savedKeys.has(base)) return base;

  const suffix = Date.now().toString(36).slice(-5);
  return `${base.slice(0, 50)}-${suffix}`;
}

function getSlotRouteBadges(
  slot: AdminAdPlacement,
): Array<{ label: string; path: string; href: string | null }> {
  if (slot.platform === "app") {
    const appPreset = APP_SLOT_PRESETS.find((p) => p.value === slot.placement);
    return [
      { label: appPreset?.label ?? slot.placement, path: "App Screen", href: null },
    ];
  }
  const routeKeys = inferWebRoutesFromPlacement(slot);
  return routeKeys.map((key) => {
    const opt = WEB_ROUTE_OPTIONS.find((o) => o.key === key);
    const path = opt ? opt.badgePath : slot.page_path || "/";
    return {
      label: opt ? opt.label : key,
      path,
      href: resolveClickableLink(path),
    };
  });
}

const MAX_UPLOAD_INPUT_BYTES = 5 * 1024 * 1024; // 5 MB raw file limit
const MAX_DATA_URL_CHARS = 450_000; // ~330 KB base64 safe payload

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Could not read selected image."));
    };
    reader.onerror = () => reject(new Error("Could not read selected image."));
    reader.readAsDataURL(file);
  });
}

async function compressBannerImage(file: File): Promise<string> {
  if (!/^image\/(png|jpe?g|webp|gif)$/i.test(file.type)) {
    throw new Error("Please select a PNG, JPG, WebP, or GIF image.");
  }
  if (file.size > MAX_UPLOAD_INPUT_BYTES) {
    throw new Error("Selected image is larger than 5 MB.");
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  if (file.type === "image/gif" && rawDataUrl.length <= MAX_DATA_URL_CHARS) {
    return rawDataUrl;
  }

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Unable to decode image file."));
    el.src = rawDataUrl;
  });

  const maxWidth = 640;
  const scale = img.width > maxWidth ? maxWidth / img.width : 1;
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return rawDataUrl;

  ctx.drawImage(img, 0, 0, width, height);
  const compressed = canvas.toDataURL("image/webp", 0.82);
  const output = compressed.startsWith("data:image/webp")
    ? compressed
    : canvas.toDataURL("image/jpeg", 0.82);

  const chosen =
    rawDataUrl.length <= MAX_DATA_URL_CHARS && rawDataUrl.length < output.length
      ? rawDataUrl
      : output;
  if (chosen.length > MAX_DATA_URL_CHARS) {
    throw new Error("Compressed banner image is still too large. Please pick a smaller image.");
  }
  return chosen;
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
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<AdFormState>(INITIAL_FORM);
  const [imagePreviewBroken, setImagePreviewBroken] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<AdminAdPlacement | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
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

  const closeModal = useCallback(() => {
    if (saving) return;
    setModalOpen(false);
    setImagePreviewBroken(false);
    setForm({ ...INITIAL_FORM, platform: platformFilter });
  }, [platformFilter, saving]);

  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeModal();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalOpen, closeModal]);

  const openCreateModal = () => {
    setImagePreviewBroken(false);
    setForm({
      ...INITIAL_FORM,
      platform: platformFilter,
      provider: platformFilter === "app" ? "admob" : "manual",
    });
    setModalOpen(true);
  };

  const toggleWebRoute = (routeKey: string) => {
    setForm((prev) => {
      const exists = prev.selectedWebRoutes.includes(routeKey);
      const next = exists
        ? prev.selectedWebRoutes.filter((k) => k !== routeKey)
        : [...prev.selectedWebRoutes, routeKey];
      return { ...prev, selectedWebRoutes: next };
    });
  };

  const handleBannerImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setUploadingImage(true);
    try {
      const dataUrl = await compressBannerImage(file);
      setImagePreviewBroken(false);
      setForm((prev) => ({ ...prev, image_url: dataUrl }));
      onNotify({ type: "ok", text: `Uploaded "${file.name}" for banner preview.` });
    } catch (err) {
      onNotify({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to process image.",
      });
    } finally {
      setUploadingImage(false);
    }
  };

  const applySampleTemplate = () => {
    setImagePreviewBroken(false);
    setForm((prev) => ({
      ...prev,
      provider: "manual",
      selectedWebRoutes: LANDING_DASHBOARD_KEYS,
      title: "Get Instant Govt IT Notification Alerts",
      description:
        "Complete your profile once to match NIC, PSU, and Public Sector Bank IT drives automatically.",
      target_url: "/dashboard/jobs",
      cta_text: "Explore Jobs",
      is_enabled: true,
    }));
  };

  const startEdit = (row: AdminAdPlacement) => {
    setImagePreviewBroken(false);
    setForm({
      editingId: row.id,
      editingPlacement: row.placement,
      selectedWebRoutes:
        row.platform === "web" ? inferWebRoutesFromPlacement(row) : ["home"],
      appSlot: row.placement || "home",
      platform: row.platform,
      provider: row.provider,
      ad_unit_id: row.ad_unit_id ?? "",
      title: row.title ?? "",
      description: row.description ?? "",
      image_url: row.image_url ?? "",
      target_url: row.target_url ?? "",
      cta_text: row.cta_text ?? "Explore Now",
      is_enabled: row.is_enabled,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    if (form.platform === "web" && form.selectedWebRoutes.length === 0) {
      onNotify({
        type: "err",
        text: "Select at least one route where users will see this ad.",
      });
      return;
    }

    if (form.provider === "manual" && !form.title.trim()) {
      onNotify({ type: "err", text: "Enter a banner headline for a Manual Ad." });
      return;
    }

    const resolvedPlacement = resolveUniquePlacementKey(
      form.selectedWebRoutes,
      form.platform,
      form.appSlot,
      form.editingId,
      form.editingPlacement,
      items,
    );

    const resolvedPagePath =
      form.platform === "web"
        ? buildPagePathFromRouteKeys(form.selectedWebRoutes) || null
        : null;

    const cleanImage =
      form.provider === "manual"
        ? normalizeImageLinkInput(form.image_url) || null
        : null;

    const payload: AdminAdPayload = {
      placement: resolvedPlacement,
      platform: form.platform,
      provider: form.provider,
      ad_unit_id: form.provider === "manual" ? null : form.ad_unit_id.trim() || null,
      page_path: resolvedPagePath,
      title: form.provider === "manual" ? form.title.trim() || null : null,
      description: form.provider === "manual" ? form.description.trim() || null : null,
      image_url: cleanImage,
      target_url: form.provider === "manual" ? form.target_url.trim() || null : null,
      cta_text: form.provider === "manual" ? form.cta_text.trim() || null : null,
      is_enabled: form.is_enabled,
    };

    setSaving(true);
    try {
      if (form.editingId) {
        await updateAdminAdById(form.editingId, payload);
        onNotify({ type: "ok", text: "Ad updated and synced live." });
      } else {
        await createAdminAd(payload);
        onNotify({ type: "ok", text: "New ad added to the list." });
      }
      setModalOpen(false);
      setImagePreviewBroken(false);
      setForm({ ...INITIAL_FORM, platform: platformFilter });
      reloadAds();
    } catch (err) {
      onNotify({
        type: "err",
        text: err instanceof AuthApiError ? err.message : "Failed to save ad.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleEnabled = async (row: AdminAdPlacement) => {
    if (!row.id) return;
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
      await updateAdminAdById(row.id, payload);
      onNotify({
        type: "ok",
        text: `Ad ${!row.is_enabled ? "enabled" : "paused"} live.`,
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
      onNotify({ type: "ok", text: "Ad deleted from list." });
      if (form.editingId === pendingDelete.id) closeModal();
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

  const savedPlatformItems = items.filter(
    (item) => item.id !== null && item.platform === platformFilter,
  );
  const visibleItems = savedPlatformItems.filter((item) => {
    if (listFilter === "active") return item.is_enabled;
    if (listFilter === "manual") return item.provider === "manual";
    return true;
  });
  const activeCount = savedPlatformItems.filter((i) => i.is_enabled).length;
  const manualCount = savedPlatformItems.filter((i) => i.provider === "manual").length;

  const previewImgSrc = normalizeImageLinkInput(form.image_url);
  const resolvedTargetTestHref = resolveClickableLink(form.target_url);

  const isLandingDashActive = sameKeySet(
    form.selectedWebRoutes,
    LANDING_DASHBOARD_KEYS,
  );
  const isCandidatePortalActive = sameKeySet(
    form.selectedWebRoutes,
    CANDIDATE_PORTAL_KEYS,
  );
  const isAllRoutesActive = sameKeySet(form.selectedWebRoutes, ALL_ROUTE_KEYS);

  const modalNode =
    modalOpen && typeof document !== "undefined"
      ? createPortal(
          <div
            className="fixed inset-0 z-[80] flex items-center justify-center bg-[#0B192C]/50 p-3 backdrop-blur-md sm:p-6"
            role="dialog"
            aria-modal="true"
            aria-label={form.editingId ? "Edit Ad Placement" : "Add New Ad"}
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) closeModal();
            }}
          >
            <form
              onSubmit={handleSubmit}
              className="flex max-h-[90dvh] w-full max-w-5xl flex-col overflow-hidden rounded-[28px] modal-panel"
            >
              <span
                aria-hidden="true"
                className="h-[3px] shrink-0 bg-gradient-to-r from-[#F97316] via-[#2563EB]/40 to-[#10B981]"
              />

              {/* Modal Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-[#EFF6FF]/80 px-5 py-4 sm:px-7">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
                    {form.platform === "web"
                      ? "Web & Candidate Portal Ad"
                      : "Mobile App Ad"}
                  </p>
                  <h2 className="font-display text-lg font-extrabold text-[#0B192C] sm:text-xl">
                    {form.editingId ? "Edit Ad Placement" : "Add New Ad"}
                  </h2>
                </div>

                <div className="flex items-center gap-2">
                  {!form.editingId && (
                    <button
                      type="button"
                      onClick={applySampleTemplate}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-blue-200 bg-white px-3.5 py-1.5 text-xs font-bold text-[#2563EB] shadow-2xs transition hover:border-[#2563EB] hover:bg-[#EFF6FF]"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>Sample Promo</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={closeModal}
                    aria-label="Close modal"
                    className="cursor-pointer rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 hover:text-[#0B192C]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Modal Body: Spacious 2-Column UX */}
              <div className="grid flex-1 gap-6 overflow-y-auto px-5 py-5 sm:px-7 lg:grid-cols-[1.15fr_0.85fr]">
                {/* Left Column: Mode, Content, Image & Links */}
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Ad Mode
                    </span>
                    <div className="grid grid-cols-3 gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-1.5">
                      {(
                        [
                          ["manual", "Manual Banner"],
                          ["adsense", "Google AdSense"],
                          ["admob", "Google AdMob"],
                        ] as const
                      ).map(([mode, label]) => {
                        const active = form.provider === mode;
                        return (
                          <button
                            key={mode}
                            type="button"
                            aria-pressed={active}
                            onClick={() => setForm((f) => ({ ...f, provider: mode }))}
                            className={`cursor-pointer rounded-xl py-2.5 text-xs font-bold transition ${
                              active
                                ? "bg-[#0B192C] text-white shadow-xs"
                                : "text-slate-600 hover:bg-white hover:text-[#0B192C]"
                            }`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {form.provider === "manual" ? (
                    <div className="space-y-4 rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4">
                      <label className="block space-y-1">
                        <span className="text-[11px] font-bold uppercase text-slate-500">
                          Banner Headline *
                        </span>
                        <input
                          type="text"
                          required
                          value={form.title}
                          onChange={(e) =>
                            setForm((f) => ({ ...f, title: e.target.value }))
                          }
                          placeholder="Crack NIC Scientist-B & PSU IT Exams"
                          className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-[#0B192C] focus:border-[#2563EB] focus:outline-none"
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
                          className="w-full rounded-xl border border-slate-200 bg-white p-3 text-xs text-[#0B192C] focus:border-[#2563EB] focus:outline-none"
                        />
                      </label>

                      {/* Banner Image: Paste Any Image Link OR Upload File */}
                      <div className="space-y-2.5 rounded-2xl border border-slate-200 bg-white p-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-slate-600">
                            <ImageIcon className="h-3.5 w-3.5 text-[#2563EB]" />
                            <span>Banner Image (Link or Upload)</span>
                          </span>
                          {form.image_url.trim() && (
                            <button
                              type="button"
                              onClick={() => {
                                setImagePreviewBroken(false);
                                setForm((f) => ({ ...f, image_url: "" }));
                              }}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2.5 py-1 text-[10px] font-bold text-red-700 transition hover:bg-red-100"
                            >
                              <X className="h-3 w-3" />
                              <span>Remove Image</span>
                            </button>
                          )}
                        </div>

                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                          <div className="relative flex-1">
                            <Link2 className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                            <input
                              type="text"
                              value={form.image_url}
                              onChange={(e) => {
                                setImagePreviewBroken(false);
                                setForm((f) => ({ ...f, image_url: e.target.value }));
                              }}
                              placeholder="Paste any Google Image link or https://... URL"
                              className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50/70 pr-3 pl-9 text-xs text-[#0B192C] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                            />
                          </div>

                          <label className="inline-flex min-h-[42px] shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#2563EB] bg-[#EFF6FF] px-4 text-xs font-bold text-[#2563EB] transition hover:bg-[#2563EB] hover:text-white">
                            {uploadingImage ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <UploadCloud className="h-3.5 w-3.5" />
                            )}
                            <span>{uploadingImage ? "Uploading..." : "Upload File"}</span>
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp,image/gif"
                              disabled={uploadingImage}
                              onChange={(e) => void handleBannerImageUpload(e)}
                              className="sr-only"
                            />
                          </label>
                        </div>

                        {previewImgSrc && imagePreviewBroken && (
                          <p className="text-[11px] font-medium text-amber-700">
                            Preview could not load directly from that host, or check if you copied the direct image URL.
                          </p>
                        )}
                      </div>

                      {/* Destination Link + CTA Label */}
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold uppercase text-slate-500">
                              Click Destination Link
                            </span>
                            {resolvedTargetTestHref && (
                              <a
                                href={resolvedTargetTestHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[10px] font-bold text-[#2563EB] hover:underline"
                              >
                                <span>Open link</span>
                                <ExternalLink className="h-2.5 w-2.5" />
                              </a>
                            )}
                          </div>
                          <input
                            type="text"
                            value={form.target_url}
                            onChange={(e) =>
                              setForm((f) => ({ ...f, target_url: e.target.value }))
                            }
                            placeholder="https://... or /dashboard/jobs"
                            className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3.5 text-xs text-[#0B192C] focus:border-[#2563EB] focus:outline-none"
                          />
                        </div>

                        <label className="block space-y-1">
                          <span className="text-[11px] font-bold uppercase text-slate-500">
                            CTA Button Label
                          </span>
                          <input
                            type="text"
                            value={form.cta_text}
                            onChange={(e) =>
                              setForm((f) => ({ ...f, cta_text: e.target.value }))
                            }
                            placeholder="Explore Now"
                            className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3.5 text-xs text-[#0B192C] focus:border-[#2563EB] focus:outline-none"
                          />
                        </label>
                      </div>
                    </div>
                  ) : (
                    <label className="block space-y-1.5 rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4">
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
                        className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3.5 font-mono text-xs text-[#0B192C] focus:border-[#2563EB] focus:outline-none"
                      />
                    </label>
                  )}

                  {/* Active Status Toggle Row */}
                  <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs font-bold text-[#0B192C] transition hover:border-[#2563EB]/40">
                    <div>
                      <span className="block">Show immediately on selected routes</span>
                      <span className="text-[11px] font-normal text-slate-500">
                        Turn off to save as paused draft without showing publicly.
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={form.is_enabled}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, is_enabled: e.target.checked }))
                      }
                      className="h-4 w-4 accent-[#2563EB]"
                    />
                  </label>
                </div>

                {/* Right Column: Routes Selector & Instant Live Preview */}
                <div className="space-y-4">
                  {form.platform === "web" ? (
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                          Show On Specific Routes *
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            form.selectedWebRoutes.length > 0
                              ? "bg-[#EFF6FF] text-[#2563EB]"
                              : "bg-amber-50 text-amber-800"
                          }`}
                        >
                          {form.selectedWebRoutes.length} selected
                        </span>
                      </div>

                      {/* Quick Preset Pills with True Active State */}
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          aria-pressed={isLandingDashActive}
                          onClick={() =>
                            setForm((f) => ({
                              ...f,
                              selectedWebRoutes: LANDING_DASHBOARD_KEYS,
                            }))
                          }
                          className={`cursor-pointer rounded-full border px-3 py-1 text-[11px] font-bold transition ${
                            isLandingDashActive
                              ? "border-[#2563EB] bg-[#2563EB] text-white shadow-2xs"
                              : "border-slate-200 bg-white text-slate-700 hover:border-[#2563EB] hover:text-[#2563EB]"
                          }`}
                        >
                          Landing + Dashboard
                        </button>
                        <button
                          type="button"
                          aria-pressed={isCandidatePortalActive}
                          onClick={() =>
                            setForm((f) => ({
                              ...f,
                              selectedWebRoutes: CANDIDATE_PORTAL_KEYS,
                            }))
                          }
                          className={`cursor-pointer rounded-full border px-3 py-1 text-[11px] font-bold transition ${
                            isCandidatePortalActive
                              ? "border-[#2563EB] bg-[#2563EB] text-white shadow-2xs"
                              : "border-slate-200 bg-white text-slate-700 hover:border-[#2563EB] hover:text-[#2563EB]"
                          }`}
                        >
                          Candidate Portal
                        </button>
                        <button
                          type="button"
                          aria-pressed={isAllRoutesActive}
                          onClick={() =>
                            setForm((f) => ({
                              ...f,
                              selectedWebRoutes: ALL_ROUTE_KEYS,
                            }))
                          }
                          className={`cursor-pointer rounded-full border px-3 py-1 text-[11px] font-bold transition ${
                            isAllRoutesActive
                              ? "border-[#2563EB] bg-[#2563EB] text-white shadow-2xs"
                              : "border-slate-200 bg-white text-slate-700 hover:border-[#2563EB] hover:text-[#2563EB]"
                          }`}
                        >
                          All Routes
                        </button>
                        <button
                          type="button"
                          disabled={form.selectedWebRoutes.length === 0}
                          onClick={() =>
                            setForm((f) => ({ ...f, selectedWebRoutes: [] }))
                          }
                          className="cursor-pointer rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-bold text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-45"
                        >
                          Clear
                        </button>
                      </div>

                      {/* Route Checklist */}
                      <div className="max-h-72 space-y-2.5 overflow-y-auto rounded-2xl border border-slate-200 bg-[#F8FAFC] p-3">
                        {(["Public Pages", "Candidate Portal", "Info Pages"] as const).map(
                          (groupName) => {
                            const groupItems = WEB_ROUTE_OPTIONS.filter(
                              (o) => o.group === groupName,
                            );
                            return (
                              <div key={groupName} className="space-y-1.5">
                                <span className="block px-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                  {groupName}
                                </span>
                                <div className="space-y-1.5">
                                  {groupItems.map((routeOpt) => {
                                    const checked = form.selectedWebRoutes.includes(
                                      routeOpt.key,
                                    );
                                    return (
                                      <label
                                        key={routeOpt.key}
                                        className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 transition ${
                                          checked
                                            ? "border-[#2563EB] bg-[#EFF6FF] shadow-2xs"
                                            : "border-slate-200 bg-white hover:border-slate-300"
                                        }`}
                                      >
                                        <div className="flex min-w-0 items-center gap-2.5">
                                          <input
                                            type="checkbox"
                                            checked={checked}
                                            onChange={() => toggleWebRoute(routeOpt.key)}
                                            className="h-4 w-4 shrink-0 accent-[#2563EB]"
                                          />
                                          <span className="text-xs font-bold text-[#0B192C]">
                                            {routeOpt.label}
                                          </span>
                                        </div>
                                        <span className="shrink-0 rounded-md bg-white/90 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-500">
                                          {routeOpt.badgePath}
                                        </span>
                                      </label>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          },
                        )}
                      </div>
                    </div>
                  ) : (
                    <label className="block space-y-1.5">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        App Screen Slot *
                      </span>
                      <select
                        value={form.appSlot}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, appSlot: e.target.value }))
                        }
                        className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-[#0B192C] focus:border-[#2563EB] focus:outline-none"
                      >
                        {APP_SLOT_PRESETS.map((preset) => (
                          <option key={preset.value} value={preset.value}>
                            {preset.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}

                  {/* Instant Public Card Preview */}
                  {form.provider === "manual" && (
                    <div className="space-y-1.5 rounded-2xl border border-slate-200 bg-[#F8FAFC] p-3.5">
                      <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        <Eye className="h-3.5 w-3.5 text-[#2563EB]" />
                        <span>Live Banner Preview</span>
                      </span>
                      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
                        <div className="h-[3px] w-full bg-gradient-to-r from-[#F97316] via-[#2563EB] to-[#10B981]" />
                        <div className="space-y-3 p-3.5">
                          <div className="flex items-start gap-3">
                            {previewImgSrc && !imagePreviewBroken ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={previewImgSrc}
                                alt="Ad preview"
                                referrerPolicy="no-referrer"
                                onError={() => setImagePreviewBroken(true)}
                                className="h-14 w-20 shrink-0 rounded-xl border border-slate-200 object-cover"
                              />
                            ) : (
                              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#2563EB]">
                                <Sparkles className="h-5 w-5" />
                              </div>
                            )}
                            <div className="min-w-0 flex-1">
                              <span className="inline-block rounded-full bg-[#EFF6FF] px-2 py-0.5 text-[9px] font-bold uppercase tracking-widest text-[#2563EB]">
                                Sponsored
                              </span>
                              <p className="mt-1 truncate text-xs font-extrabold text-[#0B192C]">
                                {form.title.trim() || "Your Sponsored Banner Headline"}
                              </p>
                              <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-600">
                                {form.description.trim() ||
                                  "Supporting subtitle preview appears here."}
                              </p>
                            </div>
                          </div>

                          {form.target_url.trim() && (
                            <div className="flex justify-end border-t border-slate-100 pt-2.5">
                              {resolvedTargetTestHref ? (
                                <a
                                  href={resolvedTargetTestHref}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 rounded-full bg-[#0B192C] px-3.5 py-1.5 text-[11px] font-bold text-white transition hover:bg-[#2563EB]"
                                >
                                  <span>{form.cta_text.trim() || "Explore Now"}</span>
                                  <ArrowUpRight className="h-3.5 w-3.5" />
                                </a>
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded-full bg-[#0B192C] px-3.5 py-1.5 text-[11px] font-bold text-white">
                                  <span>{form.cta_text.trim() || "Explore Now"}</span>
                                  <ArrowUpRight className="h-3.5 w-3.5" />
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Sticky Modal Footer */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/90 px-5 py-3.5 sm:px-7">
                <p className="text-[11px] font-medium text-slate-500">
                  {form.platform === "web" && form.selectedWebRoutes.length === 0
                    ? "Pick at least 1 route on the right to publish."
                    : "Changes sync to the public site immediately on save."}
                </p>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={closeModal}
                    disabled={saving}
                    className="min-h-[42px] cursor-pointer rounded-full border border-slate-200 bg-white px-5 text-xs font-bold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[#0B192C] px-6 text-xs font-bold text-white shadow-xs transition hover:bg-[#2563EB] disabled:opacity-60"
                  >
                    {saving ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : form.editingId ? (
                      <Save className="h-3.5 w-3.5" />
                    ) : (
                      <Plus className="h-3.5 w-3.5" />
                    )}
                    <span>{form.editingId ? "Save Changes" : "Publish Ad"}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>,
          document.body,
        )
      : null;

  if (loading) {
    return (
      <div className="surface p-10 text-center text-sm text-slate-600">
        <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-[#2563EB]" />
        Loading ads list...
      </div>
    );
  }

  return (
    <div className="animate-panel-enter space-y-5">
      {/* Top Bar: Title + Platform Toggle + Add Ad Button */}
      <div className="surface flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#2563EB] to-[#0B192C] text-white shadow-xs">
            <Megaphone className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-extrabold text-[#0B192C]">
                Ads &amp; Sponsored Banners
              </h2>
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                {activeCount} Live
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-600">
              Manage your ad list and publish banners or AdSense/AdMob units across Landing Page, Candidate Dashboard, and Portal routes.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-full border border-slate-200 bg-slate-50 p-1">
            {(
              [
                ["web", "Web", Globe],
                ["app", "Mobile App", Smartphone],
              ] as const
            ).map(([p, label, Icon]) => {
              const active = platformFilter === p;
              return (
                <button
                  key={p}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setPlatformFilter(p)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                    active
                      ? "bg-[#0B192C] text-white shadow-xs"
                      : "text-slate-600 hover:text-[#0B192C]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-full bg-[#0B192C] px-5 text-xs font-bold text-white shadow-xs transition hover:bg-[#2563EB]"
          >
            <Plus className="h-4 w-4" />
            <span>Add Ad</span>
          </button>
        </div>
      </div>

      {/* Main Full-Width Ads List */}
      <section className="surface overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div>
            <h3 className="font-display text-base font-extrabold text-[#0B192C]">
              {platformFilter === "web" ? "Web Ads List" : "Mobile App Ads List"}
            </h3>
            <p className="text-xs text-slate-500">
              Toggle Live switches anytime — changes appear on the portal after one refresh.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ["all", `All (${savedPlatformItems.length})`],
                ["active", `Live (${activeCount})`],
                ["manual", `Manual (${manualCount})`],
              ] as const
            ).map(([filterKey, label]) => {
              const active = listFilter === filterKey;
              return (
                <button
                  key={filterKey}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setListFilter(filterKey)}
                  className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                    active
                      ? "bg-[#0B192C] text-white shadow-2xs"
                      : "border border-slate-200 bg-white text-slate-600 hover:border-[#2563EB] hover:text-[#2563EB]"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {visibleItems.length === 0 ? (
          <div className="p-10 text-center">
            <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-[#EFF6FF] text-[#2563EB]">
              <Megaphone className="h-6 w-6" />
            </div>
            <h4 className="font-display mt-3 text-base font-extrabold text-[#0B192C]">
              No Ads in This List Yet
            </h4>
            <p className="mx-auto mt-1 max-w-md text-xs text-slate-500">
              Click &ldquo;Add Ad&rdquo; to publish a banner with an image link or uploaded file, destination URL, and specific display routes.
            </p>
            <button
              type="button"
              onClick={openCreateModal}
              className="mt-4 inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full bg-[#0B192C] px-5 text-xs font-bold text-white transition hover:bg-[#2563EB]"
            >
              <Plus className="h-4 w-4" />
              <span>Add First Ad</span>
            </button>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="px-5 py-3">Ad Details</th>
                    <th className="px-4 py-3">Mode</th>
                    <th className="px-4 py-3">Display Routes</th>
                    <th className="px-4 py-3">Destination Link</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {visibleItems.map((slot) => {
                    const routeBadges = getSlotRouteBadges(slot);
                    const destHref = slot.target_url
                      ? resolveClickableLink(slot.target_url)
                      : null;
                    return (
                      <tr
                        key={slot.id ?? `${slot.platform}:${slot.placement}`}
                        className="transition hover:bg-slate-50/70"
                      >
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            {slot.image_url ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={slot.image_url}
                                alt={slot.title ?? "Ad banner"}
                                referrerPolicy="no-referrer"
                                className="h-11 w-14 shrink-0 rounded-xl border border-slate-200 bg-slate-50 object-cover"
                              />
                            ) : (
                              <div className="flex h-11 w-14 shrink-0 items-center justify-center rounded-xl border border-[#2563EB]/15 bg-[#EFF6FF] text-[#2563EB]">
                                <Sparkles className="h-4 w-4" />
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="max-w-[260px] truncate font-bold text-[#0B192C]">
                                {slot.provider === "manual"
                                  ? slot.title || "Untitled Manual Banner"
                                  : slot.ad_unit_id || "Ad Unit Not Configured"}
                              </p>
                              {slot.provider === "manual" && slot.description && (
                                <p className="mt-0.5 line-clamp-1 max-w-[260px] text-[11px] text-slate-500">
                                  {slot.description}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-4">
                          <span
                            className={`inline-flex whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                              slot.provider === "manual"
                                ? "border-blue-200 bg-[#EFF6FF] text-[#2563EB]"
                                : "border-slate-200 bg-white text-slate-700"
                            }`}
                          >
                            {PROVIDER_LABELS[slot.provider]}
                          </span>
                        </td>

                        <td className="px-4 py-4">
                          <div className="flex max-w-[300px] flex-wrap gap-1.5">
                            {routeBadges.map((badge) =>
                              badge.href ? (
                                <a
                                  key={`${badge.label}:${badge.path}`}
                                  href={badge.href}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title={`Open ${badge.label}`}
                                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-[#0B192C] transition hover:border-[#2563EB] hover:bg-[#EFF6FF] hover:text-[#2563EB]"
                                >
                                  <span>{badge.label}</span>
                                  <span className="font-mono text-[10px] text-slate-500">
                                    {badge.path}
                                  </span>
                                </a>
                              ) : (
                                <span
                                  key={`${badge.label}:${badge.path}`}
                                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-[#0B192C]"
                                >
                                  <span>{badge.label}</span>
                                  <span className="font-mono text-[10px] text-slate-500">
                                    {badge.path}
                                  </span>
                                </span>
                              ),
                            )}
                          </div>
                        </td>

                        <td className="px-4 py-4">
                          {destHref ? (
                            <a
                              href={destHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex max-w-[200px] items-center gap-1 font-semibold text-[#2563EB] hover:underline"
                            >
                              <span className="truncate">{slot.target_url}</span>
                              <ExternalLink className="h-3 w-3 shrink-0" />
                            </a>
                          ) : slot.target_url ? (
                            <span className="truncate text-slate-600">{slot.target_url}</span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>

                        <td className="px-4 py-4">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              role="switch"
                              aria-checked={slot.is_enabled}
                              aria-label={`Toggle ${slot.title ?? slot.placement}`}
                              onClick={() => void handleToggleEnabled(slot)}
                              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors ${
                                slot.is_enabled ? "bg-[#2563EB]" : "bg-slate-300"
                              }`}
                            >
                              <span
                                className={`inline-block h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                                  slot.is_enabled ? "translate-x-5" : "translate-x-0"
                                }`}
                              />
                            </button>
                            {slot.is_enabled ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Live
                              </span>
                            ) : (
                              <span className="text-[11px] font-semibold text-slate-400">
                                Paused
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="px-5 py-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              title="Edit ad"
                              onClick={() => startEdit(slot)}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0B192C] transition hover:border-[#2563EB] hover:text-[#2563EB]"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              <span>Edit</span>
                            </button>
                            {slot.id && (
                              <button
                                type="button"
                                title="Delete ad"
                                onClick={() => setPendingDelete(slot)}
                                className="cursor-pointer rounded-xl border border-slate-200 bg-white p-1.5 text-red-600 transition hover:border-red-200 hover:bg-red-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List */}
            <div className="grid gap-3 p-4 md:hidden">
              {visibleItems.map((slot) => {
                const routeBadges = getSlotRouteBadges(slot);
                const destHref = slot.target_url
                  ? resolveClickableLink(slot.target_url)
                  : null;
                return (
                  <article
                    key={slot.id ?? `${slot.platform}:${slot.placement}`}
                    className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-3">
                        {slot.image_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={slot.image_url}
                            alt={slot.title ?? "Ad banner"}
                            referrerPolicy="no-referrer"
                            className="h-12 w-14 shrink-0 rounded-xl border border-slate-200 object-cover"
                          />
                        ) : (
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#2563EB]">
                            <Sparkles className="h-5 w-5" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <span className="inline-block rounded-full border border-blue-200 bg-[#EFF6FF] px-2 py-0.5 text-[10px] font-bold text-[#2563EB]">
                            {PROVIDER_LABELS[slot.provider]}
                          </span>
                          <p className="mt-1 truncate text-sm font-extrabold text-[#0B192C]">
                            {slot.provider === "manual"
                              ? slot.title || "Untitled Manual Banner"
                              : slot.ad_unit_id || "Ad Unit"}
                          </p>
                        </div>
                      </div>

                      {slot.is_enabled && (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                          <CheckCircle2 className="h-3 w-3" />
                          Live
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {routeBadges.map((badge) =>
                        badge.href ? (
                          <a
                            key={`${badge.label}:${badge.path}`}
                            href={badge.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-[#0B192C] hover:border-[#2563EB] hover:text-[#2563EB]"
                          >
                            <span>{badge.label}</span>
                            <span className="font-mono text-[10px] text-slate-500">
                              {badge.path}
                            </span>
                          </a>
                        ) : (
                          <span
                            key={`${badge.label}:${badge.path}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-[#0B192C]"
                          >
                            <span>{badge.label}</span>
                            <span className="font-mono text-[10px] text-slate-500">
                              {badge.path}
                            </span>
                          </span>
                        ),
                      )}
                    </div>

                    {destHref && (
                      <a
                        href={destHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex max-w-full items-center gap-1 text-xs font-semibold text-[#2563EB] hover:underline"
                      >
                        <span className="truncate">{slot.target_url}</span>
                        <ExternalLink className="h-3 w-3 shrink-0" />
                      </a>
                    )}

                    <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={slot.is_enabled}
                        aria-label={`Toggle ${slot.title ?? slot.placement}`}
                        onClick={() => void handleToggleEnabled(slot)}
                        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors ${
                          slot.is_enabled ? "bg-[#2563EB]" : "bg-slate-300"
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
                          onClick={() => startEdit(slot)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B192C] hover:border-[#2563EB] hover:text-[#2563EB]"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </button>
                        {slot.id && (
                          <button
                            type="button"
                            onClick={() => setPendingDelete(slot)}
                            className="cursor-pointer rounded-xl border border-slate-200 bg-white p-1.5 text-red-600 hover:bg-red-50"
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
          </>
        )}
      </section>

      {modalNode}

      <ConfirmDialog
        open={pendingDelete !== null}
        busy={deleting}
        title={`Delete "${pendingDelete?.title || pendingDelete?.placement || "ad"}"?`}
        message="This ad configuration will be permanently removed from the database."
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
}
