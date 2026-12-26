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
      "How Job Setu collects, stores, protects, and deletes your personal details, profile data, and resume.",
    meta_title: "Privacy Policy",
    meta_description:
      "How Job Setu collects, uses, stores, exports, and deletes candidate personal data in compliance with India's DPDP Act, 2023.",
    contact_details: { email: "", phone: "", address: "", response_time: "1–2 business days" },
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
    slug: "terms",
    title: "Terms of Service",
    badge_label: "Platform Terms",
    subtitle:
      "Rules, responsibilities, and important disclosures for using Job Setu.",
    meta_title: "Terms of Service",
    meta_description:
      "Terms of Service for using Job Setu — Government IT Jobs, in one place.",
    contact_details: { email: "", phone: "", address: "", response_time: "1–2 business days" },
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
