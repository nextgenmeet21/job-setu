/**
 * Job Setu Homepage Domain Metadata & Content Types
 *
 * Strictly adheres to GovTech integrity rules:
 * - No hardcoded fake job vacancies, fake organizations counts, or simulated statistics.
 * - Vacancy counts and live job listings are populated exclusively from backend API responses.
 */

export interface JobListing {
  id: string;
  slug: string;
  title: string;
  organization: string;
  orgLogo?: string | null;
  department?: string | null;
  orgType: string;
  location: string;
  qualification: string;
  experience: string;
  employmentType: string;
  vacancies?: number | null;
  lastDate: string;
  daysLeft?: number | null;
  isClosingSoon?: boolean;
  isVerified?: boolean;
  isEligible?: boolean;
  matchScore?: number;
  isSaved?: boolean;
  status?: string;
  category: string;
  officialNotificationUrl: string;
  applyUrl?: string | null;
  detailUrl: string;
}

export interface JobCategory {
  id: string;
  slug: string;
  title: string;
  description: string;
  popularRoles: string[];
  icon:
    | "Code"
    | "Server"
    | "Shield"
    | "Database"
    | "Network"
    | "Cpu"
    | "Settings"
    | "Briefcase";
}

export interface OrganizationGroup {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  notableOrgs: string[];
  icon:
    | "Landmark"
    | "Building2"
    | "Factory"
    | "Banknote"
    | "GraduationCap"
    | "Scale";
}

export interface HowItWorksStep {
  number: string;
  title: string;
  description: string;
  details: string;
  icon: "Search" | "ClipboardCheck" | "ExternalLink" | "Bell";
}

