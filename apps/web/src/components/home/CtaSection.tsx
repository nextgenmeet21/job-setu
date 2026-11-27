import {
  ArrowRight,
  CheckCircle2,
  UserPlus,
  Search,
  ShieldCheck,
  LockKeyhole,
} from "lucide-react";
import Image from "next/image";

export function CtaSection() {
  return (
    <section
      id="create-account"
      className="relative isolate overflow-hidden bg-gradient-to-b from-[#edf7ff] via-[#f7fbff] to-[#e5f3ff] py-14 sm:py-16 lg:py-20"
    >
      {/* Background Decorations */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-32 top-10 -z-10 h-80 w-80 rounded-full bg-blue-200/40 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-32 bottom-0 -z-10 h-96 w-96 rounded-full bg-sky-200/50 blur-3xl"
      />

      <div className="mx-auto max-w-[1550px] px-4 sm:px-6 lg:px-12">
        {/* Main CTA Card */}
        <div className="relative overflow-hidden rounded-[24px] sm:rounded-[28px] border border-blue-200/80 border-b-[6px] sm:border-b-[8px] border-b-blue-600 bg-white/95 shadow-[0_18px_55px_rgba(37,99,235,0.13)]">

          {/* Soft Background Glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-20 top-0 h-80 w-80 rounded-full bg-blue-100/50 blur-3xl"
          />

          <div className="relative grid grid-cols-1 items-center gap-8 px-5 py-8 sm:px-10 sm:py-12 lg:grid-cols-[1.15fr_0.85fr] lg:gap-8 lg:px-16 lg:py-12">

            {/* Left Content */}
            <div className="relative z-10">

              {/* Badge */}
              <div className="mb-4 sm:mb-5 inline-flex items-center gap-2 rounded-full bg-blue-100 px-4 py-1.5 sm:py-2 text-xs font-bold text-blue-700 sm:text-sm">
                <UserPlus className="h-4 w-4" />
                Join Verified Aspirants
              </div>

              {/* Heading */}
              <h2 className="max-w-3xl text-2xl font-extrabold leading-tight tracking-tight text-[#102f57] sm:text-4xl lg:text-[46px]">
                Ready to Build Your Career in
                <span className="relative mt-1 block w-fit text-blue-600">
                  Public Sector IT?
                  <span
                    aria-hidden="true"
                    className="absolute -bottom-2 left-0 h-1.5 w-3/4 rounded-full bg-orange-500"
                  />
                </span>
              </h2>

              {/* Description */}
              <p className="mt-5 sm:mt-6 max-w-2xl text-sm sm:text-base lg:text-lg font-medium leading-relaxed text-[#52647a]">
                Create your profile in 2 minutes. Enter your educational
                details once and instantly see every central, state,
                and banking IT role you qualify for.
              </p>

              {/* Action Buttons */}
              <div className="mt-7 sm:mt-8 flex flex-col gap-3 sm:flex-row sm:gap-4">

                <a
                  href="#create-account"
                  className="inline-flex min-h-[52px] sm:min-h-[58px] w-full sm:w-auto items-center justify-center gap-3 rounded-full bg-gradient-to-r from-blue-600 to-blue-700 px-6 sm:px-8 py-3.5 sm:py-4 text-sm sm:text-base font-bold text-white shadow-lg shadow-blue-600/20 transition-all duration-300 hover:-translate-y-1 hover:from-blue-700 hover:to-blue-800 hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
                >
                  <UserPlus className="h-5 w-5" />
                  Create Free Account
                  <ArrowRight className="h-5 w-5" />
                </a>

                <a
                  href="#categories"
                  className="inline-flex min-h-[52px] sm:min-h-[58px] w-full sm:w-auto items-center justify-center gap-3 rounded-full border-2 border-blue-500 bg-white px-6 sm:px-8 py-3.5 sm:py-4 text-sm sm:text-base font-bold text-blue-700 transition-all duration-300 hover:-translate-y-1 hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
                >
                  <Search className="h-5 w-5" />
                  Explore All Categories
                </a>
              </div>

              {/* Trust Points */}
              <div className="mt-7 sm:mt-9 flex flex-wrap items-center gap-x-5 gap-y-3 sm:gap-x-7 sm:gap-y-4 border-t border-blue-100 pt-5 sm:pt-6">

                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-5 w-5 sm:h-6 sm:w-6 text-emerald-500" />
                  <span className="text-xs sm:text-sm font-bold text-slate-800">
                    100% Free Forever
                  </span>
                </div>

                <div className="hidden h-8 w-px bg-blue-200 sm:block" aria-hidden="true" />

                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-5 w-5 sm:h-6 sm:w-6 text-blue-500" />
                  <span className="text-xs sm:text-sm font-bold text-slate-800">
                    Zero Spam or Ads
                  </span>
                </div>

                <div className="hidden h-8 w-px bg-blue-200 sm:block" aria-hidden="true" />

                <div className="flex items-center gap-2">
                  <LockKeyhole className="h-5 w-5 sm:h-6 sm:w-6 text-orange-500" />
                  <span className="text-xs sm:text-sm font-bold text-slate-800">
                    DPDP Act 2023 Compliant
                  </span>
                </div>

              </div>
            </div>

            {/* Right Illustration */}
            <div className="relative mx-auto flex w-full max-w-[340px] sm:max-w-[480px] lg:max-w-[560px] items-center justify-center lg:min-h-[420px]">

              {/* Career Illustration Image */}
              <div className="relative z-10 w-full">
                <Image
                  src="/job-career-illustration.png"
                  alt="Career profile and education illustration"
                  width={650}
                  height={550}
                  priority={false}
                  className="h-auto w-full object-contain drop-shadow-sm transition-transform duration-500 hover:scale-[1.02]"
                  sizes="(max-width: 1024px) 90vw, 550px"
                />
              </div>
            </div>

          </div>
        </div>
      </div>
    </section>
  );
}
