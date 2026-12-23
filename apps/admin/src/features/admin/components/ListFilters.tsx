"use client";

import { useEffect, useState } from "react";
import {
  fetchAdminMasterItems,
  fetchAdminOrganisations,
  type AdminCandidateExtraFilters,
  type AdminJobExtraFilters,
} from "../services/admin.service";

type Option = { id: string; name: string };

const FIELD = "min-h-[42px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700";

function Select(props: { label: string; value?: string; options: Option[]; onChange: (v: string) => void }) {
  return (
    <select aria-label={props.label} value={props.value ?? ""} onChange={(e) => props.onChange(e.target.value)} className={FIELD}>
      <option value="">{props.label}</option>
      {props.options.map((o) => (
        <option key={o.id} value={o.id}>{o.name}</option>
      ))}
    </select>
  );
}

function DateInput(props: { label: string; value?: string; onChange: (v: string) => void }) {
  return (
    <label className="flex items-center gap-2 text-[11px] font-semibold text-slate-500">
      {props.label}
      <input type="date" value={props.value ?? ""} onChange={(e) => props.onChange(e.target.value)} className={FIELD} />
    </label>
  );
}

export function JobListFilters({ value, onChange }: { value: AdminJobExtraFilters; onChange: (v: AdminJobExtraFilters) => void }) {
  const [organisations, setOrganisations] = useState<Option[]>([]);
  const [types, setTypes] = useState<Option[]>([]);
  useEffect(() => {
    void fetchAdminOrganisations({ per_page: 100 }).then((r) => setOrganisations(r.items)).catch(() => {});
    void fetchAdminMasterItems("organisation-types").then((r) => setTypes(r.items)).catch(() => {});
  }, []);
  const set = (patch: AdminJobExtraFilters) => onChange({ ...value, ...patch });
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select label="All organisations" value={value.organisation_id} options={organisations} onChange={(v) => set({ organisation_id: v })} />
      <Select label="All organisation types" value={value.organisation_type_id} options={types} onChange={(v) => set({ organisation_type_id: v })} />
      <DateInput label="Last date from" value={value.last_date_from} onChange={(v) => set({ last_date_from: v })} />
      <DateInput label="to" value={value.last_date_to} onChange={(v) => set({ last_date_to: v })} />
    </div>
  );
}

export function CandidateListFilters({ value, onChange }: { value: AdminCandidateExtraFilters; onChange: (v: AdminCandidateExtraFilters) => void }) {
  const [states, setStates] = useState<Option[]>([]);
  const [degrees, setDegrees] = useState<Option[]>([]);
  useEffect(() => {
    void fetchAdminMasterItems("states").then((r) => setStates(r.items)).catch(() => {});
    void fetchAdminMasterItems("degrees").then((r) => setDegrees(r.items)).catch(() => {});
  }, []);
  const set = (patch: AdminCandidateExtraFilters) => onChange({ ...value, ...patch });
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select label="All states" value={value.state_id} options={states} onChange={(v) => set({ state_id: v })} />
      <Select label="All degrees" value={value.degree_id} options={degrees} onChange={(v) => set({ degree_id: v })} />
      <DateInput label="Signed up from" value={value.signup_from} onChange={(v) => set({ signup_from: v })} />
      <DateInput label="to" value={value.signup_to} onChange={(v) => set({ signup_to: v })} />
    </div>
  );
}
