"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import {
  fetchAdminCandidateDetail,
  type AdminCandidateDetail,
  type AdminCandidateJob,
} from "../services/admin.service";

const label = (key: string) => key.replace(/^is_/, "").replace(/_/g, " ");
const text = (v: unknown) =>
  v === null || v === undefined || v === "" ? "—" : typeof v === "boolean" ? (v ? "Yes" : "No") : String(v);

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-slate-200 pt-3">
      <h3 className="mb-2 text-xs font-bold text-[#102B55]">{title}</h3>
      {children}
    </section>
  );
}

function Fields({ data }: { data: Record<string, unknown> }) {
  return (
    <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {Object.entries(data).map(([k, v]) => (
        <div key={k}>
          <dt className="text-[10px] font-semibold capitalize text-slate-400">{label(k)}</dt>
          <dd className="break-words text-xs text-slate-700">{Array.isArray(v) ? v.join(", ") || "—" : text(v)}</dd>
        </div>
      ))}
    </dl>
  );
}

function Jobs({ jobs }: { jobs: AdminCandidateJob[] }) {
  if (jobs.length === 0) return <p className="text-xs text-slate-400">None</p>;
  return (
    <ul className="space-y-1 text-xs text-slate-700">
      {jobs.map((j) => (
        <li key={j.id}>
          {j.title} · {j.status}
          {j.last_date ? ` · last date ${j.last_date}` : ""}
          {j.score !== null ? ` · score ${j.score}` : ""}
        </li>
      ))}
    </ul>
  );
}

export function CandidateDetailModal({ candidateId, onClose }: { candidateId: string; onClose: () => void }) {
  const [detail, setDetail] = useState<AdminCandidateDetail | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetchAdminCandidateDetail(candidateId)
      .then((d) => active && setDetail(d))
      .catch((e) => active && setError(e instanceof Error ? e.message : "Failed to load profile."));
    return () => {
      active = false;
    };
  }, [candidateId]);

  return (
    <div role="dialog" aria-modal="true" aria-label="Candidate profile" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <div className="max-h-[85vh] w-full max-w-2xl space-y-3 overflow-y-auto rounded-2xl bg-white p-5 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#102B55]">{detail?.name ?? "Candidate profile"}</h2>
            <p className="text-xs text-slate-500">{detail?.email}</p>
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="rounded-full border border-slate-300 p-1.5">
            <X className="h-4 w-4" />
          </button>
        </div>
        {error && <p className="text-xs text-red-600">{error}</p>}
        {!detail && !error && <p className="text-xs text-slate-500">Loading…</p>}
        {detail && (
          <>
            <Section title="Basic and category"><Fields data={detail.basic} /></Section>
            <Section title="Education">
              <div className="space-y-2">{detail.educations.map((e, i) => <Fields key={i} data={e} />)}</div>
            </Section>
            <Section title="Experience">
              <div className="space-y-2">{detail.experiences.map((e, i) => <Fields key={i} data={e} />)}</div>
            </Section>
            <Section title="Skills and certifications">
              <Fields data={{ skills: detail.skills, certifications: detail.certifications }} />
            </Section>
            <Section title="Preferences"><Fields data={detail.preferences} /></Section>
            <Section title={`Matched jobs (${detail.matched_jobs.length})`}><Jobs jobs={detail.matched_jobs} /></Section>
            <Section title={`Saved jobs (${detail.saved_jobs.length})`}><Jobs jobs={detail.saved_jobs} /></Section>
          </>
        )}
      </div>
    </div>
  );
}