export interface WhyChooseItem {
  title: string;
  description: string;
  icon:
    | "ShieldCheck"
    | "SlidersHorizontal"
    | "Clock"
    | "BookOpenCheck"
    | "UserCheck"
    | "HeartHandshake";
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export interface JobFilterParams {
  search?: string;
  organization?: string;
  location?: string;
  qualification?: string;
  category?: string;
  employmentType?: string;
}

export const JOB_FILTER_EVENT = "jobsetu:apply-filters";

export function dispatchJobFilter(filters: JobFilterParams): void {
  if (typeof window === "undefined") return;

  const section = document.getElementById("latest-jobs");
  if (!section) {
    const qs = new URLSearchParams();
    if (filters.search?.trim()) qs.set("search", filters.search.trim());
    if (filters.category) qs.set("category", filters.category);
    if (filters.organization) qs.set("organization", filters.organization);
    const suffix = qs.toString();
    window.location.assign(suffix ? `/jobs?${suffix}` : "/jobs");
    return;
  }

  window.dispatchEvent(
    new CustomEvent<JobFilterParams>(JOB_FILTER_EVENT, {
      detail: filters,
    }),
  );

  section.scrollIntoView({ behavior: "smooth" });
}

export const JOB_CATEGORIES: JobCategory[] = [
  {
    id: "cat-software",
    slug: "software-developer",
    title: "Software Developer",
    description:
      "Full-stack, backend, frontend, and application engineering roles across national digital infrastructure.",
    popularRoles: ["Scientist 'B'", "Project Engineer", "Programmer"],
    icon: "Code",
  },
  {
    id: "cat-it-officer",
    slug: "it-officer",
    title: "IT Officer",
    description:
      "Specialist Officer roles in Public Sector Banks, financial regulators, and government departments.",
    popularRoles: ["IBPS SO IT", "Scale I/II Officer", "Manager IT"],
    icon: "Server",
  },
  {
    id: "cat-cyber-security",
    slug: "cyber-security",
    title: "Cyber Security",
    description:
      "SOC operations, information security, vulnerability assessment, and compliance roles.",
    popularRoles: ["SOC Analyst", "InfoSec Officer", "Security Engineer"],
    icon: "Shield",
  },
  {
    id: "cat-dba",
    slug: "database-administrator",
    title: "Database Administrator",
    description:
      "Enterprise RDBMS, high-availability clusters, ETL pipelines, and data governance roles.",
    popularRoles: ["DBA Lead", "PostgreSQL Admin", "Data Engineer"],
    icon: "Database",
  },
  {
    id: "cat-network",
    slug: "network-engineer",
    title: "Network Engineer",
    description:
      "Campus LAN/WAN operations, NICNET/NKN connectivity, routing, switching, and telecom roles.",
    popularRoles: ["Network Specialist", "Telecom Officer", "NOC Engineer"],
    icon: "Network",
  },
  {
    id: "cat-ai-ml-cloud",
    slug: "ai-ml-cloud",
    title: "AI, ML & Cloud",
    description:
      "Cloud platform engineering, DevOps automation, AI research, and language technology initiatives.",
    popularRoles: ["Cloud Architect", "AI Scientist", "DevOps Engineer"],
    icon: "Cpu",
  },
  {
    id: "cat-sysadmin",
    slug: "system-administrator",
    title: "System Administrator",
    description:
      "Linux/Windows server operations, virtualization, data centre maintenance, and infrastructure support.",
    popularRoles: ["Systems Admin", "Server Engineer", "Technical Officer"],
    icon: "Settings",
  },
  {
    id: "cat-other-it",
    slug: "other-it-roles",
    title: "Other IT Roles",
    description:
      "IT support, GIS specialists, technical assistants, ERP consultants, and e-Governance coordinators.",
    popularRoles: ["IT Consultant", "Technical Assistant", "GIS Analyst"],
    icon: "Briefcase",
  },
];

export const ORGANIZATION_GROUPS: OrganizationGroup[] = [
  {
    id: "org-central",
    slug: "central-government",
    title: "Central Government",
    subtitle: "Ministries, Departments & National Agencies",
    description:
      "Technical recruitments across central ministries, NIC, ISRO, DRDO, MeitY, and national digital missions.",
    notableOrgs: ["NIC", "ISRO", "DRDO", "MeitY", "C-DAC", "UIDAI"],
    icon: "Landmark",
  },
  {
    id: "org-state",
    slug: "state-governments",
    title: "State Governments",
    subtitle: "State PSCs & State IT Corporations",
    description:
      "State-level public service commissions, e-Governance agencies, and state IT directorate openings.",
    notableOrgs: ["DSSSB", "MahaIT", "GIL", "UPPSC", "TNPSC", "Keltron"],
    icon: "Building2",
  },
  {
    id: "org-psu",
    slug: "public-sector-undertakings",
    title: "Public Sector Undertakings (PSUs)",
    subtitle: "Maharatna, Navratna & Miniratna Enterprises",
    description:
      "Engineering and IT officer openings across India's core energy, defence, and manufacturing PSUs.",
    notableOrgs: ["BEL", "BHEL", "ONGC", "IOCL", "NTPC", "PowerGrid"],
    icon: "Factory",
  },
  {
    id: "org-banks",
    slug: "public-sector-banks-rbi",
    title: "Public Sector Banks & RBI",
    subtitle: "Central Banking & Nationalised Banks",
    description:
      "Specialist Cadre Officer, IT Officer, and Cyber Security appointments across India's public banking sector.",
    notableOrgs: ["RBI", "SBI", "PNB", "Bank of Baroda", "NABARD", "SIDBI"],
    icon: "Banknote",
  },
  {
    id: "org-universities",
    slug: "universities-research",
    title: "Universities & Research Institutions",
    subtitle: "Institutes of National Importance & Labs",
    description:
      "Technical officer, system engineer, and research computing posts at central universities and labs.",
    notableOrgs: ["IITs", "NITs", "IISc", "CSIR Labs", "IIITs", "AIIMS"],
    icon: "GraduationCap",
  },
  {
    id: "org-autonomous",
    slug: "autonomous-regulatory",
    title: "Autonomous Regulatory Bodies",
    subtitle: "Statutory Authorities & Commissions",
    description:
      "IT, data analytics, and regulatory technology roles at statutory authorities and public commissions.",
    notableOrgs: ["SEBI", "TRAI", "IRDAI", "PFRDA", "NHAI", "AAI"],
    icon: "Scale",
  },
];

export const HOW_IT_WORKS_STEPS: HowItWorksStep[] = [
  {
    number: "01",
    title: "Discover Jobs",
    description:
      "Browse verified IT openings across Central, State, PSU, Banking, and Research bodies in one structured portal.",
    details: "Filter by organization, qualification, location, and category.",
    icon: "Search",
  },
  {
    number: "02",
    title: "Check Eligibility",
    description:
      "Match your degree, specialization, age, and category against official recruitment criteria before you apply.",
    details: "Clear eligibility breakdown without reading 50-page PDFs.",
    icon: "ClipboardCheck",
  },
  {
    number: "03",
    title: "Apply on Official Website",
    description:
      "Follow direct, verified links to the hiring department's official portal to submit your application safely.",
    details: "Authentic .gov.in, .nic.in, and official PSU domains only.",
    icon: "ExternalLink",
  },
  {
    number: "04",
    title: "Stay Updated",
    description:
      "Receive timely alerts for newly gazetted vacancies and upcoming application closing dates.",
    details: "Save jobs and manage your notification preferences easily.",
    icon: "Bell",
  },
];

export const WHY_CHOOSE_ITEMS: WhyChooseItem[] = [
  {
    title: "Verified Official Sources",
    description:
      "Every notification is sourced directly from official gazettes, Employment News, and verified recruitment portals.",
    icon: "ShieldCheck",
  },
  {
    title: "Personalized Job Matching",
    description:
      "Evaluate your degree, branch, percentage, age, and category criteria against official recruitment rules automatically.",
    icon: "SlidersHorizontal",
  },
  {
    title: "Daily Job Updates",
    description:
      "Stay current with central, state, banking, PSU, and university IT announcements tracked continuously.",
    icon: "Clock",
  },
  {
    title: "Application Guidance",
    description:
      "Clear summaries of selection stages, important dates, fee details, and official application steps in plain English.",
    icon: "BookOpenCheck",
  },
  {
    title: "One Profile for Multiple Jobs",
    description:
      "Enter your academic qualifications and preferences once to check eligibility across all active IT recruitments.",
    icon: "UserCheck",
  },
  {
    title: "100% Free Forever",
    description:
      "No paywalls, no hidden registration charges, and strict DPDP Act privacy protection for every candidate.",
    icon: "HeartHandshake",
  },
];

export const FAQ_ITEMS: FaqItem[] = [
  {
    id: "faq-1",
    question: "Is Job Setu free to use?",
    answer:
      "Yes, Job Setu is 100% free for all candidates. You will never be charged to browse vacancies, check eligibility, save jobs, or receive job alerts.",
  },
  {
    id: "faq-2",
    question: "Are these official government jobs?",
    answer:
      "Yes. Job Setu lists only verified openings sourced from official government recruitment portals (.gov.in, .nic.in), Gazette notifications, and official PSU or Public Sector Bank portals, always linking to the original source.",
  },
  {
    id: "faq-3",
    question: "How does job matching work?",
    answer:
      "When you complete your candidate profile, Job Setu compares your education degree, specialization, percentage, age on cutoff date, category, and experience against each notification's structured eligibility criteria.",
  },
  {
    id: "faq-4",
    question: "Do I need an account to browse jobs?",
    answer:
      "No. Anyone can browse, search, and read job details without logging in. A free account is only required to save jobs, view personalized eligibility matches, and manage alerts.",
  },
  {
    id: "faq-5",
    question: "How does Job Setu protect my personal data?",
    answer:
      "We follow India's Digital Personal Data Protection (DPDP) Act principles. Your profile and resume are never sold to third-party recruiters or marketers, and you can export or delete your account data at any time.",
  },
  {
    id: "faq-6",
    question: "Can I apply for jobs directly on Job Setu?",
    answer:
      "Job Setu helps you discover verified jobs and check eligibility. To protect candidates from middlemen, applications are submitted directly on the official website of the hiring government organization.",
  },
];
