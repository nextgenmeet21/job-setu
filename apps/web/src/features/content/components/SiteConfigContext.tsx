"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import Image from "next/image";
import { getAuthApiBaseUrl } from "@/features/auth/services/auth.service";

export interface PublicSiteSocialLinks {
  facebook: string;
  twitter: string;
  linkedin: string;
  telegram: string;
  instagram: string;
  youtube: string;
}

export interface PublicSitePagesCopy {
  home: {
    hero_badge: string;
    hero_subtitle: string;
    hero_primary_cta: string;
    hero_secondary_cta: string;
    alerts_heading: string;
    alerts_subtitle: string;
    cta_heading: string;
    cta_subtitle: string;
  };
  jobs: {
    heading: string;
    subtitle: string;
  };
  login: {
    badge: string;
    heading: string;
    subtitle: string;
    security_title: string;
    security_description: string;
  };
}

export type AdPlacementSlot =
  | "home"
  | "dashboard"
  | "dashboard_jobs"
  | "dashboard_alerts"
  | "saved"
  | "listing"
  | "detail"
  | "hub"
  | "organisation"
  | "static_page"
  | "interstitial";

export interface PublicAdSlotConfig {
  id: string | null;
  placement: string;
  is_enabled: boolean;
  provider: "adsense" | "admob" | "manual";
  ad_unit_id: string | null;
  page_path: string | null;
  title: string | null;
  description: string | null;
  image_url: string | null;
  target_url: string | null;
  cta_text: string | null;
}

export interface PublicSiteGlanceStats {
  active_jobs: number | null;
  registered_users: number | null;
  organizations: number | null;
  total_vacancies: number | null;
}

export interface PublicSiteConfig {
  site_name: string;
  logo_url: string;
  tagline: string;
  support_email: string;
  disclaimer_text: string;
  social_links: PublicSiteSocialLinks;
  pages_copy: PublicSitePagesCopy;
  glance_stats?: PublicSiteGlanceStats;
  ads?: Partial<Record<AdPlacementSlot, PublicAdSlotConfig>>;
  ad_items?: PublicAdSlotConfig[];
}

export const DEFAULT_SITE_CONFIG: PublicSiteConfig = {
  site_name: "Job Setu",
  logo_url: "/job-setu-logo.png",
  tagline: "Indian Government IT Jobs Discovery Platform",
  support_email: "support@jobsetu.in",
  disclaimer_text:
    "Job Setu is an independent platform and is not affiliated with any government department. Always verify recruitment notices on the hiring organisation's official portal.",
  social_links: {
    facebook: "",
    twitter: "",
    linkedin: "",
    telegram: "",
    instagram: "",
    youtube: "",
  },
  pages_copy: {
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
  },
  glance_stats: {
    active_jobs: null,
    registered_users: null,
    organizations: null,
    total_vacancies: null,
  },
};

const SiteConfigContext = createContext<PublicSiteConfig>(DEFAULT_SITE_CONFIG);

export function sanitizePublicUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed;
  if (
    trimmed.toLowerCase().startsWith("https://") ||
    trimmed.toLowerCase().startsWith("http://")
  ) {
    return trimmed;
  }
  return null;
}

export function sanitizePublicImageUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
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
      // Keep original http(s) URL if URL parsing throws on unusual characters
    }
    return trimmed;
  }
  const direct = sanitizePublicUrl(trimmed);
  if (direct) return direct;
  if (
    /^data:image\/(png|jpe?g|webp|gif|avif);base64,[A-Za-z0-9+/=]+$/i.test(
      trimmed,
    )
  ) {
    return trimmed;
  }
  return null;
}

function pickStr(val: unknown, fallback: string): string {
  return typeof val === "string" && val.trim() ? val.trim() : fallback;
}

const CONFIG_CACHE_TTL_MS = 60_000;
let cachedConfigPayload: {
  data: Partial<PublicSiteConfig>;
  expiresAt: number;
} | null = null;
let inFlightConfigPromise: Promise<Partial<PublicSiteConfig> | null> | null =
  null;

function fetchPublicSiteConfig(
  baseUrl: string,
): Promise<Partial<PublicSiteConfig> | null> {
  if (cachedConfigPayload && cachedConfigPayload.expiresAt > Date.now()) {
    return Promise.resolve(cachedConfigPayload.data);
  }
  if (inFlightConfigPromise) {
    return inFlightConfigPromise;
  }
  inFlightConfigPromise = fetch(`${baseUrl}/api/v1/config`, {
    cache: "no-store",
  })
    .then((res) => (res.ok ? res.json() : null))
    .then((payload) => {
      const data = (payload?.data ?? null) as Partial<PublicSiteConfig> | null;
      if (data) {
        cachedConfigPayload = {
          data,
          expiresAt: Date.now() + CONFIG_CACHE_TTL_MS,
        };
      }
      return data;
    })
    .catch(() => null)
    .finally(() => {
      inFlightConfigPromise = null;
    });
  return inFlightConfigPromise;
}

