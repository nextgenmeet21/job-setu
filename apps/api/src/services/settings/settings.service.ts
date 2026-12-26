import { Types } from "mongoose";
import {
  ActivityLog,
  AdPlacement,
  Degree,
  Job,
  JobRoleMaster,
  Organisation,
  OrganisationType,
  Page,
  Setting,
  State,
} from "../../models/index.js";
import { sanitizeJobHtml } from "../../utils/sanitize-job-html.js";
import { AdminPanelError } from "../admin/admin-panel.service.js";
import { mailerService } from "../email/mailer.service.js";
import { renderNotificationEmail } from "../email/email-template.js";
import { revalidateWebCache } from "../jobs/revalidate-web.js";

export interface SitePagesCopy {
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

export interface SiteGlanceStats {
  active_jobs: number | null;
  registered_users: number | null;
  organizations: number | null;
  total_vacancies: number | null;
}

export interface SiteSettingsData {
  site_name: string;
  logo_url: string;
  tagline: string;
  support_email: string;
  disclaimer_text: string;
  social_links: {
    facebook: string;
    twitter: string;
    linkedin: string;
    telegram: string;
    instagram: string;
    youtube: string;
  };
  pages_copy: SitePagesCopy;
  glance_stats?: SiteGlanceStats;
}

export const DEFAULT_SITE_SETTINGS: SiteSettingsData = {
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
      badge: "Government IT Jobs, in one place",
      heading: "Welcome to Job Setu",
      subtitle: "Login or create your account to get started",
      security_title: "Your account is protected",
      security_description:
        "No password needed. We email you a one-time code.",
    },
  },
  glance_stats: {
    active_jobs: null,
    registered_users: null,
    organizations: null,
    total_vacancies: null,
  },
};

export const AD_PLACEMENTS = [
  "home",
  "dashboard",
  "dashboard_jobs",
  "dashboard_alerts",
  "saved",
  "listing",
  "detail",
  "hub",
  "organisation",
  "static_page",
  "interstitial",
] as const;
export type AdPlacementSlot = (typeof AD_PLACEMENTS)[number];

export const AD_PLATFORMS = ["web", "app"] as const;
export type AdPlatform = (typeof AD_PLATFORMS)[number];

export const AD_PROVIDERS = ["adsense", "admob", "manual"] as const;
export type AdProvider = (typeof AD_PROVIDERS)[number];

export interface AdPlacementRecord {
  id: string | null;
  placement: string;
  platform: AdPlatform;
  provider: AdProvider;
  ad_unit_id: string | null;
  page_path: string | null;
  title: string | null;
  description: string | null;
  image_url: string | null;
  target_url: string | null;
  cta_text: string | null;
  is_enabled: boolean;
  updated_at: string | null;
}

export interface AdPlacementUpsertInput {
  placement: string;
  platform: AdPlatform;
  provider: AdProvider;
  ad_unit_id?: string | null;
  page_path?: string | null;
  title?: string | null;
  description?: string | null;
  image_url?: string | null;
  target_url?: string | null;
  cta_text?: string | null;
  is_enabled: boolean;
}

export interface PublicAdSlotConfig {
  id: string | null;
  placement: string;
  is_enabled: boolean;
  provider: AdProvider;
  ad_unit_id: string | null;
  page_path: string | null;
  title: string | null;
  description: string | null;
  image_url: string | null;
  target_url: string | null;
  cta_text: string | null;
}

export type PublicAdsConfig = Record<AdPlacementSlot, PublicAdSlotConfig>;

export interface PublicSiteConfig extends SiteSettingsData {
  ads: PublicAdsConfig;
  ad_items: PublicAdSlotConfig[];
}

export interface SeoSlugsPayload {
  states: string[];
  roles: string[];
  qualifications: string[];
  organisation_types: string[];
  organisations: string[];
  job_months: string[];
}

export interface SeoSitemapJobItem {
  slug: string;
  updated_at: string;
  last_date: string | null;
}

export interface SeoSitemapJobsPayload {
  month: string | null;
  months: string[];
  items: SeoSitemapJobItem[];
}

const DEFAULT_AD_SLOT: PublicAdSlotConfig = {
  id: null,
  placement: "home",
  is_enabled: false,
  provider: "adsense",
  ad_unit_id: null,
  page_path: null,
  title: null,
  description: null,
  image_url: null,
  target_url: null,
  cta_text: null,
};

function makeDefaultSlot(placement: AdPlacementSlot): PublicAdSlotConfig {
  return { ...DEFAULT_AD_SLOT, placement };
}

export const STATIC_PAGE_SLUGS = [
  "about",
  "privacy",
  "terms",
  "disclaimer",
  "contact",
] as const;

