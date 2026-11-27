"use client";

import { useState, type FormEvent } from "react";
import {
  Bell,
  Mail,
  ShieldCheck,
  CheckCircle2,
  Zap,
  ArrowRight,
} from "lucide-react";

const domains = [
  "Software Developer (NIC / ISRO / MeitY)",
  "IT Officer",
  "Cyber Security",
  "Database Administration",
  "Network Engineering",
  "AI, ML & Cloud",
];

export function JobAlertsBanner() {
  const [email, setEmail] = useState("");
  const [domain, setDomain] = useState(domains[0]);
  const [message, setMessage] = useState("");

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    // Connected to alert handler state
    setMessage("Thank you! Your subscription preference has been registered.");
  };

  return (
    <section
      id="job-alerts"
      className="relative isolate overflow-hidden bg-gradient-to-br from-[#f8fcff] via-[#edf7ff] to-[#dceeff] px-3.5 py-12 sm:px-6 lg:py-20"
    >
      {/* Background Decorations */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 top-0 -z-10 h-72 w-72 rounded-full bg-blue-200/30 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-20 bottom-0 -z-10 h-80 w-80 rounded-full bg-sky-200/40 blur-3xl"
      />

      <div className="mx-auto max-w-[1750px]">
        {/* Main Banner Card */}
        <div className="relative grid items-center gap-5 overflow-hidden rounded-[24px] sm:rounded-[30px] border border-blue-200 bg-white/95 p-4 sm:p-7 lg:grid-cols-[0.85fr_1.9fr_1.45fr] lg:gap-6 lg:p-8 shadow-[0_18px_45px_rgba(30,100,180,0.12)]">

          {/* Bottom Blue Accent */}
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-2 bg-gradient-to-r from-blue-500 via-blue-600 to-blue-700"
          />

          {/* Illustration */}
          <div className="flex items-center justify-center">
            <div className="relative flex h-36 w-36 items-center justify-center rounded-full bg-gradient-to-br from-blue-100 to-sky-100 sm:h-48 sm:w-48">
              <div className="relative flex h-26 w-32 items-center justify-center rounded-t-2xl border-[6px] sm:border-[8px] border-[#174b91] bg-white shadow-lg sm:h-36 sm:w-44">
                <div className="flex h-14 w-16 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 sm:h-20 sm:w-24">
                  <Mail className="h-8 w-8 text-white sm:h-12 sm:w-12" />
                </div>

                <div className="absolute -bottom-3 left-1/2 h-3 w-36 sm:w-48 -translate-x-1/2 rounded-b-xl bg-[#174b91]" />
              </div>

              <div className="absolute right-2 sm:right-5 top-3 sm:top-5 flex h-12 w-12 sm:h-16 sm:w-16 items-center justify-center rounded-full bg-amber-400 shadow-lg">
                <Bell className="h-7 w-7 sm:h-9 sm:w-9 fill-amber-300 text-amber-700" />
              </div>

              <span className="absolute right-1 top-3 h-3 w-3 rounded-full bg-red-500" />
              <span className="absolute right-8 top-0 h-2 w-2 rounded-full bg-red-500" />
            </div>
          </div>

          {/* Content */}
          <div className="text-center lg:border-r lg:border-blue-200 lg:pr-8 lg:text-left">
            <div className="mb-3.5 inline-flex items-center gap-2 rounded-full bg-blue-100 px-4 py-1.5 text-xs font-bold text-blue-700 sm:text-sm">
              <Bell className="h-4 w-4" />
              Real-Time Job Alerts
            </div>

            <h2 className="text-xl sm:text-3xl lg:text-[34px] font-extrabold leading-tight tracking-tight text-[#102f57]">
              Never Miss a Sarkari IT Opportunity
              <span
                aria-hidden="true"
                className="mx-auto mt-2 block h-1.5 w-32 sm:w-40 rounded-full bg-orange-500 lg:mx-0"
              />
            </h2>

            <p className="mt-3.5 sm:mt-4 text-sm sm:text-base lg:text-lg font-medium leading-relaxed text-[#52647d]">
              Receive instant alerts via email whenever a Central, State, or
              PSU IT vacancy matching your qualifications is officially
              gazetted.
            </p>

            {/* Benefits */}
            <div className="mt-4 sm:mt-6 flex flex-wrap items-center justify-center gap-2 sm:gap-3 lg:justify-start">
              <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3.5 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-bold text-slate-800 border border-emerald-100">
                <ShieldCheck className="h-4 w-4 sm:h-5 sm:w-5 text-emerald-600" />
                100% Free Service
              </div>

              <div className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3.5 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-bold text-slate-800 border border-blue-100">
                <CheckCircle2 className="h-4 w-4 sm:h-5 sm:w-5 text-blue-600" />
                Verified Gazettes Only
              </div>

              <div className="inline-flex items-center gap-2 rounded-full bg-violet-50 px-3.5 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-bold text-slate-800 border border-violet-100">
                <Zap className="h-4 w-4 sm:h-5 sm:w-5 text-violet-600" />
                No Spam
              </div>
            </div>
          </div>

          {/* Subscription Form */}
          <div className="rounded-2xl sm:rounded-3xl border border-blue-100 bg-gradient-to-br from-blue-50 to-[#e4f0ff] p-4 sm:p-7">
            <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-5">
              <div>
                <label
                  htmlFor="alert-email"
                  className="mb-1.5 block text-xs sm:text-sm font-extrabold text-[#102f57]"
                >
                  Your Email Address
                </label>

                <div className="flex items-center gap-3 rounded-xl sm:rounded-2xl border border-blue-200 bg-white px-3.5 sm:px-4 py-3 sm:py-3.5 shadow-xs transition focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-100">
                  <Mail className="h-5 w-5 shrink-0 text-slate-400" />
                  <input
                    id="alert-email"
                    type="email"
                    required
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="e.g. rahul.sharma@gmail.com"
                    className="w-full min-w-0 bg-transparent text-sm font-medium text-slate-800 outline-none placeholder:text-slate-400"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="alert-domain"
                  className="mb-1.5 block text-xs sm:text-sm font-extrabold text-[#102f57]"
                >
                  Interested IT Domain
                </label>

                <select
                  id="alert-domain"
                  value={domain}
                  onChange={(event) => setDomain(event.target.value)}
                  className="w-full rounded-xl sm:rounded-2xl border border-blue-200 bg-white px-3.5 sm:px-4 py-3 sm:py-3.5 text-xs sm:text-sm font-semibold text-slate-800 shadow-xs outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                >
                  {domains.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                className="group flex w-full items-center justify-center gap-2.5 rounded-xl sm:rounded-2xl bg-gradient-to-r from-blue-700 to-blue-600 px-5 py-3.5 sm:py-4 text-sm sm:text-base font-extrabold text-white shadow-md shadow-blue-600/20 transition-all duration-300 hover:-translate-y-0.5 hover:from-blue-800 hover:to-blue-700 hover:shadow-lg focus:outline-none focus:ring-4 focus:ring-blue-200"
              >
                Subscribe for Free Alerts
                <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
              </button>

              {message && (
                <p role="status" className="text-center text-xs sm:text-sm font-semibold text-emerald-700 animate-fade-in">
                  {message}
                </p>
              )}
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