export function SiteConfigProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<PublicSiteConfig>(DEFAULT_SITE_CONFIG);

  useEffect(() => {
    let active = true;
    const baseUrl = getAuthApiBaseUrl();
    if (!baseUrl) return;

    fetchPublicSiteConfig(baseUrl)
      .then((data) => {
        if (!active || !data) return;
        const defPages = DEFAULT_SITE_CONFIG.pages_copy;
        const inPages = data.pages_copy;

        setConfig({
          site_name: pickStr(data.site_name, DEFAULT_SITE_CONFIG.site_name),
          logo_url: pickStr(data.logo_url, DEFAULT_SITE_CONFIG.logo_url),
          tagline: pickStr(data.tagline, DEFAULT_SITE_CONFIG.tagline),
          support_email: pickStr(
            data.support_email,
            DEFAULT_SITE_CONFIG.support_email,
          ),
          disclaimer_text: pickStr(
            data.disclaimer_text,
            DEFAULT_SITE_CONFIG.disclaimer_text,
          ),
          social_links: {
            ...DEFAULT_SITE_CONFIG.social_links,
            ...(data.social_links ?? {}),
          },
          pages_copy: {
            home: {
              hero_badge: pickStr(
                inPages?.home?.hero_badge,
                defPages.home.hero_badge,
              ),
              hero_subtitle: pickStr(
                inPages?.home?.hero_subtitle,
                defPages.home.hero_subtitle,
              ),
              hero_primary_cta: pickStr(
                inPages?.home?.hero_primary_cta,
                defPages.home.hero_primary_cta,
              ),
              hero_secondary_cta: pickStr(
                inPages?.home?.hero_secondary_cta,
                defPages.home.hero_secondary_cta,
              ),
              alerts_heading: pickStr(
                inPages?.home?.alerts_heading,
                defPages.home.alerts_heading,
              ),
              alerts_subtitle: pickStr(
                inPages?.home?.alerts_subtitle,
                defPages.home.alerts_subtitle,
              ),
              cta_heading: pickStr(
                inPages?.home?.cta_heading,
                defPages.home.cta_heading,
              ),
              cta_subtitle: pickStr(
                inPages?.home?.cta_subtitle,
                defPages.home.cta_subtitle,
              ),
            },
            jobs: {
              heading: pickStr(inPages?.jobs?.heading, defPages.jobs.heading),
              subtitle: pickStr(inPages?.jobs?.subtitle, defPages.jobs.subtitle),
            },
            login: {
              badge: pickStr(inPages?.login?.badge, defPages.login.badge),
              heading: pickStr(inPages?.login?.heading, defPages.login.heading),
              subtitle: pickStr(
                inPages?.login?.subtitle,
                defPages.login.subtitle,
              ),
              security_title: pickStr(
                inPages?.login?.security_title,
                defPages.login.security_title,
              ),
              security_description: pickStr(
                inPages?.login?.security_description,
                defPages.login.security_description,
              ),
            },
          },
          glance_stats: data.glance_stats ?? DEFAULT_SITE_CONFIG.glance_stats,
          ads: data.ads,
          ad_items: Array.isArray(data.ad_items) ? data.ad_items : [],
        });
      })
      .catch(() => {
        // Keep safe defaults if API is temporarily unreachable
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <SiteConfigContext.Provider value={config}>
      {children}
    </SiteConfigContext.Provider>
  );
}

export function useSiteConfig(): PublicSiteConfig {
  return useContext(SiteConfigContext);
}

export function BrandLogo({
  width,
  height,
  className,
  priority = false,
  altSuffix,
}: {
  width: number;
  height: number;
  className?: string;
  priority?: boolean;
  altSuffix?: string;
}) {
  const config = useSiteConfig();
  const safeUrl = sanitizePublicUrl(config.logo_url) ?? "/job-setu-logo.png";
  const alt = altSuffix
    ? `${config.site_name} - ${altSuffix}`
    : config.site_name;

  if (safeUrl.startsWith("/")) {
    const cls = className ?? "";
    const hasExplicitHeight = /\bh-(?:\d|\[)/.test(cls);
    const hasExplicitWidth = /\bw-(?:\d|\[)/.test(cls);
    const style = hasExplicitHeight
      ? { width: "auto" as const }
      : hasExplicitWidth
        ? { height: "auto" as const }
        : { width: "auto" as const, height: `${height}px` };

    return (
      <Image
        src={safeUrl}
        alt={alt}
        width={width}
        height={height}
        priority={priority}
        style={style}
        className={`object-contain ${className ?? ""}`.trim()}
      />
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={safeUrl}
      alt={alt}
      className={`object-contain ${className ?? ""}`.trim()}
    />
  );
}
