"use client";

import { useState } from "react";
import {
  ChevronDown,
  HelpCircle,
  Headset,
  MessageCircle,
  ArrowRight,
  Search,
} from "lucide-react";
import { FAQ_ITEMS } from "@/data/home-data";

export function FaqSection() {
  // Only one FAQ can remain open at a time
  const [openItem, setOpenItem] = useState<string | null>("faq-1");

  const toggleItem = (id: string) => {
    setOpenItem((current) => (current === id ? null : id));
  };

  return (
    <section
      id="faq"
      className="relative isolate overflow-hidden bg-gradient-to-b from-[#f1f8ff] via-white to-[#e7f4ff] py-14 sm:py-18 lg:py-20"
    >
      {/* Background Decoration */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 top-20 -z-10 h-72 w-72 rounded-full bg-blue-100/50 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 bottom-10 -z-10 h-80 w-80 rounded-full bg-sky-100/70 blur-3xl"
      />

      <div className="mx-auto max-w-[1550px] px-4 sm:px-8 lg:px-12">

        {/* Section Header */}
        <div className="mx-auto mb-10 max-w-4xl text-center lg:mb-12">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-blue-100 px-4 py-1.5 text-xs font-bold text-blue-700 sm:text-sm">
            <HelpCircle className="h-4 w-4" />
            Candidate Helpdesk
          </div>

          <h2 className="text-2xl font-extrabold tracking-tight text-[#102f57] sm:text-4xl lg:text-[46px]">
            Frequently Asked Questions
            <span
              className="mx-auto mt-2 block h-1.5 w-28 sm:w-36 rounded-full bg-[#f59e0b]"
              aria-hidden="true"
            />
          </h2>

          <p className="mx-auto mt-3.5 max-w-3xl text-sm font-medium leading-relaxed text-[#405873] sm:text-base lg:text-lg">
            Everything you need to know about Job Setu, verified recruitment
            sources, and our automated eligibility engine.
          </p>
        </div>

        {/* Main FAQ Container */}
        <div className="grid grid-cols-1 gap-5 rounded-[24px] sm:rounded-[28px] border border-blue-100 bg-white/95 p-3.5 sm:p-6 lg:grid-cols-[0.85fr_1.75fr] lg:gap-7 lg:p-7 shadow-[0_15px_50px_rgba(37,99,235,0.08)]">

          {/* Left Help Card */}
          <div className="flex flex-col justify-between overflow-hidden rounded-2xl bg-gradient-to-b from-[#f1f6ff] to-[#e5f0ff] p-5 text-center sm:p-8">

            <div>
              {/* Help Illustration */}
              <div className="relative mx-auto mb-5 flex h-40 sm:h-48 w-full max-w-[260px] sm:max-w-[280px] items-center justify-center">
                <div className="absolute h-36 w-36 sm:h-44 sm:w-44 rounded-full bg-blue-100/90" />

                <div className="relative flex h-24 w-36 sm:h-28 sm:w-40 items-center justify-center rounded-t-2xl border-[6px] sm:border-[7px] border-[#174b91] bg-white shadow-lg">
                  <div className="flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-purple-700 text-white shadow-md">
                    <HelpCircle className="h-8 w-8 sm:h-11 sm:w-11" strokeWidth={2.2} />
                  </div>
                </div>

                <div className="absolute bottom-5 h-3 w-36 sm:w-48 rounded-full bg-[#174b91] shadow-md" />

                <div className="absolute left-5 sm:left-7 top-5 flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center rounded-2xl bg-blue-500 text-white shadow-lg">
                  <MessageCircle className="h-5 w-5 sm:h-6 sm:w-6" />
                </div>

                <div className="absolute right-5 sm:right-7 top-1 flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center rounded-2xl bg-orange-500 text-white shadow-lg">
                  <MessageCircle className="h-5 w-5 sm:h-6 sm:w-6" />
                </div>
              </div>

              <h3 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#102f57]">
                Have a Question?
              </h3>

              <p className="mx-auto mt-2 sm:mt-3 max-w-sm text-xs sm:text-sm md:text-base font-medium leading-relaxed text-[#405873]">
                Find quick answers to the most common questions about Job Setu,
                job alerts, eligibility and application process.
              </p>
            </div>

            <div className="mt-6 pt-2">
              <a
                href="#footer"
                className="inline-flex min-h-11 sm:min-h-12 w-full xs:w-auto items-center justify-center gap-2 rounded-full border-2 border-blue-500 bg-white px-5 sm:px-6 py-2.5 sm:py-3 text-xs sm:text-sm font-bold text-blue-700 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:bg-blue-600 hover:text-white hover:shadow-md"
              >
                <Headset className="h-4 w-4 sm:h-5 sm:w-5" />
                Help &amp; Support Center
                <ArrowRight className="h-4 w-4" />
              </a>
            </div>
          </div>

          {/* Right FAQ Accordion */}
          <div className="flex flex-col gap-3">
            {FAQ_ITEMS.map((item) => {
              const isOpen = openItem === item.id;

              return (
                <div
                  key={item.id}
                  className={`overflow-hidden rounded-2xl border transition-all duration-300 ${
                    isOpen
                      ? "border-blue-200 bg-gradient-to-r from-blue-50/80 to-white shadow-xs"
                      : "border-[#e1eaf5] bg-white hover:border-blue-200 hover:shadow-xs"
                  }`}
                >
                  <button
                    type="button"
                    id={`faq-question-${item.id}`}
                    aria-expanded={isOpen}
                    aria-controls={`faq-answer-${item.id}`}
                    onClick={() => toggleItem(item.id)}
                    className="flex min-h-[58px] sm:min-h-[64px] w-full items-center justify-between gap-3 sm:gap-4 px-3.5 sm:px-5 py-3 sm:py-4 text-left transition-colors"
                  >
                    <span className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                      <span className="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-full bg-blue-100 text-xs sm:text-sm font-extrabold text-blue-700">
                        Q
                      </span>

                      <span className="text-xs sm:text-sm md:text-base lg:text-lg font-extrabold leading-snug text-[#102f57]">
                        {item.question}
                      </span>
                    </span>

                    <span
                      className={`flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-full transition-transform duration-300 ${
                        isOpen
                          ? "rotate-180 bg-orange-100 text-orange-600"
                          : "bg-slate-100 text-[#405873]"
                      }`}
                    >
                      <ChevronDown className="h-4 w-4 sm:h-5 sm:w-5" />
                    </span>
                  </button>

                  <div
                    id={`faq-answer-${item.id}`}
                    role="region"
                    aria-labelledby={`faq-question-${item.id}`}
                    className={`overflow-hidden transition-all duration-300 ease-in-out ${
                      isOpen
                        ? "max-h-[300px] opacity-100 border-t border-blue-100/80 px-3.5 pb-4 pt-3 sm:px-5 sm:pb-5 sm:pt-4"
                        : "max-h-0 opacity-0 px-3.5 py-0"
                    }`}
                  >
                    <div className="flex items-start gap-2.5 sm:gap-3">
                      <span className="flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-xs sm:text-sm font-extrabold text-emerald-700">
                        A
                      </span>

                      <p className="pt-0.5 text-xs sm:text-sm md:text-base font-medium leading-relaxed text-[#405873]">
                        {item.answer}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Bottom Support Note */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-1 text-center text-xs sm:text-sm font-medium text-[#526985]">
          <Search className="mr-1 h-4 w-4 text-blue-600" />
          Have more questions? Visit our{" "}
          <a
            href="#footer"
            className="font-bold text-orange-600 transition-colors hover:text-orange-700 hover:underline"
          >
            Help &amp; Support Center
          </a>{" "}
          or reach out to our platform desk.
        </div>

      </div>
    </section>
  );
}