export type StaticPageSlug = (typeof STATIC_PAGE_SLUGS)[number];

export interface StaticPageContactDetails {
  email: string;
  phone: string;
  address: string;
  response_time: string;
}

export interface StaticPageRecord {
  slug: StaticPageSlug;
  title: string;
  badge_label: string | null;
  subtitle: string | null;
  content: string;
  meta_title: string | null;
  meta_description: string | null;
  contact_details: StaticPageContactDetails;
  status: "draft" | "published";
  updated_at: string | null;
}

const DEFAULT_STATIC_PAGES: Record<
  StaticPageSlug,
  {
    title: string;
    badge_label: string;
    subtitle: string;
    content: string;
    meta_description: string;
  }
> = {
  about: {
    title: "About Job Setu",
    badge_label: "About Platform",
    subtitle:
      "Connecting software developers, cybersecurity analysts, and IT engineers with verified public-sector tech roles across India.",
    meta_description:
      "Learn how Job Setu helps IT candidates discover verified Government, PSU, and Public Sector Bank jobs across India.",
    content:
      "<p><strong>Job Setu</strong> is an independent Indian Government IT Job Discovery Platform built to help software developers, network engineers, cybersecurity analysts, and IT officers track verified public-sector recruitment drives in one place.</p><p>We aggregate notifications strictly from official central and state recruitment portals (.gov.in / .nic.in), Public Sector Undertakings (PSUs), and Public Sector Banks, and help candidates match eligibility criteria against their academic profile.</p>",
  },
  privacy: {
    title: "Privacy Policy",
    badge_label: "DPDP Act 2023 Compliant",
    subtitle:
      "How Job Setu collects, stores, protects, and deletes your personal details, profile data, and resume.",
    meta_description:
      "How Job Setu collects, uses, stores, exports, and deletes candidate personal data in compliance with India's DPDP Act, 2023.",
    content:
      "<p><strong>Effective Date:</strong> December 2026 &nbsp;|&nbsp; <strong>Version:</strong> 1.0</p>" +
      "<p><strong>Job Setu</strong> is an independent platform that lists Government IT jobs in one place. This Privacy Policy explains how we handle your personal data in line with India&apos;s <strong>Digital Personal Data Protection (DPDP) Act, 2023</strong>.</p>" +
      "<h2>1. Information We Collect</h2>" +
      "<ul>" +
      "<li><strong>Account details:</strong> Email address (for Email OTP or Google Sign-In), display name, and sign-in session records. We do not store a password for candidate accounts.</li>" +
      "<li><strong>Consent record:</strong> The date, time, and version of the Terms of Service and Privacy Policy you accepted.</li>" +
      "<li><strong>Profile &amp; eligibility details:</strong> Date of birth, category, gender, domicile state, education qualifications, degrees, specialisations, skills, certifications, work experience, and job preferences that you choose to enter.</li>" +
      "<li><strong>Resume file:</strong> PDF, DOC, or DOCX resume (up to 5 MB) uploaded during onboarding or from your Profile.</li>" +
      "<li><strong>Activity &amp; preferences:</strong> Saved jobs, job alert email subscriptions, and notification preferences.</li>" +
      "</ul>" +
      "<h2>2. How We Use Your Information</h2>" +
      "<ul>" +
      "<li>To check your profile against each job&apos;s eligibility rules (age, category, qualification, experience, and domicile state) and show matched jobs.</li>" +
      "<li>To let you bookmark jobs and receive job alerts and closing-date reminders you have enabled.</li>" +
      "<li>To keep your account secure (for example, revoking active sessions when you log out of all devices).</li>" +
      "<li>To operate, maintain, and improve Job Setu. We do <strong>not</strong> sell your personal data or submit job applications on your behalf.</li>" +
      "</ul>" +
      "<h2>3. Resume Storage &amp; Access</h2>" +
      "<p>Your resume is stored in <strong>private storage with no public link</strong>. Downloads use short-lived signed links generated only after authentication. <strong>Authorised Job Setu administrators</strong> with candidate-management permissions can view candidate resumes to operate and support the platform.</p>" +
      "<h2>4. Cookies &amp; Advertising</h2>" +
      "<p>We use secure, <code>httpOnly</code> session cookies to keep you signed in without needing a password. Public pages may display advertisements (such as Google AdSense or sponsored banners) subject to your cookie consent choice. Ads are not shown on login, consent, onboarding, profile, or notification settings pages.</p>" +
      "<h2>5. Your Rights: Export, Control &amp; Deletion</h2>" +
      "<ul>" +
      "<li><strong>View &amp; edit:</strong> Update your profile details, preferences, or replace your resume anytime from your <a href=\"/profile\">Profile</a> page.</li>" +
      "<li><strong>Download your data:</strong> Request a JSON copy of your account, profile, saved jobs, and notification data directly from your <a href=\"/profile\">Profile</a> page.</li>" +
      "<li><strong>Log out everywhere:</strong> Immediately invalidate all active sessions across devices from your <a href=\"/profile\">Profile</a> page.</li>" +
      "<li><strong>Delete your account:</strong> Confirm deletion from your <a href=\"/profile\">Profile</a> page. All active sessions are revoked and your resume file is removed immediately. Your account is scheduled for permanent deletion after <strong>30 days</strong>; you can sign in with Email OTP within those 30 days to restore it.</li>" +
      "<li><strong>Withdraw consent:</strong> If we update our Terms or Privacy Policy, you will be asked to accept the new version once before accessing protected features. You may decline and log out at any time.</li>" +
      "</ul>" +
      "<h2>6. Government Non-Affiliation</h2>" +
      "<p>Job Setu is <strong>not affiliated with any Central or State Government ministry, department, PSU, bank, or recruitment commission</strong>. When you click &ldquo;Apply on Official Website&rdquo;, you leave Job Setu and are governed by that organisation&apos;s own privacy policy.</p>" +
      "<h2>7. Contact &amp; Grievance Support</h2>" +
      "<p>For privacy questions, corrections, or DPDP requests, please reach us through our <a href=\"/contact\">Contact Us</a> page. We respond within 1–2 business days.</p>",
  },
  terms: {
    title: "Terms of Service",
    badge_label: "Platform Terms",
    subtitle:
      "Rules, responsibilities, and important disclosures for using Job Setu.",
    meta_description:
      "Terms of Service for using Job Setu — Government IT Jobs, in one place.",
    content:
      "<p><strong>Effective Date:</strong> December 2026 &nbsp;|&nbsp; <strong>Version:</strong> 1.0</p>" +
      "<p>Welcome to <strong>Job Setu</strong>. By creating an account or accessing protected candidate features, you agree to these Terms of Service and our <a href=\"/privacy\">Privacy Policy</a>. We ask you to accept them once, or again if they change.</p>" +
      "<h2>1. Independent Platform (No Government Affiliation)</h2>" +
      "<p>Job Setu is an independent private platform that organises <strong>Government IT Jobs, in one place</strong>. We are <strong>not affiliated with, endorsed by, or operated by any Central or State Government department, PSU, public sector bank, or recruitment agency</strong>. Job Setu does not conduct recruitment or collect application fees.</p>" +
      "<h2>2. Eligibility &amp; Verification Responsibility</h2>" +
      "<p>Our eligibility matching tools check the profile details you enter against structured rules from recruitment notifications. This is provided purely as a convenience. <strong>Always verify official eligibility criteria, vacancies, fees, reservations, and last dates directly on the hiring organisation&apos;s official website</strong> before applying.</p>" +
      "<h2>3. Your Account &amp; Security</h2>" +
      "<ul>" +
      "<li>You sign in using Email OTP or Google Sign-In. Keep access to your email account secure.</li>" +
      "<li>You agree to provide accurate profile and education information and not to impersonate another person.</li>" +
      "<li>You may upload only your own resume (PDF, DOC, or DOCX, up to 5 MB) and must not upload malicious, illegal, or copyrighted third-party files.</li>" +
      "</ul>" +
      "<h2>4. Acceptable Use</h2>" +
      "<p>You agree not to misuse Job Setu, attempt to bypass authentication or consent checks, scrape data excessively, interfere with platform security, or submit false or harmful content.</p>" +
      "<h2>5. Free Platform &amp; External Links</h2>" +
      "<p>Browsing jobs, checking eligibility, saving jobs, and receiving standard alerts on Job Setu are free. Job listings link directly to official portals (such as <code>.gov.in</code>, <code>.nic.in</code>, PSU, and bank websites). We are not responsible for the availability or content of external websites.</p>" +
      "<h2>6. Account Suspension &amp; Deletion</h2>" +
      "<p>You may delete your account at any time from your <a href=\"/profile\">Profile</a> page (your resume is removed immediately and your account is permanently purged after 30 days). We may suspend or block accounts that violate these Terms or threaten platform security.</p>" +
      "<h2>7. Limitation of Liability</h2>" +
      "<p>Job Setu is provided &ldquo;as is&rdquo; without warranties of uninterrupted availability or error-free notification parsing. To the extent permitted by law, Job Setu is not liable for missed deadlines, rejected applications, or changes made by official recruiting authorities.</p>" +
      "<h2>8. Changes to These Terms</h2>" +
      "<p>If we make material changes to these Terms or our Privacy Policy, we will update the version number and ask you once to review and accept the updated terms before continuing to use protected candidate features.</p>" +
      "<h2>9. Contact</h2>" +
      "<p>If you notice an error in a job listing or have questions about these Terms, please contact us via the <a href=\"/contact\">Contact Us</a> page.</p>",
  },
  disclaimer: {
    title: "Official Sources & Disclaimer",
    badge_label: "Independence Notice",
    subtitle:
      "Clear disclosure of non-affiliation with government agencies and verification guidance.",
    meta_description:
      "Important independence disclaimer: Job Setu is not affiliated with any government department.",
    content:
      "<p><strong>Important Disclaimer:</strong> Job Setu is an independent private platform and is <strong>not affiliated with, endorsed by, or owned by any Central or State Government ministry, department, PSU, or recruitment commission</strong>.</p><p>While we strive to structure official gazettes and recruitment PDFs accurately, candidates must always read and rely upon the official recruitment advertisement hosted on the respective organisation&apos;s official website.</p>",
  },
  contact: {
    title: "Contact Us",
    badge_label: "Support & Corrections Desk",
    subtitle:
      "Report broken official links, request DPDP data actions, or reach the Job Setu support team.",
    meta_description:
      "Reach the Job Setu support team for notification corrections, data privacy requests, or technical feedback.",
    content:
      "<p>Have a correction for an official notification, feedback on eligibility matching, or a DPDP privacy inquiry?</p><p>Write to our support desk using the details below. We review reported links and candidate support requests every business day.</p>",
  },
};

