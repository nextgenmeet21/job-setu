export type StaticPageSlug =
  | "about"
  | "privacy"
  | "terms"
  | "disclaimer"
  | "contact";

export interface StaticContactDetails {
  email: string;
  phone: string;
  address: string;
  response_time: string;
}

export interface StaticPageData {
  slug: StaticPageSlug;
  title: string;
  badge_label: string | null;
  subtitle: string | null;
  content: string;
  meta_title: string | null;
  meta_description: string | null;
  contact_details: StaticContactDetails;
}

export const STATIC_PAGE_FALLBACKS: Record<StaticPageSlug, StaticPageData> = {
  about: {
    slug: "about",
    title: "About Job Setu",
    badge_label: "About Platform",
    subtitle:
      "Connecting software developers, cybersecurity analysts, and IT engineers with verified public-sector tech roles across India.",
    meta_title: "About Job Setu",
    meta_description:
      "Learn how Job Setu helps candidates discover verified Government, PSU, and Public Sector Bank IT jobs across India.",
    contact_details: { email: "", phone: "", address: "", response_time: "1–2 business days" },
    content:
      "<p><strong>Job Setu</strong> is an independent Indian Government IT Job Discovery Platform built to help software developers, network engineers, cybersecurity analysts, and IT officers discover verified public-sector recruitment drives in one place.</p><p>Notifications are sourced from official Central and State recruitment portals (.gov.in / .nic.in), Public Sector Undertakings (PSUs), and Public Sector Banks with direct official links.</p>",
  },
  privacy: {
    slug: "privacy",
    title: "Privacy Policy",
    badge_label: "DPDP Act 2023 Compliant",
    subtitle:
      "How candidate personal details, educational qualifications, and resumes are protected and managed.",
    meta_title: "Privacy Policy",
    meta_description:
      "How Job Setu handles candidate personal data in compliance with DPDP Act 2023.",
    contact_details: { email: "", phone: "", address: "", response_time: "1–2 business days" },
    content:
      "<p>Job Setu collects candidate profile details, education records, and resumes solely to evaluate job eligibility and deliver requested alerts.</p><p>Resumes are stored privately using short-lived signed downloads. Per the Digital Personal Data Protection (DPDP) Act 2023, you can manage or delete your account anytime from your Profile page.</p>",
  },
  terms: {
    slug: "terms",
    title: "Terms of Service",
    badge_label: "Platform Terms",
    subtitle:
      "Rules and candidate responsibilities when discovering public-sector IT notifications on Job Setu.",
    meta_title: "Terms of Service",
    meta_description: "Terms of using the Job Setu platform.",
    contact_details: { email: "", phone: "", address: "", response_time: "1–2 business days" },
    content:
      "<p>By using Job Setu, you agree to enter accurate profile and eligibility information and always verify recruitment dates and requirements on the official hiring department website before applying.</p>",
  },
  disclaimer: {
    slug: "disclaimer",
    title: "Official Sources & Disclaimer",
    badge_label: "Independence Notice",
    subtitle:
      "Clear disclosure of non-affiliation with government agencies and verification guidance.",
    meta_title: "Official Sources & Disclaimer",
    meta_description:
      "Job Setu is an independent platform not affiliated with any government department.",
    contact_details: { email: "", phone: "", address: "", response_time: "1–2 business days" },
    content:
      "<p><strong>Disclaimer:</strong> Job Setu is an independent platform and is <strong>not affiliated with any Central or State Government ministry, department, PSU, or recruitment commission</strong>.</p><p>Candidates should verify every official recruitment PDF and deadline directly on the hiring organisation's official portal.</p>",
  },
  contact: {
    slug: "contact",
    title: "Contact Us",
    badge_label: "Support & Corrections Desk",
    subtitle:
      "Report broken official links, request DPDP data actions, or reach the Job Setu support team.",
    meta_title: "Contact Us",
    meta_description: "Contact the Job Setu team for corrections or data privacy queries.",
    contact_details: { email: "", phone: "", address: "", response_time: "1–2 business days" },
    content:
      "<p>Have feedback, a broken official notification link, or a DPDP data request? Reach our support desk using the contact card below and our team will respond promptly.</p>",
  },
};
