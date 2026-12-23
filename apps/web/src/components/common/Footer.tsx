import Image from "next/image";
import Link from "next/link";
import { ShieldCheck, Info, Mail, ArrowUpRight } from "lucide-react";

const FOOTER_GROUPS = [
  {
    title: "About Job Setu",
    links: [
      { label: "About Us", href: "/about" },
      { label: "Browse All IT Jobs", href: "/jobs" },
      { label: "Why Choose Job Setu", href: "/#why-choose" },
      { label: "Email Job Alerts", href: "/#job-alerts" },
    ],
  },
  {
    title: "Job Categories",
    links: [
      { label: "Software Developer", href: "/roles/software-developer" },
      { label: "IT Officer", href: "/roles/it-officer" },
      { label: "Cyber Security", href: "/roles/cyber-security" },
      { label: "AI, ML & Cloud", href: "/jobs" },
    ],
  },
  {
    title: "Organizations",
    links: [
      { label: "Central Government", href: "/organisation-types/central-government" },
      { label: "State Governments", href: "/organisation-types/state-government" },
      { label: "PSUs", href: "/organisation-types/psu" },
      { label: "Public Sector Banks", href: "/organisation-types/public-sector-bank" },
    ],
  },
  {
    title: "Help & Legal",
    links: [
      { label: "Contact Us", href: "/contact" },
      { label: "Privacy Policy", href: "/privacy" },
      { label: "Terms of Service", href: "/terms" },
      { label: "Disclaimer", href: "/disclaimer" },
    ],
  },
];

export function Footer() {
  return (
    <footer
      id="footer"
      className="relative overflow-hidden border-t border-slate-200/90 bg-gradient-to-b from-white via-[#EFF7FF]/75 to-[#E5F1FF] text-[#102B55]"
    >
      {/* Subtle Architectural Grid Backdrop */}
      <div
        aria-hidden="true"
        className="grid-bg pointer-events-none absolute inset-0 opacity-50"
      />

      {/* Indian Civic Tricolour Hairline */}
      <div
        aria-hidden="true"
        className="relative h-1 w-full bg-gradient-to-r from-[#FF8A00] via-white to-[#12B76A]"
      />

      <div className="relative mx-auto max-w-[1640px] px-4 pt-12 pb-8 sm:px-8 lg:px-12">
        {/* Top Brand + Tagline Bar */}
        <div className="flex flex-col items-start justify-between gap-4 border-b border-blue-200/70 pb-8 sm:flex-row sm:items-end sm:gap-6">
          <Link href="/" aria-label="Job Setu Home" className="inline-block">
            <Image
              src="/job-setu-logo.png"
              alt="Job Setu"
              width={210}
              height={58}
              className="h-12 w-auto object-contain transition-transform duration-200 hover:scale-[1.02]"
            />
          </Link>

          <p className="max-w-md text-sm font-medium leading-relaxed text-slate-600">
            Discover verified government IT job opportunities across Central
            &amp; State Governments, PSUs, and Public Sector Banks—with direct
            official links.
          </p>
        </div>

        {/* Multi-Column Links + Official Sources Card */}
        <div className="mt-10 grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-[1fr_1fr_1fr_1fr_1.35fr]">
          {FOOTER_GROUPS.map((group) => (
            <div key={group.title}>
              <h3 className="font-display text-sm font-extrabold uppercase tracking-wider text-[#102B55]">
                {group.title}
              </h3>

              <ul className="mt-4 space-y-2.5">
                {group.links.map((link) => (
                  <li key={link.label}>
                    <a
                      href={link.href}
                      className="text-sm font-medium text-slate-600 transition-colors hover:text-[#0866F5]"
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          {/* Official Sources & Contact Card */}
          <div className="col-span-2 sm:col-span-3 lg:col-span-1">
            <div className="rounded-3xl border border-blue-200/80 bg-white p-5 shadow-[0_8px_28px_-18px_rgba(16,43,85,0.2)]">
              <div className="flex items-start gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#12B76A]/15 text-[#12B76A]">
                  <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="font-display text-sm font-extrabold text-[#102B55]">
                    Official Sources Only
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    Direct links to authentic{" "}
                    <span className="font-semibold text-[#102B55]">.gov.in</span>,{" "}
                    <span className="font-semibold text-[#102B55]">.nic.in</span>,
                    and verified PSU domains.
                  </p>
                </div>
              </div>

              <a
                href="mailto:support@jobsetu.in"
                className="group/btn mt-4 inline-flex items-center gap-2 rounded-full bg-[#102B55] pr-1.5 pl-4 py-1.5 text-xs font-bold text-white transition-colors duration-300 hover:bg-[#0866F5]"
              >
                <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                <span>support@jobsetu.in</span>
                <span
                  aria-hidden="true"
                  className="grid h-6 w-6 place-items-center rounded-full bg-[#0866F5] text-white transition-all duration-500 group-hover/btn:rotate-45 group-hover/btn:bg-white group-hover/btn:text-[#0866F5]"
                >
                  <ArrowUpRight className="h-3 w-3" />
                </span>
              </a>
            </div>
          </div>
        </div>

        {/* Bottom Disclaimer & Copyright */}
        <div
          id="disclaimer"
          className="mt-12 flex flex-col justify-between gap-4 rounded-2xl border border-blue-200/80 bg-white/95 p-4 text-xs text-slate-600 shadow-xs sm:flex-row sm:items-center sm:p-5"
        >
          <div className="flex items-start gap-2.5 sm:items-center">
            <Info
              className="mt-0.5 h-4 w-4 shrink-0 text-[#0866F5] sm:mt-0"
              aria-hidden="true"
            />
            <p>
              <strong className="text-[#102B55]">Disclaimer:</strong> Job Setu
              is an independent platform and is not affiliated with any
              government department. Verify official recruitment notices on the
              hiring organization&apos;s website.
            </p>
          </div>

          <p className="shrink-0 font-bold text-[#102B55]">
            © 2026 Job Setu. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}