function strOrFallback(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

function parseNullableCount(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  const floored = Math.floor(value);
  return floored >= 0 ? floored : null;
}

function normalizeGlanceStats(
  raw?: Partial<SiteGlanceStats> | null,
): SiteGlanceStats {
  return {
    active_jobs: parseNullableCount(raw?.active_jobs),
    registered_users: parseNullableCount(raw?.registered_users),
    organizations: parseNullableCount(raw?.organizations),
    total_vacancies: parseNullableCount(raw?.total_vacancies),
  };
}

export class SettingsService {
  public async getPublicConfig(): Promise<PublicSiteConfig> {
    const [row, webAds] = await Promise.all([
      Setting.findOne({
        key: "site_config",
        deleted_at: null,
      }).lean(),
      AdPlacement.find({
        platform: "web",
        deleted_at: null,
      })
        .sort({ updatedAt: -1 })
        .lean(),
    ]);

    const stored =
      row?.value && typeof row.value === "object"
        ? (row.value as Partial<SiteSettingsData>)
        : {};

    const storedPages = stored.pages_copy;
    const defPages = DEFAULT_SITE_SETTINGS.pages_copy;

    const ads: PublicAdsConfig = {
      home: makeDefaultSlot("home"),
      dashboard: makeDefaultSlot("dashboard"),
      dashboard_jobs: makeDefaultSlot("dashboard_jobs"),
      dashboard_alerts: makeDefaultSlot("dashboard_alerts"),
      saved: makeDefaultSlot("saved"),
      listing: makeDefaultSlot("listing"),
      detail: makeDefaultSlot("detail"),
      hub: makeDefaultSlot("hub"),
      organisation: makeDefaultSlot("organisation"),
      static_page: makeDefaultSlot("static_page"),
      interstitial: makeDefaultSlot("interstitial"),
    };

    const ad_items: PublicAdSlotConfig[] = [];
    for (const item of webAds) {
      const publicItem: PublicAdSlotConfig = {
        id: item._id.toString(),
        placement: item.placement,
        is_enabled: Boolean(item.is_enabled),
        provider: (item.provider as AdProvider) || "adsense",
        ad_unit_id: item.ad_unit_id ?? null,
        page_path: item.page_path ?? null,
        title: item.title ?? null,
        description: item.description ?? null,
        image_url: item.image_url ?? null,
        target_url: item.target_url ?? null,
        cta_text: item.cta_text ?? null,
      };
      if (publicItem.is_enabled) {
        ad_items.push(publicItem);
      }
      const slot = item.placement as AdPlacementSlot;
      if (AD_PLACEMENTS.includes(slot)) {
        ads[slot] = publicItem;
      }
    }

    return {
      site_name: strOrFallback(stored.site_name, DEFAULT_SITE_SETTINGS.site_name),
      logo_url: strOrFallback(stored.logo_url, DEFAULT_SITE_SETTINGS.logo_url),
      tagline: strOrFallback(stored.tagline, DEFAULT_SITE_SETTINGS.tagline),
      support_email: strOrFallback(
        stored.support_email,
        DEFAULT_SITE_SETTINGS.support_email,
      ),
      disclaimer_text: strOrFallback(
        stored.disclaimer_text,
        DEFAULT_SITE_SETTINGS.disclaimer_text,
      ),
      social_links: {
        ...DEFAULT_SITE_SETTINGS.social_links,
        ...(stored.social_links ?? {}),
      },
      pages_copy: {
        home: {
          hero_badge: strOrFallback(
            storedPages?.home?.hero_badge,
            defPages.home.hero_badge,
          ),
          hero_subtitle: strOrFallback(
            storedPages?.home?.hero_subtitle,
            defPages.home.hero_subtitle,
          ),
          hero_primary_cta: strOrFallback(
            storedPages?.home?.hero_primary_cta,
            defPages.home.hero_primary_cta,
          ),
          hero_secondary_cta: strOrFallback(
            storedPages?.home?.hero_secondary_cta,
            defPages.home.hero_secondary_cta,
          ),
          alerts_heading: strOrFallback(
            storedPages?.home?.alerts_heading,
            defPages.home.alerts_heading,
          ),
          alerts_subtitle: strOrFallback(
            storedPages?.home?.alerts_subtitle,
            defPages.home.alerts_subtitle,
          ),
          cta_heading: strOrFallback(
            storedPages?.home?.cta_heading,
            defPages.home.cta_heading,
          ),
          cta_subtitle: strOrFallback(
            storedPages?.home?.cta_subtitle,
            defPages.home.cta_subtitle,
          ),
        },
        jobs: {
          heading: strOrFallback(
            storedPages?.jobs?.heading,
            defPages.jobs.heading,
          ),
          subtitle: strOrFallback(
            storedPages?.jobs?.subtitle,
            defPages.jobs.subtitle,
          ),
        },
        login: {
          badge: strOrFallback(storedPages?.login?.badge, defPages.login.badge),
          heading: strOrFallback(
            storedPages?.login?.heading,
            defPages.login.heading,
          ),
          subtitle: strOrFallback(
            storedPages?.login?.subtitle,
            defPages.login.subtitle,
          ),
          security_title: strOrFallback(
            storedPages?.login?.security_title,
            defPages.login.security_title,
          ),
          security_description: strOrFallback(
            storedPages?.login?.security_description,
            defPages.login.security_description,
          ),
        },
      },
      glance_stats: normalizeGlanceStats(stored.glance_stats),
      ads,
      ad_items,
    };
  }

  public async updateAdminSettings(
    adminId: Types.ObjectId | string,
    payload: SiteSettingsData,
  ): Promise<SiteSettingsData> {
    const normalizedPayload: SiteSettingsData = {
      ...payload,
      glance_stats: normalizeGlanceStats(payload.glance_stats),
    };

    await Setting.findOneAndUpdate(
      { key: "site_config", deleted_at: null },
      {
        $set: {
          key: "site_config",
          group: "general",
          description:
            "Global site branding, contact email, social URLs, disclaimer, page copy, and homepage glance stats",
          value: normalizedPayload,
          deleted_at: null,
        },
      },
      { upsert: true, returnDocument: "after" },
    ).exec();

    await ActivityLog.create({
      admin_id: new Types.ObjectId(adminId),
      action: "update",
      subject_type: "Setting",
      description: `Updated site settings (${payload.site_name})`,
    });

    void revalidateWebCache();
    return this.getPublicConfig();
  }

  public async sendSmtpTestEmail(
    adminId: Types.ObjectId | string,
    toEmail: string,
  ): Promise<{ messageId: string }> {
    const config = await this.getPublicConfig();
    const tpl = renderNotificationEmail({
      title: `${config.site_name} SMTP Test Email`,
      message: `Your SMTP mail server configuration for ${config.site_name} is working properly. Transactional OTPs, broadcast updates, and deadline reminders can be delivered.`,
    });

    const result = await mailerService.sendEmail({
      to: toEmail,
      subject: tpl.subject,
      html: tpl.html,
      text: tpl.text,
    });

    await ActivityLog.create({
      admin_id: new Types.ObjectId(adminId),
      action: "create",
      subject_type: "Setting",
      description: `Sent SMTP test email to ${toEmail}`,
    });

    return { messageId: result.messageId };
  }

  private mapPageRecord(
    slug: StaticPageSlug,
    saved: {
      title?: string;
      badge_label?: string | null;
      subtitle?: string | null;
      content?: string;
      meta_title?: string | null;
      meta_description?: string | null;
      contact_details?: {
        email?: string | null;
        phone?: string | null;
        address?: string | null;
        response_time?: string | null;
      } | null;
      status?: string;
      updatedAt?: Date;
    } | null,
  ): StaticPageRecord {
    const fallback = DEFAULT_STATIC_PAGES[slug];
    return {
      slug,
      title: saved?.title ?? fallback.title,
      badge_label: saved?.badge_label ?? fallback.badge_label,
      subtitle: saved?.subtitle ?? fallback.subtitle,
      content: saved?.content ?? fallback.content,
      meta_title: saved?.meta_title ?? fallback.title,
      meta_description: saved?.meta_description ?? fallback.meta_description,
      contact_details: {
        email: saved?.contact_details?.email?.trim() ?? "",
        phone: saved?.contact_details?.phone?.trim() ?? "",
        address: saved?.contact_details?.address?.trim() ?? "",
        response_time:
          saved?.contact_details?.response_time?.trim() || "1–2 business days",
      },
      status: saved ? (saved.status as "draft" | "published") : "published",
      updated_at: saved?.updatedAt ? saved.updatedAt.toISOString() : null,
    };
  }

  public async listAdminPages(): Promise<StaticPageRecord[]> {
    const rows = await Page.find({
      slug: { $in: [...STATIC_PAGE_SLUGS] },
      deleted_at: null,
    }).lean();

    const bySlug = new Map(rows.map((r) => [r.slug, r]));
    return STATIC_PAGE_SLUGS.map((slug) =>
      this.mapPageRecord(slug, bySlug.get(slug) ?? null),
    );
  }

  public async getPublicPageBySlug(slug: string): Promise<StaticPageRecord | null> {
    const normalized = slug.toLowerCase().trim() as StaticPageSlug;
    if (!STATIC_PAGE_SLUGS.includes(normalized)) return null;

    const saved = await Page.findOne({
      slug: normalized,
      deleted_at: null,
    }).lean();

    if (saved && saved.status === "draft") {
      return null;
    }

    return this.mapPageRecord(normalized, saved ?? null);
  }

  public async updateAdminPage(
    adminId: Types.ObjectId | string,
    slug: StaticPageSlug,
    input: {
      title: string;
      badge_label?: string | null;
      subtitle?: string | null;
      content: string;
      meta_title?: string | null;
      meta_description?: string | null;
      contact_details?: Partial<StaticPageContactDetails> | null;
      status: "draft" | "published";
    },
  ): Promise<StaticPageRecord> {
    const cleanHtml = sanitizeJobHtml(input.content) ?? "";
    const updated = await Page.findOneAndUpdate(
      { slug, deleted_at: null },
      {
        $set: {
          slug,
          title: input.title.trim(),
          badge_label: input.badge_label?.trim() || null,
          subtitle: input.subtitle?.trim() || null,
          content: cleanHtml,
          meta_title: input.meta_title?.trim() || null,
          meta_description: input.meta_description?.trim() || null,
          contact_details: {
            email: input.contact_details?.email?.trim() || null,
            phone: input.contact_details?.phone?.trim() || null,
            address: input.contact_details?.address?.trim() || null,
            response_time: input.contact_details?.response_time?.trim() || null,
          },
          status: input.status,
          published_at: input.status === "published" ? new Date() : null,
          deleted_at: null,
        },
      },
      { upsert: true, returnDocument: "after" },
    ).lean();

    await ActivityLog.create({
      admin_id: new Types.ObjectId(adminId),
      action: "update",
      subject_type: "Page",
      subject_id: updated._id,
      description: `Updated static page "/${slug}" (${input.status})`,
    });

    void revalidateWebCache();
    return this.mapPageRecord(slug, updated);
  }

  public async resetAdminPage(
    adminId: Types.ObjectId | string,
    slug: StaticPageSlug,
  ): Promise<StaticPageRecord> {
    const deleted = await Page.findOneAndDelete({ slug }).lean();

    await ActivityLog.create({
      admin_id: new Types.ObjectId(adminId),
      action: "delete",
      subject_type: "Page",
      subject_id: deleted?._id ?? null,
      description: `Reset static page "/${slug}" to default`,
    });

    void revalidateWebCache();
    return this.mapPageRecord(slug, null);
  }

  private mapAdRecord(doc: {
    _id?: Types.ObjectId;
    placement: string;
    platform: string;
    provider: string;
    ad_unit_id?: string | null;
    page_path?: string | null;
    title?: string | null;
    description?: string | null;
    image_url?: string | null;
    target_url?: string | null;
    cta_text?: string | null;
    is_enabled?: boolean;
    updatedAt?: Date;
  }): AdPlacementRecord {
    return {
      id: doc._id ? doc._id.toString() : null,
      placement: doc.placement,
      platform: (doc.platform as AdPlatform) || "web",
      provider: (doc.provider as AdProvider) || "adsense",
      ad_unit_id: doc.ad_unit_id ?? null,
      page_path: doc.page_path ?? null,
      title: doc.title ?? null,
      description: doc.description ?? null,
      image_url: doc.image_url ?? null,
      target_url: doc.target_url ?? null,
      cta_text: doc.cta_text ?? null,
      is_enabled: Boolean(doc.is_enabled),
      updated_at: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : null,
    };
  }

  public async getAdPlacements(): Promise<AdPlacementRecord[]> {
    const rows = await AdPlacement.find({ deleted_at: null })
      .sort({ updatedAt: -1, placement: 1 })
      .lean();
    const byKey = new Map<string, (typeof rows)[number]>(
      rows.map((r) => [`${r.platform}:${r.placement}`, r]),
    );

    const items: AdPlacementRecord[] = [];
    const seen = new Set<string>();
    for (const platform of AD_PLATFORMS) {
      const defaultProvider: AdProvider = platform === "web" ? "adsense" : "admob";
      for (const placement of AD_PLACEMENTS) {
        const key = `${platform}:${placement}`;
        seen.add(key);
        const stored = byKey.get(key);
        items.push(
          stored
            ? this.mapAdRecord(stored)
            : this.mapAdRecord({
                placement,
                platform,
                provider: defaultProvider,
                is_enabled: false,
              }),
        );
      }
    }

    for (const row of rows) {
      const key = `${row.platform}:${row.placement}`;
      if (!seen.has(key)) {
        items.push(this.mapAdRecord(row));
      }
    }
    return items;
  }

  private normalizeAdFields(input: AdPlacementUpsertInput) {
    const rawPlacement = input.placement.trim().toLowerCase().replace(/[^a-z0-9-_]/g, "-");
    const safePlacement =
      rawPlacement === "custom"
        ? `custom-${(input.page_path || input.title || Date.now().toString(36))
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "")
            .slice(0, 40) || Date.now().toString(36)}`
        : rawPlacement || `custom-${Date.now().toString(36)}`;

    return {
      placement: safePlacement,
      platform: input.platform,
      provider: input.provider,
      ad_unit_id: input.ad_unit_id?.trim() || null,
      page_path: input.page_path?.trim() || null,
      title: input.title?.trim() || null,
      description: input.description?.trim() || null,
      image_url: input.image_url?.trim() || null,
      target_url: input.target_url?.trim() || null,
      cta_text: input.cta_text?.trim() || null,
      is_enabled: Boolean(input.is_enabled),
      deleted_at: null,
    };
  }

  public async createAdPlacement(
    adminId: Types.ObjectId | string,
    input: AdPlacementUpsertInput,
  ): Promise<AdPlacementRecord> {
    const data = this.normalizeAdFields(input);
    const existing = await AdPlacement.findOne({
      platform: data.platform,
      placement: data.placement,
      deleted_at: null,
    }).lean();

    if (existing) {
      throw new AdminPanelError(
        `An ad already exists for ${data.platform} slot "${data.placement}". Edit it or use a unique slot key.`,
        409,
        "placement",
      );
    }

    const created = await AdPlacement.create(data);
    await ActivityLog.create({
      admin_id: new Types.ObjectId(adminId),
      action: "create",
      subject_type: "AdPlacement",
      subject_id: created._id,
      description: `Created ${data.provider} ad for ${data.platform}:${data.placement}`,
    });

    void revalidateWebCache();
    return this.mapAdRecord(created.toObject());
  }

  public async updateAdPlacementById(
    adminId: Types.ObjectId | string,
    id: string,
    input: AdPlacementUpsertInput,
  ): Promise<AdPlacementRecord> {
    if (!Types.ObjectId.isValid(id)) {
      throw new AdminPanelError("Invalid ad placement id.", 400);
    }
    const data = this.normalizeAdFields(input);
    const duplicate = await AdPlacement.findOne({
      _id: { $ne: new Types.ObjectId(id) },
      platform: data.platform,
      placement: data.placement,
      deleted_at: null,
    }).lean();

    if (duplicate) {
      throw new AdminPanelError(
        `Another ad already uses ${data.platform} slot "${data.placement}".`,
        409,
        "placement",
      );
    }

    const updated = await AdPlacement.findOneAndUpdate(
      { _id: new Types.ObjectId(id), deleted_at: null },
      { $set: data },
      { returnDocument: "after" },
    ).lean();

    if (!updated) {
      throw new AdminPanelError("Ad placement not found.", 404);
    }

    await ActivityLog.create({
      admin_id: new Types.ObjectId(adminId),
      action: "update",
      subject_type: "AdPlacement",
      subject_id: updated._id,
      description: `Updated ${data.provider} ad for ${data.platform}:${data.placement}`,
    });

    void revalidateWebCache();
    return this.mapAdRecord(updated);
  }

  public async deleteAdPlacementById(
    adminId: Types.ObjectId | string,
    id: string,
  ): Promise<{ deleted: true; id: string }> {
    if (!Types.ObjectId.isValid(id)) {
      throw new AdminPanelError("Invalid ad placement id.", 400);
    }

    const deleted = await AdPlacement.findOneAndDelete({
      _id: new Types.ObjectId(id),
    }).lean();

    if (!deleted) {
      throw new AdminPanelError("Ad placement not found.", 404);
    }

    await ActivityLog.create({
      admin_id: new Types.ObjectId(adminId),
      action: "delete",
      subject_type: "AdPlacement",
      subject_id: deleted._id,
      description: `Deleted ad placement ${deleted.platform}:${deleted.placement}`,
    });

    void revalidateWebCache();
    return { deleted: true, id };
  }

  public async updateAdPlacements(
    adminId: Types.ObjectId | string,
    items: AdPlacementUpsertInput[],
  ): Promise<AdPlacementRecord[]> {
    for (const item of items) {
      const data = this.normalizeAdFields(item);
      await AdPlacement.findOneAndUpdate(
        {
          platform: data.platform,
          placement: data.placement,
          deleted_at: null,
        },
        { $set: data },
        { upsert: true, returnDocument: "after" },
      ).exec();
    }

    await ActivityLog.create({
      admin_id: new Types.ObjectId(adminId),
      action: "update",
      subject_type: "AdPlacement",
      description: `Updated ${items.length} ad placement configuration(s)`,
      changes: {
        updated_slots: items.map(
          (i) => `${i.platform}:${i.placement}=${i.is_enabled ? "on" : "off"}`,
        ),
      },
    });

    void revalidateWebCache();
    return this.getAdPlacements();
  }

  public async regenerateSitemap(
    adminId: Types.ObjectId | string,
  ): Promise<{ regenerated: boolean; regenerated_at: string }> {
    await revalidateWebCache();

    const regenerated_at = new Date().toISOString();
    await ActivityLog.create({
      admin_id: new Types.ObjectId(adminId),
      action: "update",
      subject_type: "Setting",
      description: "Regenerated sitemap and purged public web cache",
    });

    return { regenerated: true, regenerated_at };
  }

  public async getSeoSlugs(): Promise<SeoSlugsPayload> {
    const activeFilter = { is_active: true, deleted_at: null };
    const [states, roles, degrees, orgTypes, orgs, jobDates] = await Promise.all([
      State.find(activeFilter).select("slug").sort({ slug: 1 }).lean(),
      JobRoleMaster.find(activeFilter).select("slug").sort({ slug: 1 }).lean(),
      Degree.find(activeFilter).select("slug").sort({ slug: 1 }).lean(),
      OrganisationType.find(activeFilter).select("slug").sort({ slug: 1 }).lean(),
      Organisation.find(activeFilter).select("slug").sort({ slug: 1 }).lean(),
      Job.find({ status: "published", deleted_at: null })
        .select("published_at createdAt")
        .lean(),
    ]);

    const monthSet = new Set<string>();
    for (const j of jobDates) {
      const dt = j.published_at ?? j.createdAt;
      if (dt) {
        const iso = new Date(dt).toISOString();
        monthSet.add(iso.slice(0, 7));
      }
    }

    return {
      states: states.map((s) => s.slug).filter(Boolean),
      roles: roles.map((r) => r.slug).filter(Boolean),
      qualifications: degrees.map((d) => d.slug).filter(Boolean),
      organisation_types: orgTypes.map((o) => o.slug).filter(Boolean),
      organisations: orgs.map((o) => o.slug).filter(Boolean),
      job_months: Array.from(monthSet).sort((a, b) => b.localeCompare(a)),
    };
  }

  public async getSeoSitemapJobs(month?: string): Promise<SeoSitemapJobsPayload> {
    const normalizedMonth =
      month && /^\d{4}-(0[1-9]|1[0-2])$/.test(month.trim())
        ? month.trim()
        : null;

    const allPublished = await Job.find({
      status: "published",
      deleted_at: null,
    })
      .select("slug updatedAt published_at createdAt last_date")
      .sort({ published_at: -1, updatedAt: -1 })
      .lean();

    const monthSet = new Set<string>();
    const items: SeoSitemapJobItem[] = [];

    for (const row of allPublished) {
      const refDate = row.published_at ?? row.createdAt ?? row.updatedAt;
      const monthKey = refDate ? new Date(refDate).toISOString().slice(0, 7) : null;
      if (monthKey) monthSet.add(monthKey);
      if (normalizedMonth && monthKey !== normalizedMonth) continue;

      items.push({
        slug: row.slug,
        updated_at: new Date(row.updatedAt ?? refDate ?? Date.now()).toISOString(),
        last_date: row.last_date ? new Date(row.last_date).toISOString() : null,
      });
    }

    return {
      month: normalizedMonth,
      months: Array.from(monthSet).sort((a, b) => b.localeCompare(a)),
      items,
    };
  }
}

export const settingsService = new SettingsService();
