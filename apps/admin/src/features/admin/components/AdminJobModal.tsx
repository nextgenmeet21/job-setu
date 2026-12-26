"use client";

import { useState, type FormEvent } from "react";
import { AlertCircle, Check, Loader2, X } from "lucide-react";
import type { MasterLookups } from "@/lib/api-client";
import {
  createAdminJob,
  updateAdminJob,
  type AdminJobDetail,
  type AdminJobSavePayload,
  type AdminOrganisationItem,
} from "@/features/admin/services/admin.service";
import { RichTextEditor } from "./RichTextEditor";

// Drops anything that is not a plain formatting tag from stored HTML before previewing it
function previewHtml(html: string) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc.querySelectorAll("script,style,iframe,object,embed,img,svg,form").forEach((n) => n.remove());
  doc.body.querySelectorAll("*").forEach((n) => {
    for (const attr of Array.from(n.attributes)) n.removeAttribute(attr.name);
  });
  return doc.body.innerHTML;
}
import { AuthApiError } from "@/lib/api-client";

const INPUT_CLASS =
  "min-h-[44px] w-full surface-sm px-3 py-2 text-sm font-medium text-[#0B192C] placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-4 focus:ring-[#2563EB]/10";

const LABEL_CLASS =
  "mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-[#0B192C]";

