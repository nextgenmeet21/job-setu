"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Navbar } from "@/components/common/Navbar";
import { Breadcrumbs } from "@/components/common/Breadcrumbs";
import { Footer } from "@/components/common/Footer";
import { AdSlot } from "@/components/common/AdSlot";

const API = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/[/]+$/, "");

type Organisation = {
  name: string;
  website: string | null;
  logo: string | null;
  organisation_type_name: string | null;
  state_name: string | null;
  jobs: Array<{ id: string; title: string; slug: string; status: string; last_date: string | null }>;
};

export default function OrganisationView({ slug, initial }: { slug: string; initial?: Organisation | null }) {
  const [org, setOrg] = useState<Organisation | null>(initial ?? null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initial) return;
    const controller = new AbortController();
    void fetch(API + "/api/v1/organisations/" + encodeURIComponent(slug), { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(res.status === 404 ? "Organisation not found." : "Unable to load.");
        setOrg((await res.json()).data);
      })
      .catch((err: Error) => {
        if (!controller.signal.aborted) setError(err.message);
      });
    return () => controller.abort();
  }, [slug, initial]);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0B192C] pb-[calc(4.75rem+env(safe-area-inset-bottom))] lg:pb-0">
      <Navbar />

      <main className="mx-auto w-full max-w-4xl flex-1 space-y-5 px-4 py-8 sm:px-8">
        <Breadcrumbs
          items={[
            { label: "Home", href: "/" },
            { label: "Jobs", href: "/jobs" },
            { label: "Organisations", href: "/features#browse-hubs" },
            { label: org?.name ?? slug },
          ]}
        />

        {error && <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-700">{error}</p>}
        {!error && !org && <p className="text-sm text-slate-500">Loading organisation...</p>}
        {org && (
          <>
            <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-slate-200/80 bg-white p-6">
              {org.logo?.startsWith("http") && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={org.logo} alt={org.name + " logo"} className="h-14 w-14 rounded-xl border border-slate-200 object-contain p-1" />
              )}
              <div>
                <h1 className="font-display text-2xl font-extrabold text-[#0B192C]">{org.name}</h1>
                <p className="mt-1 text-sm text-slate-600">
                  {[org.organisation_type_name, org.state_name].filter(Boolean).join(" · ")}
                </p>
                {org.website?.startsWith("http") && (
                  <a href={org.website} target="_blank" rel="noopener noreferrer" className="mt-1.5 inline-block text-xs font-bold text-[#0866F5] hover:underline">
                    Official website
                  </a>
                )}
              </div>
            </div>
            {org.jobs.length === 0 && (
              <p className="rounded-2xl border border-slate-200/80 bg-white p-6 text-sm text-slate-600">No jobs yet.</p>
            )}
            <ul className="space-y-3">
              {org.jobs.map((job) => (
                <li key={job.id} className="rounded-2xl border border-slate-200/80 bg-white p-4 transition-colors hover:border-[#0866F5]/50">
                  <Link href={"/jobs/" + job.slug} className="font-bold text-[#0B192C] hover:text-[#0866F5]">
                    {job.title}
                  </Link>
                  <p className="mt-1 text-xs text-slate-500">
                    {job.status === "expired" ? "Expired" : "Open"}
                    {job.last_date && " · Last date " + new Date(job.last_date).toLocaleDateString("en-IN")}
                  </p>
                </li>
              ))}
            </ul>
            <AdSlot placement="organisation" />
          </>
        )}
      </main>

      <Footer />
    </div>
  );
}
