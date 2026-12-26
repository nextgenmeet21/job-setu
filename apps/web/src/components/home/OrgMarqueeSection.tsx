import { Building2 } from "lucide-react";

const FEATURED_ORGS = [
  "ISRO",
  "DRDO",
  "NIC",
  "C-DAC",
  "SBI",
  "IBPS",
  "RBI",
  "BEL",
  "BHEL",
  "ONGC",
  "IOCL",
  "NPCI",
  "MeitY",
  "GMB",
];

export function OrgMarqueeSection() {
  const track = [...FEATURED_ORGS, ...FEATURED_ORGS];

  return (
    <section
      aria-label="Major recruiting organisations"
      className="overflow-hidden border-y border-slate-200/80 bg-[#F8FAFC] py-5"
    >
      <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12">
        <p className="mb-3.5 text-center text-[11px] font-bold tracking-[0.14em] text-slate-500 uppercase">
          Covering Verified Notifications Across Central, State, PSU &amp; Banking Bodies
        </p>
      </div>

      <div className="relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-[#F8FAFC] to-transparent sm:w-28"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-[#F8FAFC] to-transparent sm:w-28"
        />

        <div className="animate-marquee flex w-max items-center gap-3 pr-3">
          {track.map((org, idx) => (
            <span
              key={`${org}-${idx}`}
              className="inline-flex shrink-0 items-center gap-2 rounded-full border border-slate-200/90 bg-white px-4 py-2 text-xs font-extrabold tracking-wide text-slate-500 grayscale transition-all duration-200 hover:border-[#2563EB]/40 hover:text-[#2563EB] hover:grayscale-0 sm:text-sm"
            >
              <Building2 className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
              <span>{org}</span>
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
