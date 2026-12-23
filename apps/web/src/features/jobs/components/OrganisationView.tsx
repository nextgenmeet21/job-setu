"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AdSlot } from "@/components/common/AdSlot";

const API = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/[/]+$/, "");

type Organisation = {
  name: string;
  website: string | null;
  jobs: Array<{ id: string; title: string; slug: string; status: string; last_date: string | null }>;
};

export default function OrganisationView({ slug }: { slug: string }) {
  const [org, setOrg] = useState<Organisation | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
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
  }, [slug]);

  return (
    <main className="mx-auto min-h-dvh max-w-4xl space-y-4 px-4 py-8">
      <Link href="/jobs" className="text-sm font-bold text-[#0866F5]">
        All jobs
      </Link>
      {error && <p role="alert">{error}</p>}
      {!error && !org && <p className="text-sm text-slate-500">Loading organisation...</p>}
      {org && (
        <>
          <h1 className="text-2xl font-extrabold text-[#102B55]">{org.name}</h1>
          {org.website?.startsWith("http") && (
            <a href={org.website} target="_blank" rel="noopener noreferrer" className="text-sm text-[#0866F5]">
              Official website
            </a>
          )}
          {org.jobs.length === 0 && <p className="text-sm text-slate-600">No jobs yet.</p>}
          <ul className="space-y-3">
            {org.jobs.map((job) => (
              <li key={job.id} className="rounded-2xl border border-slate-200 bg-white p-4">
                <Link href={"/jobs/" + job.slug} className="font-bold text-[#102B55]">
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
  );
}
