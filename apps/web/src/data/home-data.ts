/**
 * Job Setu Homepage Mock Data & Types
 * 
 * Note: Clearly identified demo data used for UI presentation prior to backend API integration.
 * In accordance with PRD, official job links and departments follow standard Indian public sector naming.
 */

export interface JobListing {
  id: string;
  title: string;
  organization: string;
  department: string;
  orgType: "Central Govt" | "State Govt" | "PSU" | "Public Sector Bank" | "Autonomous Body";
  location: string;
  qualifications: string;
  experience: string;
  payScale: string;
  vacancies: number;
  deadline: string;
  isClosingSoon?: boolean;
  isVerified: boolean;
  category: string;
  officialNotificationUrl: string;
}

export interface JobCategory {
  id: string;
  title: string;
  count: number;
  description: string;
  popularRoles: string[];
  icon: "Code" | "Shield" | "Database" | "Network" | "Server" | "Cpu" | "Layers";
}

export interface OrganizationGroup {
  id: string;
  title: string;
  subtitle: string;
  count: string;
  badgeColor: string;
  notableOrgs: string[];
}

export interface HowItWorksStep {
  number: string;
  title: string;
  description: string;
  details: string;
  icon: "UserPlus" | "FileText" | "Target" | "ExternalLink";
}