function ChipMultiSelect({
  label,
  items,
  selectedIds,
  onToggle,
}: {
  label: string;
  items: Array<{ id: string; name: string }>;
  selectedIds: string[];
  onToggle: (id: string) => void;
}) {
  return (
    <div>
      <span className={LABEL_CLASS}>{label}</span>
      <div className="flex max-h-36 flex-wrap gap-1.5 overflow-y-auto rounded-xl border border-slate-200 bg-[#F8FAFC]/60 p-2.5">
        {items.map((item) => {
          const active = selectedIds.includes(item.id);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onToggle(item.id)}
              className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-bold transition ${
                active
                  ? "border-[#2563EB] bg-[#2563EB] text-white"
                  : "border-slate-200 bg-white text-[#0B192C] hover:border-[#2563EB]/40"
              }`}
            >
              {active && <Check className="h-3 w-3" />}
              <span>{item.name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function AdminJobModal({
  initialJob,
  organisations,
  lookups,
  onClose,
  onSaved,
}: {
  initialJob: AdminJobDetail | null;
  organisations: AdminOrganisationItem[];
  lookups: MasterLookups;
  onClose: () => void;
  onSaved: (job: AdminJobDetail) => void;
}) {
  const isEditing = Boolean(initialJob);
  const defaultOrg = organisations.find((o) => o.is_active !== false);
  const initialOrg = initialJob
    ? organisations.find((o) => o.id === initialJob.organisation_id)
    : defaultOrg;

  const [title, setTitle] = useState(initialJob?.title ?? "");
  const [organisationId, setOrganisationId] = useState(
    initialJob?.organisation_id ?? defaultOrg?.id ?? "",
  );
  const [department, setDepartment] = useState(initialJob?.department ?? "");
  const [advtNo, setAdvtNo] = useState(initialJob?.advt_no ?? "");
  const [totalVacancies, setTotalVacancies] = useState(
    initialJob?.total_vacancies != null ? String(initialJob.total_vacancies) : "",
  );
  const [payScale, setPayScale] = useState(initialJob?.pay_scale ?? "");
  const [salaryMin, setSalaryMin] = useState(
    initialJob?.salary_min != null ? String(initialJob.salary_min) : "",
  );
  const [salaryMax, setSalaryMax] = useState(
    initialJob?.salary_max != null ? String(initialJob.salary_max) : "",
  );
  const [notificationDate, setNotificationDate] = useState(
    initialJob?.notification_date ?? "",
  );
  const [startDate, setStartDate] = useState(initialJob?.start_date ?? "");
  const [lastDate, setLastDate] = useState(initialJob?.last_date ?? "");
  const [feeLastDate, setFeeLastDate] = useState(
    initialJob?.fee_last_date ?? "",
  );
  const [examDateText, setExamDateText] = useState(
    initialJob?.exam_date_text ?? "",
  );
  const [feeText, setFeeText] = useState(initialJob?.fee_text ?? "");

  const [minAge, setMinAge] = useState(
    initialJob?.min_age != null ? String(initialJob.min_age) : "",
  );
  const [maxAge, setMaxAge] = useState(
    initialJob?.max_age != null ? String(initialJob.max_age) : "",
  );
  const [ageCutoffDate, setAgeCutoffDate] = useState(
    initialJob?.age_cutoff_date ?? "",
  );
  const [minPercent, setMinPercent] = useState(
    initialJob?.min_percent != null ? String(initialJob.min_percent) : "",
  );
  const [finalYearAllowed, setFinalYearAllowed] = useState(
    initialJob?.final_year_allowed ?? false,
  );
  const [minExperienceMonths, setMinExperienceMonths] = useState(
    initialJob?.min_experience_months != null
      ? String(initialJob.min_experience_months)
      : "",
  );

  const [degreeIds, setDegreeIds] = useState<string[]>(
    initialJob?.degree_ids ?? [],
  );
  const [specIds, setSpecIds] = useState<string[]>(
    initialJob?.specialisation_ids ?? [],
  );
  const [stateIds, setStateIds] = useState<string[]>(
    initialJob?.state_ids ?? [],
  );
  const [domicileStateIds, setDomicileStateIds] = useState<string[]>(
    initialJob?.domicile_state_ids ?? [],
  );
  const [roleIds, setRoleIds] = useState<string[]>(
    initialJob?.job_role_ids ?? [],
  );
  const [certIds, setCertIds] = useState<string[]>(
    initialJob?.certification_ids ?? [],
  );

  const [eligibilityHtml, setEligibilityHtml] = useState(
    initialJob?.eligibility_html ?? "",
  );
  const [selectionHtml, setSelectionHtml] = useState(
    initialJob?.selection_html ?? "",
  );
  const [howToApplyHtml, setHowToApplyHtml] = useState(
    initialJob?.how_to_apply_html ?? "",
  );
  const [notificationUrl, setNotificationUrl] = useState(
    initialJob?.notification_url ?? "",
  );
  const [applyUrl, setApplyUrl] = useState(initialJob?.apply_url ?? "");
  const [officialWebsite, setOfficialWebsite] = useState(
    initialJob?.official_website ?? initialOrg?.website ?? "",
  );

  const handleOrganisationChange = (nextOrgId: string) => {
    const prevOrg = organisations.find((o) => o.id === organisationId);
    const nextOrg = organisations.find((o) => o.id === nextOrgId);
    setOrganisationId(nextOrgId);

    const currentUrl = officialWebsite.trim();
    const prevOrgWebsite = (prevOrg?.website ?? "").trim();
    if (!currentUrl || currentUrl === prevOrgWebsite) {
      setOfficialWebsite((nextOrg?.website ?? "").trim());
    }
  };
  const [status, setStatus] = useState<
    "draft" | "published" | "expired" | "archived"
  >(initialJob?.status ?? "draft");
  const [isFeatured, setIsFeatured] = useState(
    initialJob?.is_featured ?? false,
  );

  const [posts, setPosts] = useState(initialJob?.posts ?? []);
  const [relaxations, setRelaxations] = useState<Record<string, string>>(
    Object.fromEntries(
      (initialJob?.age_relaxations ?? []).map((r) => [r.category_id, String(r.years)]),
    ),
  );
  const [metaTitle, setMetaTitle] = useState(initialJob?.meta_title ?? "");
  const [metaDescription, setMetaDescription] = useState(initialJob?.meta_description ?? "");
  const [showPreview, setShowPreview] = useState(false);
  const editPost = (index: number, change: { post_name?: string; vacancies?: number }) =>
    setPosts(posts.map((p, n) => (n === index ? { ...p, ...change } : p)));

  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggle = (
    id: string,
    list: string[],
    setter: (next: string[]) => void,
  ) => {
    if (list.includes(id)) setter(list.filter((item) => item !== id));
    else setter([...list, id]);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!title.trim() || !organisationId) {
      setError("Title and Organisation are required.");
      return;
    }

    if (posts.some((p) => p.post_name.trim() && !(p.vacancies >= 1))) {
      setError("Enter the number of vacancies for every post.");
      return;
    }

    const toIntOrNull = (val: string) =>
      val.trim() === "" ? null : Number.parseInt(val, 10);
    const toNumOrNull = (val: string) =>
      val.trim() === "" ? null : Number(val);

    const payload: AdminJobSavePayload = {
      title: title.trim(),
      organisation_id: organisationId,
      department: department.trim() || null,
      advt_no: advtNo.trim() || null,
      notification_date: notificationDate || null,
      total_vacancies: toIntOrNull(totalVacancies),
      pay_scale: payScale.trim() || null,
      salary_min: toIntOrNull(salaryMin),
      salary_max: toIntOrNull(salaryMax),
      start_date: startDate || null,
      last_date: lastDate || null,
      fee_last_date: feeLastDate || null,
      exam_date_text: examDateText.trim() || null,
      fee_text: feeText.trim() || null,
      min_age: toIntOrNull(minAge),
      max_age: toIntOrNull(maxAge),
      age_cutoff_date: ageCutoffDate || null,
      min_percent: toNumOrNull(minPercent),
      final_year_allowed: finalYearAllowed,
      min_experience_months: toIntOrNull(minExperienceMonths),
      eligibility_html: eligibilityHtml.trim() || null,
      selection_html: selectionHtml.trim() || null,
      how_to_apply_html: howToApplyHtml.trim() || null,
      notification_url: notificationUrl.trim() || null,
      apply_url: applyUrl.trim() || null,
      official_website: officialWebsite.trim() || null,
      meta_title: metaTitle.trim() || null,
      meta_description: metaDescription.trim() || null,
      posts: posts.filter((p) => p.post_name.trim()),
      age_relaxations: Object.entries(relaxations)
        .filter(([, years]) => years !== "")
        .map(([category_id, years]) => ({ category_id, years: Number(years) })),
      status,
      is_featured: isFeatured,
      degree_ids: degreeIds,
      specialisation_ids: specIds,
      state_ids: stateIds,
      domicile_state_ids: domicileStateIds,
      job_role_ids: roleIds,
      certification_ids: certIds,
    };

    setIsSaving(true);
    try {
      const saved = isEditing
        ? await updateAdminJob(initialJob!.id, payload)
        : await createAdminJob(payload);
      onSaved(saved);
    } catch (err) {
      if (err instanceof AuthApiError) {
        setError(err.fieldErrors[0]?.message || err.message);
      } else {
        setError("Failed to save job notification.");
      }
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-[#0B192C]/45 p-3 backdrop-blur-md sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={isEditing ? "Edit Government IT Job" : "Post Government IT Job"}
    >
      <div className="flex max-h-[92dvh] w-full max-w-5xl flex-col overflow-hidden rounded-[28px] modal-panel">
        <span aria-hidden="true" className="h-[3px] shrink-0 bg-gradient-to-r from-[#F97316] via-[#2563EB]/30 to-[#10B981]" />
        <div className="flex items-center justify-between border-b border-slate-200 bg-[#EFF6FF]/70 px-5 py-4 sm:px-7">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
              {isEditing ? "Edit Notification" : "New Recruitment Notification"}
            </p>
            <h2 className="font-display text-lg font-extrabold text-[#0B192C] sm:text-xl">
              {isEditing ? initialJob?.title : "Create Government IT Job"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="grid h-9 w-9 place-items-center rounded-full border border-slate-200 bg-white text-[#0B192C] hover:bg-slate-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col" noValidate>
          <div className="flex-1 overflow-y-auto p-5 sm:p-7">
          {error && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-xs font-semibold text-red-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-6">
            {/* Core Fields */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="job-title" className={LABEL_CLASS}>
                  Job Title *
                </label>
                <input
                  id="job-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Scientist/Engineer 'SC' (Computer Science)"
                  className={INPUT_CLASS}
                  required
                />
              </div>

              <div>
                <label htmlFor="job-org" className={LABEL_CLASS}>
                  Organisation *
                </label>
                <select
                  id="job-org"
                  value={organisationId}
                  onChange={(e) => handleOrganisationChange(e.target.value)}
                  className={INPUT_CLASS}
                  required
                >
                  <option value="">Select organisation</option>
                  {organisations
                    .filter((o) => o.is_active !== false || o.id === organisationId)
                    .map((org) => (
                    <option key={org.id} value={org.id}>
                      {org.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="job-dept" className={LABEL_CLASS}>
                  Department
                </label>
                <input
                  id="job-dept"
                  type="text"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="e.g., Department of Space"
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label htmlFor="job-advt" className={LABEL_CLASS}>
                  Advertisement Number
                </label>
                <input
                  id="job-advt"
                  type="text"
                  value={advtNo}
                  onChange={(e) => setAdvtNo(e.target.value)}
                  placeholder="e.g., ISRO:ICRB:01(EMC):2026"
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label htmlFor="job-vac" className={LABEL_CLASS}>
                  Total Vacancies
                </label>
                <input
                  id="job-vac"
                  type="number"
                  min={1}
                  value={totalVacancies}
                  onChange={(e) => setTotalVacancies(e.target.value)}
                  placeholder="e.g., 45"
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label htmlFor="job-pay" className={LABEL_CLASS}>
                  Pay Scale / Level
                </label>
                <input
                  id="job-pay"
                  type="text"
                  value={payScale}
                  onChange={(e) => setPayScale(e.target.value)}
                  placeholder="e.g., Pay Level 10 (56,100 - 1,77,500)"
                  className={INPUT_CLASS}
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="job-sal-min" className={LABEL_CLASS}>
                    Salary Min (₹)
                  </label>
                  <input
                    id="job-sal-min"
                    type="number"
                    min={0}
                    value={salaryMin}
                    onChange={(e) => setSalaryMin(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label htmlFor="job-sal-max" className={LABEL_CLASS}>
                    Salary Max (₹)
                  </label>
                  <input
                    id="job-sal-max"
                    type="number"
                    min={0}
                    value={salaryMax}
                    onChange={(e) => setSalaryMax(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
            </div>

            {/* Dates & Fee */}
            <div className="grid gap-4 rounded-2xl border border-slate-200 bg-[#F8FAFC]/75 p-4 sm:grid-cols-3">
              <div>
                <label htmlFor="job-notif-date" className={LABEL_CLASS}>
                  Notification Date
                </label>
                <input
                  id="job-notif-date"
                  type="date"
                  value={notificationDate}
                  onChange={(e) => setNotificationDate(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="job-start-date" className={LABEL_CLASS}>
                  Apply Start Date
                </label>
                <input
                  id="job-start-date"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="job-last-date" className={LABEL_CLASS}>
                  Last Date to Apply
                </label>
                <input
                  id="job-last-date"
                  type="date"
                  value={lastDate}
                  onChange={(e) => setLastDate(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="job-fee-date" className={LABEL_CLASS}>
                  Fee Last Date
                </label>
                <input
                  id="job-fee-date"
                  type="date"
                  value={feeLastDate}
                  onChange={(e) => setFeeLastDate(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="job-exam-text" className={LABEL_CLASS}>
                  Exam Date Text
                </label>
                <input
                  id="job-exam-text"
                  type="text"
                  value={examDateText}
                  onChange={(e) => setExamDateText(e.target.value)}
                  placeholder="To be announced"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="job-fee-text" className={LABEL_CLASS}>
                  Application Fee
                </label>
                <input
                  id="job-fee-text"
                  type="text"
                  value={feeText}
                  onChange={(e) => setFeeText(e.target.value)}
                  placeholder="Gen: ₹250 | SC/ST/Women: Nil"
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            {/* Structured Matching Rules */}
            <div className="space-y-4 rounded-2xl border border-[#2563EB]/15 bg-[#EFF6FF]/45 p-4">
              <p className="text-xs font-extrabold uppercase tracking-wide text-[#2563EB]">
                Structured Eligibility Rules (Used by Matching Engine)
              </p>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label htmlFor="job-min-age" className={LABEL_CLASS}>
                    Min Age
                  </label>
                  <input
                    id="job-min-age"
                    type="number"
                    min={14}
                    max={70}
                    value={minAge}
                    onChange={(e) => setMinAge(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label htmlFor="job-max-age" className={LABEL_CLASS}>
                    Max Age (General)
                  </label>
                  <input
                    id="job-max-age"
                    type="number"
                    min={14}
                    max={80}
                    value={maxAge}
                    onChange={(e) => setMaxAge(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label htmlFor="job-age-cutoff" className={LABEL_CLASS}>
                    Age Cutoff Date
                  </label>
                  <input
                    id="job-age-cutoff"
                    type="date"
                    value={ageCutoffDate}
                    onChange={(e) => setAgeCutoffDate(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label htmlFor="job-min-pct" className={LABEL_CLASS}>
                    Min Percentage (%)
                  </label>
                  <input
                    id="job-min-pct"
                    type="number"
                    step="0.1"
                    min={0}
                    max={100}
                    value={minPercent}
                    onChange={(e) => setMinPercent(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label htmlFor="job-min-exp" className={LABEL_CLASS}>
                    Min Experience (Months)
                  </label>
                  <input
                    id="job-min-exp"
                    type="number"
                    min={0}
                    value={minExperienceMonths}
                    onChange={(e) => setMinExperienceMonths(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div className="flex items-end pb-2">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-[#0B192C]">
                    <input
                      type="checkbox"
                      checked={finalYearAllowed}
                      onChange={(e) => setFinalYearAllowed(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-[#2563EB]"
                    />
                    <span>Final-Year Students Eligible</span>
                  </label>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <ChipMultiSelect
                  label="Allowed Degrees"
                  items={lookups.degrees}
                  selectedIds={degreeIds}
                  onToggle={(id) => toggle(id, degreeIds, setDegreeIds)}
                />
                <ChipMultiSelect
                  label="Allowed Specialisations"
                  items={lookups.specialisations}
                  selectedIds={specIds}
                  onToggle={(id) => toggle(id, specIds, setSpecIds)}
                />
                <ChipMultiSelect
                  label="IT Job Roles"
                  items={lookups.job_roles}
                  selectedIds={roleIds}
                  onToggle={(id) => toggle(id, roleIds, setRoleIds)}
                />
                <ChipMultiSelect
                  label="Required Certifications"
                  items={lookups.certifications}
                  selectedIds={certIds}
                  onToggle={(id) => toggle(id, certIds, setCertIds)}
                />
                <ChipMultiSelect
                  label="Job Posting States (Empty = All India)"
                  items={lookups.states}
                  selectedIds={stateIds}
                  onToggle={(id) => toggle(id, stateIds, setStateIds)}
                />
                <ChipMultiSelect
                  label="Required Domicile States (State-Only Jobs)"
                  items={lookups.states}
                  selectedIds={domicileStateIds}
                  onToggle={(id) =>
                    toggle(id, domicileStateIds, setDomicileStateIds)
                  }
                />
              </div>
            </div>

            {/* Descriptions & Official URLs */}
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="job-notif-url" className={LABEL_CLASS}>
                  Official Notification PDF URL
                </label>
                <input
                  id="job-notif-url"
                  type="url"
                  value={notificationUrl}
                  onChange={(e) => setNotificationUrl(e.target.value)}
                  placeholder="https://..."
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="job-apply-url" className={LABEL_CLASS}>
                  Official Apply Link
                </label>
                <input
                  id="job-apply-url"
                  type="url"
                  value={applyUrl}
                  onChange={(e) => setApplyUrl(e.target.value)}
                  placeholder="https://..."
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="job-web-url" className={LABEL_CLASS}>
                  Organisation Website
                </label>
                <input
                  id="job-web-url"
                  type="url"
                  value={officialWebsite}
                  onChange={(e) => setOfficialWebsite(e.target.value)}
                  placeholder="https://..."
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div className="space-y-4">
              <RichTextEditor label="Eligibility" value={eligibilityHtml} onChange={setEligibilityHtml} />
              <RichTextEditor label="Selection process" value={selectionHtml} onChange={setSelectionHtml} />
              <RichTextEditor label="How to apply" value={howToApplyHtml} onChange={setHowToApplyHtml} />
            </div>

            <fieldset className="space-y-2">
              <legend className={LABEL_CLASS}>Post-wise vacancies</legend>
              {posts.map((post, index) => (
                <div key={index} className="flex gap-2">
                  <input
                    aria-label="Post name"
                    placeholder="Post name"
                    maxLength={160}
                    value={post.post_name}
                    onChange={(e) => editPost(index, { post_name: e.target.value })}
                    className={INPUT_CLASS}
                  />
                  <input
                    aria-label="Vacancies"
                    placeholder="Vacancies"
                    type="number"
                    min={1}
                    value={post.vacancies || ""}
                    onChange={(e) => editPost(index, { vacancies: Number(e.target.value) })}
                    className={`${INPUT_CLASS} max-w-32`}
                  />
                  <button
                    type="button"
                    onClick={() => setPosts(posts.filter((_, n) => n !== index))}
                    className="text-xs font-bold text-red-700"
                  >
                    Remove
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => setPosts([...posts, { post_name: "", vacancies: 0, category_split: null }])}
                className="text-xs font-bold text-[#2563EB]"
              >
                Add post
              </button>
            </fieldset>

            <fieldset>
              <legend className={LABEL_CLASS}>Age relaxation for this job (years, blank = default)</legend>
              <div className="grid gap-3 sm:grid-cols-4">
                {lookups.categories.map((category) => (
                  <label key={category.id} className="text-xs font-semibold text-[#0B192C]">
                    {category.name}
                    <input
                      type="number"
                      min={0}
                      max={50}
                      value={relaxations[category.id] ?? ""}
                      onChange={(e) => setRelaxations({ ...relaxations, [category.id]: e.target.value })}
                      className={INPUT_CLASS}
                    />
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="grid gap-4">
              <label className={LABEL_CLASS}>
                SEO title
                <input maxLength={180} value={metaTitle} onChange={(e) => setMetaTitle(e.target.value)} className={INPUT_CLASS} />
              </label>
              <label className={LABEL_CLASS}>
                SEO description
                <textarea maxLength={320} rows={2} value={metaDescription} onChange={(e) => setMetaDescription(e.target.value)} className={INPUT_CLASS} />
              </label>
            </div>

            {showPreview && (
              <section aria-label="Preview" className="rounded-2xl border border-blue-200 bg-[#EFF6FF]/60 p-5">
                <h3 className="text-lg font-extrabold text-[#0B192C]">{title || "Untitled job"}</h3>
                <p className="text-sm text-slate-600">
                  {organisations.find((o) => o.id === organisationId)?.name}
                </p>
                <p className="mt-2 text-sm text-[#0B192C]">
                  Vacancies: {totalVacancies || "not set"}. Last date: {lastDate || "not set"}.
                </p>
                {posts.some((p) => p.post_name.trim()) && (
                  <ul className="mt-2 text-sm text-[#0B192C]">
                    {posts.filter((p) => p.post_name.trim()).map((p, n) => (
                      <li key={n}>{p.post_name}: {p.vacancies}</li>
                    ))}
                  </ul>
                )}
                {([
                  ["Eligibility", eligibilityHtml],
                  ["Selection process", selectionHtml],
                  ["How to apply", howToApplyHtml],
                ] as const).map(([heading, html]) =>
                  html ? (
                    <div key={heading} className="mt-3">
                      <h4 className="font-bold text-[#0B192C]">{heading}</h4>
                      {/* Editor output is safe; untouched plain text is shown as text */}
                      {/<\/?[a-z!][\s\S]*>/i.test(html) ? (
                        <div className="rich-text text-sm text-slate-700" dangerouslySetInnerHTML={{ __html: previewHtml(html) }} />
                      ) : (
                        <p className="whitespace-pre-line text-sm text-slate-700">{html}</p>
                      )}
                    </div>
                  ) : null,
                )}
              </section>
            )}

            {/* Publish Controls */}
          </div>
          </div>
          <div className="border-t border-slate-200/80 bg-white/80 px-5 py-3 sm:px-7">
            <div className="flex flex-wrap items-center justify-between gap-4 ">
              <div className="flex flex-wrap items-center gap-4">
                <div>
                  <label htmlFor="job-status" className={LABEL_CLASS}>
                    Publication Status
                  </label>
                  <select
                    id="job-status"
                    value={status}
                    onChange={(e) =>
                      setStatus(
                        e.target.value as
                          | "draft"
                          | "published"
                          | "expired"
                          | "archived",
                      )
                    }
                    className={INPUT_CLASS}
                  >
                    <option value="draft">Draft</option>
                    <option value="published">Published (Live)</option>
                    <option value="expired">Expired</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
                <label className="mt-4 inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-[#0B192C]">
                  <input
                    type="checkbox"
                    checked={isFeatured}
                    onChange={(e) => setIsFeatured(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-[#2563EB]"
                  />
                  <span>Feature this notification</span>
                </label>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  aria-pressed={showPreview}
                  onClick={() => setShowPreview(!showPreview)}
                  className="min-h-[44px] rounded-full border border-slate-300 bg-white px-5 text-sm font-bold text-[#0B192C] hover:bg-slate-50"
                >
                  {showPreview ? "Hide preview" : "Preview"}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] rounded-full border border-slate-300 bg-white px-5 text-sm font-bold text-[#0B192C] hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#0B192C] px-6 text-sm font-bold text-white shadow-sm hover:bg-[#2563EB] disabled:opacity-60"
                >
                  {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>{isEditing ? "Save Job Changes" : "Create Job"}</span>
                </button>
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
