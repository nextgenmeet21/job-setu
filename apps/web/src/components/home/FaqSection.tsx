"use client";

import { useState } from "react";
import { ChevronDown, HelpCircle, Headset, ArrowRight } from "lucide-react";
import { FAQ_ITEMS } from "@/data/home-data";

export function FaqSection({ maxItems }: { maxItems?: number } = {}) {
  const [openItem, setOpenItem] = useState<string | null>("faq-1");
  const visibleFaqs =
    typeof maxItems === "number" ? FAQ_ITEMS.slice(0, maxItems) : FAQ_ITEMS;

  const toggleItem = (id: string) => {
    setOpenItem((current) => (current === id ? null : id));
  };

  return (
    <section
      id="faq"
      className="border-t border-slate-200/80 bg-[#F8FAFC] py-14 sm:py-16"
    >
      <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12">
        <div className="grid gap-10 lg:grid-cols-[0.85fr_1.35fr] lg:items-start lg:gap-14">
          {/* Left Sticky Help Column */}
          <div className="lg:sticky lg:top-28">
            <div className="inline-flex items-center gap-2 rounded-full border border-slate-200/80 bg-white px-4 py-1.5 text-xs font-bold text-[#2563EB] sm:text-sm">
              <HelpCircle className="h-4 w-4" aria-hidden="true" />
              <span>Candidate Helpdesk</span>
            </div>

            <h2 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-[#0B192C] sm:text-4xl">
              Frequently Asked Questions
            </h2>

            <p className="mt-3 text-base font-medium leading-relaxed text-slate-600">
              Everything you need to know about Job Setu, official recruitment
              sources, eligibility matching, and data privacy.
            </p>

            <div className="mt-6 rounded-2xl border border-slate-200/80 bg-white p-5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#2563EB]">
                  <Headset className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-sm font-extrabold text-[#0B192C]">
                    Need more guidance?
                  </p>
                  <p className="text-xs text-slate-500">
                    Reach out to our candidate support desk anytime.
                  </p>
                </div>
              </div>
              <a
                href="#footer"
                className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-[#2563EB] hover:underline"
              >
                <span>Contact Support</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>

          {/* Right Accordion */}
          <div className="space-y-3">
            {visibleFaqs.map((item) => {
              const isOpen = openItem === item.id;

              return (
                <div
                  key={item.id}
                  className={`overflow-hidden rounded-2xl border bg-white transition-colors duration-200 ${
                    isOpen
                      ? "border-[#2563EB]/45"
                      : "border-slate-200/80 hover:border-[#2563EB]/30"
                  }`}
                >
                  <button
                    type="button"
                    id={`faq-question-${item.id}`}
                    aria-expanded={isOpen}
                    aria-controls={`faq-answer-${item.id}`}
                    onClick={() => toggleItem(item.id)}
                    className="flex min-h-[60px] w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left sm:px-6"
                  >
                    <span className="font-display text-sm font-extrabold text-[#0B192C] sm:text-base lg:text-lg">
                      {item.question}
                    </span>

                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-transform duration-200 ${
                        isOpen
                          ? "rotate-180 bg-[#2563EB] text-white"
                          : "bg-[#F8FAFC] text-[#0B192C]"
                      }`}
                    >
                      <ChevronDown className="h-4 w-4" aria-hidden="true" />
                    </span>
                  </button>

                  <div
                    id={`faq-answer-${item.id}`}
                    role="region"
                    aria-labelledby={`faq-question-${item.id}`}
                    className={`overflow-hidden transition-all duration-200 ease-in-out ${
                      isOpen
                        ? "max-h-[300px] border-t border-slate-100 px-5 pt-3.5 pb-5 opacity-100 sm:px-6"
                        : "max-h-0 px-5 py-0 opacity-0"
                    }`}
                  >
                    <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
                      {item.answer}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
