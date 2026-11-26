
import {
  ShieldCheck,
  CalendarDays,
  IndianRupee,
} from "lucide-react";

export function HeroSection() {
  return (
    <section className="relative isolate w-full overflow-hidden bg-[#eaf4ff]">
      {/* Hero Background Image */}
      <div
        className="absolute inset-0 -z-20 bg-cover bg-center bg-no-repeat"
        style={{
          backgroundImage: "url('/job-setu-hero-bg.png')",
        }}
      />

      {/* Light overlay for text readability */}
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-white/90 via-white/75 to-transparent lg:from-white/75 lg:via-white/35 lg:to-transparent" />

      <div className="mx-auto flex min-h-[460px] max-w-[1800px] items-center px-4 py-12 sm:min-h-[500px] sm:px-10 lg:min-h-[540px] lg:px-16 lg:py-16">
        <div className="w-full max-w-[780px]">

          {/* Main Heading */}
          <h1 className="text-[32px] sm:text-5xl lg:text-[64px] font-extrabold leading-[1.14] tracking-tight text-[#102f57]">
            Discover Government
            <br />
            IT Jobs{" "}
            <span className="relative inline-block text-[#1555a8]">
              Across India
              <span className="absolute -bottom-2 sm:-bottom-3 left-[35%] h-[5px] sm:h-[7px] w-[65%] -rotate-2 rounded-full bg-[#f59e0b]" />
            </span>
          </h1>

          {/* Description */}
          <p className="mt-6 sm:mt-8 max-w-[720px] text-base font-medium leading-relaxed text-[#172d4d] sm:text-lg lg:text-[22px]">
            Find and apply for the latest IT job opportunities in
            Central and State Government, PSUs, Banks and other
            Government organisations.
          </p>

          {/* Trust Indicators */}
          <div className="mt-6 sm:mt-8 flex flex-wrap items-center gap-x-6 gap-y-3.5 sm:gap-y-4">
            <div className="flex items-center gap-2.5 sm:gap-3">
              <div className="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-full bg-white shadow-sm">
                <ShieldCheck className="h-6 w-6 sm:h-7 sm:w-7 fill-[#16843b] text-white" />
              </div>
              <span className="text-sm font-bold text-[#102f57] sm:text-base">
                Verified Official Sources
              </span>
            </div>

            <div className="hidden h-9 w-px bg-[#cbd9e9] sm:block" />

            <div className="flex items-center gap-2.5 sm:gap-3">
              <div className="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-full bg-white shadow-sm">
                <CalendarDays className="h-6 w-6 sm:h-7 sm:w-7 text-[#f28c00]" />
              </div>
              <span className="text-sm font-bold text-[#102f57] sm:text-base">
                Daily Job Updates
              </span>
            </div>

            <div className="hidden h-9 w-px bg-[#cbd9e9] sm:block" />

            <div className="flex items-center gap-2.5 sm:gap-3">
              <div className="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-full bg-white shadow-sm">
                <IndianRupee className="h-6 w-6 sm:h-7 sm:w-7 text-[#f28c00]" />
              </div>
              <span className="text-sm font-bold text-[#102f57] sm:text-base">
                100% Free
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