export interface WhyChooseItem {
  title: string;
  description: string;
  icon: "ShieldCheck" | "Sliders" | "Clock" | "BellRing" | "UserCheck" | "HeartHandshake";
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export const HOW_IT_WORKS_STEPS: HowItWorksStep[] = [
  {
    number: "01",
    title: "Create Your Profile",
    description: "Quick 2-minute sign-up using your email. Completely free forever with strict DPDP Act privacy protection.",
    details: "No hidden charges, no spam, and no commercial resume selling.",
    icon: "UserPlus",
  },
  {
    number: "02",
    title: "Add Your Details",
    description: "Enter your academic degree (B.E./B.Tech, MCA, B.Sc IT), certifications, age, and preferred job locations.",
    details: "Our system normalizes degree variations according to AICTE/UGC standards.",
    icon: "FileText",
  },
  {
    number: "03",
    title: "Get Matched Jobs",
    description: "Our proprietary eligibility engine filters out thousands of irrelevant posts to show only jobs you truly qualify for.",
    details: "Zero manual wading through 50-page complex PDF gazettes.",
    icon: "Target",
  },
  {
    number: "04",
    title: "Apply Officially",
    description: "Click through directly to official government recruitment portals and application forms with zero middlemen.",
    details: "Always authentic `.gov.in`, `.nic.in`, and verified PSU application links.",
    icon: "ExternalLink",
  },
];

export const DEMO_LATEST_JOBS: JobListing[] = [
  {
    id: "job-1",
    title: "Scientist 'B' (Software Systems & Cloud)",
    organization: "National Informatics Centre (NIC)",
    department: "Ministry of Electronics & Information Technology",
    orgType: "Central Govt",
    location: "New Delhi / Pan India",
    qualifications: "B.E. / B.Tech / MCA in CS / IT",
    experience: "Fresher / 0-2 Years",
    payScale: "Level 10 (₹56,100 - ₹1,77,500)",
    vacancies: 71,
    deadline: "15 Dec 2026",
    isClosingSoon: true,
    isVerified: true,
    category: "Software Development",
    officialNotificationUrl: "#",
  },
  {
    id: "job-2",
    title: "Specialist Cadre Officer (Cyber Security Analyst)",
    organization: "State Bank of India (SBI)",
    department: "Central Recruitment & Promotion Division",
    orgType: "Public Sector Bank",
    location: "Navi Mumbai, Maharashtra",
    qualifications: "B.Tech (CS/IT) or MCA with CEH / CISSP",
    experience: "2+ Years in SOC / SIEM",
    payScale: "MMGS-III (₹63,840 - ₹78,230)",
    vacancies: 24,
    deadline: "22 Dec 2026",
    isClosingSoon: false,
    isVerified: true,
    category: "Cyber Security",
    officialNotificationUrl: "#",
  },
  {
    id: "job-3",
    title: "Project Engineer (Full-Stack Web Development)",
    organization: "Centre for Development of Advanced Computing (C-DAC)",
    department: "Autonomous Scientific Society, MeitY",
    orgType: "PSU",
    location: "Pune, Maharashtra",
    qualifications: "B.E. / B.Tech (CS/IT/ECE) or MCA (60%+)",
    experience: "1-3 Years (React, Node.js, PostgreSQL)",
    payScale: "Consolidated ₹4.49 - ₹7.11 LPA",
    vacancies: 45,
    deadline: "18 Dec 2026",
    isClosingSoon: true,
    isVerified: true,
    category: "Software Development",
    officialNotificationUrl: "#",
  },
  {
    id: "job-4",
    title: "Scientist/Engineer 'SC' (Computer Science)",
    organization: "Indian Space Research Organisation (ISRO)",
    department: "Space Applications Centre (SAC)",
    orgType: "Central Govt",
    location: "Ahmedabad, Gujarat",
    qualifications: "B.E. / B.Tech in CS with min 65% / 6.84 CGPA",
    experience: "Fresher Eligible (Valid GATE score required)",
    payScale: "Level 10 (₹56,100 - ₹1,77,500)",
    vacancies: 18,
    deadline: "28 Dec 2026",
    isClosingSoon: false,
    isVerified: true,
    category: "Software Development",
    officialNotificationUrl: "#",
  },
  {
    id: "job-5",
    title: "IT Officer (Scale I) - Systems & Database",
    organization: "Punjab National Bank (PNB)",
    department: "Information Technology Division",
    orgType: "Public Sector Bank",
    location: "New Delhi / Regional HQs",
    qualifications: "4-year Engineering Degree in CS / IT / Electronics",
    experience: "Fresher / IBPS SO Qualified",
    payScale: "JMGS-I (₹36,000 - ₹63,840)",
    vacancies: 120,
    deadline: "05 Jan 2027",
    isClosingSoon: false,
    isVerified: true,
    category: "IT Officer",
    officialNotificationUrl: "#",
  },
  {
    id: "job-6",
    title: "Senior Deputy Engineer (Networking & Infrastructure)",
    organization: "Bharat Electronics Limited (BEL)",
    department: "Defence & Aerospace PSU",
    orgType: "PSU",
    location: "Bengaluru, Karnataka",
    qualifications: "B.E. / B.Tech in CS / IT / Telecommunication",
    experience: "2-4 Years with CCNA/CCNP preferred",
    payScale: "Grade E-III (₹50,000 - ₹1,60,000)",
    vacancies: 15,
    deadline: "30 Dec 2026",
    isClosingSoon: false,
    isVerified: true,
    category: "Network Engineering",
    officialNotificationUrl: "#",
  },
];

export const JOB_CATEGORIES: JobCategory[] = [
  {
    id: "cat-software",
    title: "Software Developer",
    count: 482,
    description: "Backend, Frontend, Full Stack & Mobile Application development roles in national digital public infrastructure.",
    popularRoles: ["Scientist B", "Project Engineer", "Software Programmer", "App Developer"],
    icon: "Code",
  },
  {
    id: "cat-itofficer",
    title: "IT Officer",
    count: 310,
    description: "Specialist Officers across Nationalised Banks, Financial Institutions and Regulatory bodies like RBI, SEBI & NABARD.",
    popularRoles: ["IBPS SO IT", "Assistant Manager IT", "Scale-I/II Officer"],
    icon: "Server",
  },
  {
    id: "cat-cybersecurity",
    title: "Cyber Security",
    count: 175,
    description: "Critical info-sec, SOC operations, threat intelligence and compliance across CERT-In, Defence and Gov data centres.",
    popularRoles: ["SOC Analyst", "Information Security Officer", "Cyber Forensics Expert"],
    icon: "Shield",
  },
  {
    id: "cat-dba",
    title: "Database Admin",
    count: 128,
    description: "Database administration, PostgreSQL/Oracle clusters, data pipelines and Big Data management for large citizen databases.",
    popularRoles: ["DBA Lead", "Data Architect", "ETL Specialist", "PostgreSQL Admin"],
    icon: "Database",
  },
  {
    id: "cat-network",
    title: "Network Engineer",
    count: 215,
    description: "LAN/WAN operations, National Knowledge Network (NKN), NICNET infrastructure, data centre switches and routers.",
    popularRoles: ["Network Specialist", "Telecom Officer", "Systems Admin", "VOIP Engineer"],
    icon: "Network",
  },
  {
    id: "cat-ai-cloud",
    title: "AI, ML & Cloud",
    count: 94,
    description: "Next-gen public tech initiatives, MeghRaj cloud management, NLP for Indian languages (Bhashini) and AI analytics.",
    popularRoles: ["Cloud Architect", "AI Research Scientist", "DevOps Engineer"],
    icon: "Cpu",
  },
];

export const ORGANIZATION_GROUPS: OrganizationGroup[] = [
  {
    id: "org-central",
    title: "Central Government",
    subtitle: "Ministries, Departments & National Agencies",
    count: "640+ Vacancies",
    badgeColor: "bg-blue-100 text-blue-800 border-blue-200",
    notableOrgs: ["National Informatics Centre (NIC)", "ISRO", "DRDO", "MeitY", "CDAC", "UIDAI (Aadhaar)", "IB"],
  },
  {
    id: "org-state",
    title: "State Governments",
    subtitle: "State Public Service Commissions & IT Corporations",
    count: "890+ Vacancies",
    badgeColor: "bg-indigo-100 text-indigo-800 border-indigo-200",
    notableOrgs: ["DSSSB (Delhi)", "MahaIT (Maharashtra)", "GIL (Gujarat)", "Keltron (Kerala)", "UPPSC", "TNPSC"],
  },
  {
    id: "org-psu",
    title: "Public Sector Undertakings (PSUs)",
    subtitle: "Maharatna, Navratna & Miniratna Enterprises",
    count: "520+ Vacancies",
    badgeColor: "bg-sky-100 text-sky-800 border-sky-200",
    notableOrgs: ["BEL", "BHEL", "ONGC", "Indian Oil (IOCL)", "NTPC", "GAIL", "PowerGrid", "Coal India"],
  },
  {
    id: "org-banks",
    title: "Public Sector Banks & RBI",
    subtitle: "Central Banking & Commercial Banks",
    count: "380+ Vacancies",
    badgeColor: "bg-emerald-100 text-emerald-800 border-emerald-200",
    notableOrgs: ["Reserve Bank of India (RBI)", "SBI", "Punjab National Bank", "Bank of Baroda", "NABARD", "SIDBI"],
  },
  {
    id: "org-universities",
    title: "Universities & Research Institutes",
    subtitle: "National Institutes of Eminence & Laboratories",
    count: "210+ Vacancies",
    badgeColor: "bg-amber-100 text-amber-800 border-amber-200",
    notableOrgs: ["IITs (Delhi, Bombay, Madras)", "NITs", "IISc Bangalore", "CSIR Labs", "AIIMS IT Units"],
  },
  {
    id: "org-autonomous",
    title: "Autonomous Regulatory Bodies",
    subtitle: "Statutory Councils & Regulatory Authorities",
    count: "140+ Vacancies",
    badgeColor: "bg-purple-100 text-purple-800 border-purple-200",
    notableOrgs: ["SEBI", "TRAI", "IRDAI", "PFRDA", "NHAI", "Airport Authority of India (AAI)"],
  },
];

export const WHY_CHOOSE_ITEMS: WhyChooseItem[] = [
  {
    title: "Verified Official Job Sources",
    description: "Every listing is cross-referenced with gazette releases and official departmental portals. Zero fake listings, zero consultancy scams.",
    icon: "ShieldCheck",
  },
  {
    title: "Personalized Job Matching",
    description: "Our algorithmic eligibility engine maps your exact degree, pass-out year, category and age criteria against multi-page notification rules.",
    icon: "Sliders",
  },
  {
    title: "Daily Job Updates",
    description: "Never miss an announcement. Vacancies are tracked daily across all central, state, banking, and university recruitment boards.",
    icon: "Clock",
  },
  {
    title: "Deadline Reminders",
    description: "Timely notifications before application windows shut down. Avoid missing out on registration dates or fee submission deadlines.",
    icon: "BellRing",
  },
  {
    title: "One Profile for Multiple Jobs",
    description: "Enter your qualifications and educational background once. Compare eligibility across 100+ concurrent government notifications instantly.",
    icon: "UserCheck",
  },
  {
    title: "100% Free Forever",
    description: "No subscription fees, no locked eligibility checks, and no paywalls. Strictly committed to candidate empowerment and DPDP Act privacy.",
    icon: "HeartHandshake",
  },
];

export const FAQ_ITEMS: FaqItem[] = [
  {
    id: "faq-1",
    question: "Is Job Setu free to use?",
    answer: "Yes, Job Setu is 100% free for all job seekers. You will never be asked to pay any subscription fee, registration charge, or fee for checking your eligibility. We believe access to public employment opportunities must remain open and barrier-free.",
  },
  {
    id: "faq-2",
    question: "Are these official government jobs?",
    answer: "Yes. Every job vacancy listed on Job Setu is sourced directly from authentic Gazette of India notifications, Employment News, and verified official government portals (.gov.in, .nic.in, or official PSU domains). Every job card provides direct access to the original official notification PDF and recruitment portal.",
  },
  {
    id: "faq-3",
    question: "How does job matching work?",
    answer: "Our automated eligibility engine evaluates your profile attributes (degree, specialization, aggregate percentage, age, category, and years of experience) against the eligibility criteria specified in official government recruitment rules. You immediately see whether you are Eligible, Conditionally Eligible, or Not Eligible before spending time applying.",
  },
  {
    id: "faq-4",
    question: "Do I need an account to browse jobs?",
    answer: "No. You can freely browse, search, and filter all public government IT job listings without an account. Creating a free account enables personalized eligibility matching, saved jobs, and automated alerts for new vacancies matching your profile.",
  },
  {
    id: "faq-5",
    question: "How does Job Setu protect my personal data?",
    answer: "We adhere strictly to India's Digital Personal Data Protection (DPDP) Act, 2023. We do not sell your resume or personal details to third-party recruiters or coaching institutes. All data is encrypted at rest and in transit, and you have complete rights to export or permanently erase your data at any time.",
  },
  {
    id: "faq-6",
    question: "Can I apply for jobs directly on Job Setu?",
    answer: "Job Setu facilitates discovery, eligibility verification, and deadline tracking. For actual application submission, we direct you safely to the official recruitment portal of the hiring department (e.g., UPSC, NIC, IBPS, or SBI) so your application and fee go directly to the Government of India without intermediaries.",
  },
];
