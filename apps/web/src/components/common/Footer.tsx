import Image from "next/image";
import Link from "next/link";
import {
  ShieldCheck,
  Heart,
  Send,
  ChevronRight,
  Layers,
  Headset,
  Shield,
  Info,
  Globe,
  Video,
} from "lucide-react";

const footerGroups = [
  {
    title: "About Job Setu",
    icon: Layers,
    links: [
      { label: "How It Works", href: "#how-it-works" },
      { label: "Eligibility Guidance", href: "#how-it-works" },
      { label: "Job Categories", href: "#categories" },
    ],
  },
  {
    title: "Help & Support",
    icon: Headset,
    links: [
      { label: "Candidate FAQs", href: "#faq" },
      { label: "Job Alerts", href: "#job-alerts" },
      { label: "Contact Support", href: "mailto:support@jobsetu.in" },
    ],
  },
  {
    title: "Legal & Trust",
    icon: Shield,
    links: [
      { label: "Privacy Policy", href: "#privacy" },
      { label: "Terms of Service", href: "#terms" },
      { label: "Disclaimer", href: "#disclaimer" },
    ],
  },
];

const socialLinks = [
  { label: "LinkedIn", href: "https://linkedin.com", icon: Globe },
  { label: "Telegram", href: "https://t.me", icon: Send },
  { label: "YouTube", href: "https://youtube.com", icon: Video },
];

export function Footer() {
  return (
    <footer
      id="footer"
      className="relative isolate overflow-hidden border-t border-blue-100 bg-gradient-to-b from-white via-[#f8fbff] to-[#e8f4ff] text-[#102f57]"
    >
      {/* Indian Tricolour Border */}
      <div
        aria-hidden="true"
        className="h-[5px] w-full bg-gradient-to-r from-[#ff9933] via-white to-[#138808]"
      />

      {/* Background Decoration */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-32 -left-20 -z-10 h-72 w-96 rounded-full bg-blue-200/40 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-32 -right-20 -z-10 h-72 w-96 rounded-full bg-sky-200/50 blur-3xl"
      />

      <div className="relative mx-auto max-w-[1700px] px-4 sm:px-10 lg:px-14 xl:px-16 py-10 sm:py-12">

        {/* Main Footer Grid */}
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr_0.95fr] lg:items-start lg:gap-0">

          {/* Brand Column */}
          <div className="lg:pr-9">
            <Link href="/" aria-label="Job Setu Home" className="inline-block">
              <Image
                src="/job-setu-logo.png"
                alt="Job Setu"
                width={300}
                height={90}
                className="h-auto w-[210px] xs:w-[240px] sm:w-[270px] object-contain transition-transform duration-300 hover:scale-[1.02]"
              />
            </Link>

            <p className="mt-4 sm:mt-5 max-w-md text-sm sm:text-base leading-6 sm:leading-7 text-[#405873]">
              Discover government IT jobs with verified information and
              eligibility guidance.
            </p>

            {/* Tricolour */}
            <div
              aria-hidden="true"
              className="mt-4 sm:mt-5 flex h-[7px] w-32 sm:w-40 overflow-hidden rounded-full shadow-xs"
            >
              <span className="w-1/3 bg-[#ff9933]" />
              <span className="w-1/3 bg-slate-200" />
              <span className="w-1/3 bg-[#138808]" />
            </div>
          </div>

          {/* Navigation Columns */}
          {footerGroups.map((group) => {
            const GroupIcon = group.icon;

            return (
              <div
                key={group.title}
                className="border-t border-blue-100 pt-6 sm:border-t-0 sm:pt-0 lg:min-h-[190px] lg:border-l lg:px-7"
              >
                {/* Heading */}
                <div className="mb-4 sm:mb-6 flex items-center gap-3">
                  <div className="flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl border border-blue-100 bg-blue-50 text-blue-600">
                    <GroupIcon className="h-5 w-5" aria-hidden="true" />
                  </div>

                  <h3 className="text-base sm:text-lg font-extrabold tracking-tight text-[#102f57] xl:text-xl">
                    {group.title}
                  </h3>
                </div>

                {/* Links */}
                <ul className="space-y-3.5 sm:space-y-4">
                  {group.links.map((link) => (
                    <li key={link.label}>
                      <a
                        href={link.href}
                        className="group flex items-center justify-between gap-2 text-sm sm:text-[15px] font-medium text-[#405873] transition-colors hover:text-blue-600 xl:text-base"
                      >
                        <span>{link.label}</span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-blue-500 transition-transform duration-200 group-hover:translate-x-1" aria-hidden="true" />
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}

          {/* Official Badge */}
          <div className="flex items-center border-t border-blue-100 pt-6 sm:border-t-0 sm:pt-0 sm:col-span-2 lg:col-span-1 lg:min-h-[190px] lg:border-l lg:pl-7">
            <div className="flex w-full items-center gap-3.5 sm:gap-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-5 sm:px-5 sm:py-6 shadow-xs">
              <ShieldCheck className="h-8 w-8 sm:h-10 sm:w-10 shrink-0 text-emerald-600" aria-hidden="true" />

              <p className="text-sm sm:text-base font-bold leading-snug sm:leading-6 text-emerald-900">
                Official .gov.in &amp; .nic.in links only.
              </p>
            </div>
          </div>
        </div>

        {/* Bottom Information Bar */}
        <div className="mt-10 sm:mt-12 grid grid-cols-1 items-center gap-4 sm:gap-5 rounded-2xl border border-blue-100 bg-gradient-to-r from-[#eaf4ff] to-[#e2f0ff] p-4 sm:p-6 shadow-xs lg:grid-cols-[1.25fr_1fr_auto] lg:gap-6">

          {/* Disclaimer */}
          <div
            id="disclaimer"
            className="flex items-start xs:items-center gap-3 sm:gap-4"
          >
            <div className="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-full bg-blue-100">
              <Info className="h-5 w-5 text-blue-600" aria-hidden="true" />
            </div>

            <p className="text-xs sm:text-sm leading-relaxed text-[#405873] xl:text-base">
              <strong className="text-[#102f57]">Disclaimer:</strong>{" "}
              Job Setu is an independent platform. Verify recruitment details
              on the official website.
            </p>
          </div>

          {/* Copyright */}
          <div className="flex flex-wrap items-center gap-1 text-xs sm:text-sm text-[#405873] justify-start lg:justify-center xl:text-base">
            <span>© 2026 Job Setu. Made with</span>
            <Heart className="h-4 w-4 shrink-0 fill-rose-500 text-rose-500" aria-hidden="true" />
            <span>for Indian IT Aspirants.</span>
          </div>

          {/* Social Buttons */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 lg:justify-end">
            {socialLinks.map((social) => {
              const SocialIcon = social.icon;

              return (
                <a
                  key={social.label}
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={social.label}
                  className="inline-flex h-10 sm:h-11 items-center gap-1.5 sm:gap-2 rounded-full border border-blue-300 bg-white px-3.5 sm:px-4 text-xs sm:text-sm font-bold text-[#102f57] shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-600 hover:bg-blue-600 hover:text-white"
                >
                  <SocialIcon className="h-4 w-4" aria-hidden="true" />
                  {social.label}
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              );
            })}
          </div>
        </div>
      </div>
    </footer>
  );
}
