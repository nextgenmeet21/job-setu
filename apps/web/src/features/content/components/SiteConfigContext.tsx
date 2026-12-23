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

export interface PublicSiteConfig {
  site_name: string;
  logo_url: string;
  tagline: string;
  support_email: string;
  disclaimer_text: string;
  social_links: PublicSiteSocialLinks;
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

export function SiteConfigProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<PublicSiteConfig>(DEFAULT_SITE_CONFIG);

  useEffect(() => {
    let active = true;
    const baseUrl = getAuthApiBaseUrl();
    if (!baseUrl) return;

    fetch(`${baseUrl}/api/v1/config`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (!active || !payload?.data) return;
        const data = payload.data as Partial<PublicSiteConfig>;
        setConfig({
          site_name: data.site_name?.trim() || DEFAULT_SITE_CONFIG.site_name,
          logo_url: data.logo_url?.trim() || DEFAULT_SITE_CONFIG.logo_url,
          tagline: data.tagline?.trim() || DEFAULT_SITE_CONFIG.tagline,
          support_email:
            data.support_email?.trim() || DEFAULT_SITE_CONFIG.support_email,
          disclaimer_text:
            data.disclaimer_text?.trim() || DEFAULT_SITE_CONFIG.disclaimer_text,
          social_links: {
            ...DEFAULT_SITE_CONFIG.social_links,
            ...(data.social_links ?? {}),
          },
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
    return (
      <Image
        src={safeUrl}
        alt={alt}
        width={width}
        height={height}
        priority={priority}
        className={className}
      />
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={safeUrl} alt={alt} className={className} />
  );
}
