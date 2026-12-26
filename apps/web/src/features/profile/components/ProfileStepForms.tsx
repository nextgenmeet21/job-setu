"use client";

import { useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import {
  AlertCircle,
  ArrowRight,
  Award,
  BriefcaseBusiness,
  Check,
  CheckCircle2,
  Download,
  FileText,
  GraduationCap,
  Loader2,
  MapPin,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  UploadCloud,
  User,
} from "lucide-react";
import { AuthApiError } from "@/features/auth/services/auth.service";
import {
  addEducation,
  addExperience,
  confirmExperienceStep,
  deleteEducation,
  deleteExperience,
  getResumeDownloadLink,
  saveBasicDetails,
  saveCategoryDetails,
  saveJobPreferences,
  saveSkillsAndCertifications,
  uploadCandidateResume,
  type EducationLevel,
  type HydratedCandidateProfile,
  type MasterLookups,
} from "@/features/profile/services/profile.service";

export const STEP_INPUT_CLASS =
  "min-h-[46px] w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-[#0B192C] placeholder:text-slate-400 transition focus:border-[#2563EB] focus:outline-none focus:ring-4 focus:ring-[#2563EB]/10";

export const STEP_LABEL_CLASS =
  "mb-1.5 block text-xs font-bold uppercase tracking-wide text-[#0B192C]";

export function getErrorMessage(error: unknown): string {
  if (error instanceof AuthApiError) {
    return error.fieldErrors[0]?.message || error.message;
  }
  if (error instanceof Error) {
    return error.message;
  }
  return "Something went wrong. Please try again.";
}

export function StepHeader({
  icon,
  badge,
  title,
  subtitle,
}: {
  icon: ReactNode;
  badge: string;
  title: string;
  subtitle: string;
}) {
  return (
    <div className="mb-6 border-b border-slate-100 pb-5">
      <div className="inline-flex items-center gap-2 rounded-full border border-[#2563EB]/15 bg-[#EFF6FF] px-3 py-1 text-xs font-bold text-[#2563EB]">
        {icon}
        <span>{badge}</span>
      </div>
      <h2 className="font-display mt-3 text-xl font-extrabold tracking-tight text-[#0B192C] sm:text-2xl">
        {title}
      </h2>
      <p className="mt-1 text-sm text-slate-600">{subtitle}</p>
    </div>
  );
}

export function FormAlert({
  error,
  success,
}: {
  error: string | null;
  success: string | null;
}) {
  if (!error && !success) return null;
  if (error) {
    return (
      <div
        role="alert"
        className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-xs font-semibold text-red-700 sm:text-sm"
      >
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{error}</span>
      </div>
    );
  }
  return (
    <div
      role="status"
      className="mb-5 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-xs font-semibold text-emerald-800 sm:text-sm"
    >
      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#047857]" aria-hidden="true" />
      <span>{success}</span>
    </div>
  );
}

export function PrimaryActionPill({
  label,
  loadingLabel,
  isLoading,
  disabled,
  type = "submit",
  onClick,
}: {
  label: string;
  loadingLabel: string;
  isLoading: boolean;
  disabled?: boolean;
  type?: "submit" | "button";
  onClick?: () => void;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={isLoading || disabled}
      className="group/btn inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full bg-[#2563EB] px-6 text-sm font-bold text-white shadow-[0_8px_20px_-6px_rgba(37,99,235,0.45)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#1D4ED8] hover:shadow-[0_12px_24px_-6px_rgba(37,99,235,0.5)] active:translate-y-0 active:scale-[0.98] disabled:translate-y-0 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 disabled:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2"
    >
      {isLoading ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          <span>{loadingLabel}</span>
        </>
      ) : (
        <>
          <span>{label}</span>
          <ArrowRight
            className="h-4 w-4 transition-transform duration-200 group-hover/btn:translate-x-0.5"
            strokeWidth={2.3}
            aria-hidden="true"
          />
        </>
      )}
    </button>
  );
}

interface StepFormProps {
  profile: HydratedCandidateProfile;
  lookups: MasterLookups;
  onUpdated: (updated: HydratedCandidateProfile) => void;
  mode?: "onboarding" | "edit";
  onNext?: () => void;
  onBack?: () => void;
}

// ============================================================================
// Step 1: Basic Details
// ============================================================================

export function BasicStepForm({
  profile,
  lookups,
  onUpdated,
  mode = "onboarding",
  onNext,
}: StepFormProps) {
  const [name, setName] = useState(profile.user.name ?? "");
  const [dob, setDob] = useState(profile.profile.dob ?? "");
  const [gender, setGender] = useState<"male" | "female" | "other">(
    profile.profile.gender ?? "male",
  );
  const [mobile, setMobile] = useState(profile.profile.mobile ?? "");
  const [domicileStateId, setDomicileStateId] = useState(
    profile.profile.domicile_state_id ?? "",
  );
  const [cityId, setCityId] = useState(profile.profile.city_id ?? "");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const filteredCities = lookups.cities.filter(
    (c) => c.state_id === domicileStateId,
  );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!name.trim() || !dob || !domicileStateId) {
      setError("Please fill in full name, date of birth, and domicile state.");
      return;
    }

    setIsSaving(true);
    try {
      const updated = await saveBasicDetails({
        name: name.trim(),
        dob,
        gender,
        mobile: mobile.trim() || null,
        domicile_state_id: domicileStateId,
        city_id: cityId || null,
      });
      onUpdated(updated);
      setSuccess("Basic details saved.");
      if (mode === "onboarding" && onNext) onNext();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      <StepHeader
        icon={<User className="h-3.5 w-3.5" />}
        badge="Step 1 of 7 • Required"
        title="Basic Candidate Details"
        subtitle="Used to verify age limits and state domicile eligibility on Government IT notifications."
      />
      <FormAlert error={error} success={mode === "edit" ? success : null} />

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="basic-name" className={STEP_LABEL_CLASS}>
            Full Name (as per 10th Certificate) *
          </label>
          <input
            id="basic-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Aarav Sharma"
            className={STEP_INPUT_CLASS}
            required
          />
        </div>

        <div>
          <label htmlFor="basic-dob" className={STEP_LABEL_CLASS}>
            Date of Birth *
          </label>
          <input
            id="basic-dob"
            type="date"
            value={dob}
            onChange={(e) => setDob(e.target.value)}
            max={new Date().toISOString().slice(0, 10)}
            className={STEP_INPUT_CLASS}
            required
          />
        </div>

        <div>
          <span className={STEP_LABEL_CLASS}>Gender *</span>
          <div className="grid grid-cols-3 gap-2">
            {(["male", "female", "other"] as const).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGender(g)}
                className={`min-h-[46px] rounded-xl border text-xs font-bold capitalize transition sm:text-sm ${
                  gender === g
                    ? "border-[#2563EB] bg-[#EFF6FF] text-[#2563EB] ring-2 ring-[#2563EB]/15"
                    : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                }`}
              >
                {g}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="basic-state" className={STEP_LABEL_CLASS}>
            Domicile State / UT *
          </label>
          <select
            id="basic-state"
            value={domicileStateId}
            onChange={(e) => {
              setDomicileStateId(e.target.value);
              setCityId("");
            }}
            className={STEP_INPUT_CLASS}
            required
          >
            <option value="">Select domicile state</option>
            {lookups.states.map((st) => (
              <option key={st.id} value={st.id}>
                {st.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="basic-city" className={STEP_LABEL_CLASS}>
            Current City (Optional)
          </label>
          <select
            id="basic-city"
            value={cityId}
            onChange={(e) => setCityId(e.target.value)}
            disabled={!domicileStateId || filteredCities.length === 0}
            className={`${STEP_INPUT_CLASS} disabled:bg-slate-50 disabled:text-slate-400`}
          >
            <option value="">
              {filteredCities.length > 0
                ? "Select city (optional)"
                : "No city filter for selected state"}
            </option>
            {filteredCities.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="basic-mobile" className={STEP_LABEL_CLASS}>
            Mobile Number (Optional)
          </label>
          <div className="flex items-center gap-2">
            <span className="inline-flex min-h-[46px] items-center rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-sm font-bold text-[#0B192C]">
              +91
            </span>
            <input
              id="basic-mobile"
              type="tel"
              inputMode="numeric"
              maxLength={10}
              value={mobile}
              onChange={(e) => setMobile(e.target.value.replace(/\D/g, "").slice(0, 10))}
              placeholder="10-digit mobile number"
              className={STEP_INPUT_CLASS}
            />
          </div>
        </div>
      </div>

      <div className="mt-7 flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 pt-5">
        <PrimaryActionPill
          label={mode === "onboarding" ? "Save & Continue" : "Save Basic Details"}
          loadingLabel="Saving..."
          isLoading={isSaving}
        />
      </div>
    </form>
  );
}

// ============================================================================
// Step 2: Category & Eligibility
// ============================================================================

export function CategoryStepForm({
  profile,
  lookups,
  onUpdated,
  mode = "onboarding",
  onNext,
  onBack,
}: StepFormProps) {
  const [categoryId, setCategoryId] = useState(profile.profile.category_id ?? "");
  const [isPwbd, setIsPwbd] = useState<boolean>(profile.profile.is_pwbd ?? false);
  const [pwbdType, setPwbdType] = useState(profile.profile.pwbd_type ?? "");
  const [isExServiceman, setIsExServiceman] = useState<boolean>(
    profile.profile.is_ex_serviceman ?? false,
  );
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!categoryId) {
      setError("Please select your reservation category.");
      return;
    }
    if (isPwbd && !pwbdType.trim()) {
      setError("Please specify your benchmark disability category.");
      return;
    }

    setIsSaving(true);
    try {
      const updated = await saveCategoryDetails({
        category_id: categoryId,
        is_pwbd: isPwbd,
        pwbd_type: isPwbd ? pwbdType.trim() : null,
        is_ex_serviceman: isExServiceman,
      });
      onUpdated(updated);
      setSuccess("Category and age-relaxation preferences saved.");
      if (mode === "onboarding" && onNext) onNext();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      <StepHeader
        icon={<ShieldCheck className="h-3.5 w-3.5" />}
        badge="Step 2 of 7 • Required"
        title="Category & Age Relaxation"
        subtitle="Helps calculate accurate upper-age relaxation and fee exemptions automatically."
      />
      <FormAlert error={error} success={mode === "edit" ? success : null} />

      <div className="space-y-5">
        <div>
          <span className={STEP_LABEL_CLASS}>Reservation Category *</span>
          <div className="grid gap-2.5 sm:grid-cols-3">
            {lookups.categories.map((cat) => {
              const selected = categoryId === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryId(cat.id)}
                  className={`flex min-h-[54px] items-center justify-between rounded-xl border px-4 py-3 text-left transition ${
                    selected
                      ? "border-[#2563EB] bg-[#EFF6FF] text-[#2563EB] ring-2 ring-[#2563EB]/15"
                      : "border-slate-200 bg-white text-[#0B192C] hover:border-slate-300"
                  }`}
                >
                  <div>
                    <p className="text-sm font-bold">{cat.name}</p>
                    <p className="text-[11px] font-semibold text-slate-500">{cat.code}</p>
                  </div>
                  {selected && <Check className="h-4 w-4 text-[#2563EB]" />}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC]/70 p-4">
            <p className="text-sm font-bold text-[#0B192C]">
              Person with Benchmark Disability (PwBD)?
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              Eligible for central/state PwBD upper-age relaxation.
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {[
                { val: false, label: "No" },
                { val: true, label: "Yes" },
              ].map((opt) => (
                <button
                  key={String(opt.val)}
                  type="button"
                  onClick={() => {
                    setIsPwbd(opt.val);
                    if (!opt.val) setPwbdType("");
                  }}
                  className={`min-h-[44px] rounded-xl border text-sm font-bold transition ${
                    isPwbd === opt.val
                      ? "border-[#2563EB] bg-white text-[#2563EB] shadow-xs"
                      : "border-slate-200 bg-white/60 text-slate-600"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {isPwbd && (
              <div className="mt-3">
                <label htmlFor="pwbd-type" className={STEP_LABEL_CLASS}>
                  Disability Type *
                </label>
                <input
                  id="pwbd-type"
                  type="text"
                  value={pwbdType}
                  onChange={(e) => setPwbdType(e.target.value)}
                  placeholder="e.g., OH / VI / HI"
                  className={STEP_INPUT_CLASS}
                />
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC]/70 p-4">
            <p className="text-sm font-bold text-[#0B192C]">Ex-Serviceman (ESM)?</p>
            <p className="mt-0.5 text-xs text-slate-500">
              Applies defence service age relaxation where applicable.
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {[
                { val: false, label: "No" },
                { val: true, label: "Yes" },
              ].map((opt) => (
                <button
                  key={String(opt.val)}
                  type="button"
                  onClick={() => setIsExServiceman(opt.val)}
                  className={`min-h-[44px] rounded-xl border text-sm font-bold transition ${
                    isExServiceman === opt.val
                      ? "border-[#2563EB] bg-white text-[#2563EB] shadow-xs"
                      : "border-slate-200 bg-white/60 text-slate-600"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="min-h-[46px] rounded-full border border-slate-200 bg-white px-5 text-sm font-bold text-[#0B192C] transition hover:bg-slate-50"
          >
            Back
          </button>
        ) : (
          <span />
        )}
        <PrimaryActionPill
          label={mode === "onboarding" ? "Save & Continue" : "Save Category Details"}
          loadingLabel="Saving..."
          isLoading={isSaving}
        />
      </div>
    </form>
  );
}

// ============================================================================
// Step 3: Education
// ============================================================================

const EDUCATION_LEVELS: EducationLevel[] = [
  "10th",
  "12th",
  "Diploma",
  "Graduation",
  "Post-graduation",
  "PhD",
];

export function EducationStepForm({
  profile,
  lookups,
  onUpdated,
  mode = "onboarding",
  onNext,
  onBack,
}: StepFormProps) {
  const [level, setLevel] = useState<EducationLevel>("Graduation");
  const [degreeId, setDegreeId] = useState("");
  const [specialisationId, setSpecialisationId] = useState("");
  const [institution, setInstitution] = useState("");
  const [passingYear, setPassingYear] = useState(String(new Date().getFullYear()));
  const [status, setStatus] = useState<"completed" | "final_year">("completed");
  const [scoreType, setScoreType] = useState<"percent" | "cgpa">("percent");
  const [score, setScore] = useState("");

  const [isSaving, setIsSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const degreeMap = new Map(lookups.degrees.map((d) => [d.id, d.name]));
  const specMap = new Map(lookups.specialisations.map((s) => [s.id, s.name]));

  const availableSpecs = lookups.specialisations.filter(
    (s) => !degreeId || !s.degree_id || s.degree_id === degreeId,
  );

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!institution.trim()) {
      setError("Please enter your university, college, or board name.");
      return;
    }

    setIsSaving(true);
    try {
      const updated = await addEducation({
        level,
        degree_id: degreeId || null,
        specialisation_id: specialisationId || null,
        institution: institution.trim(),
        passing_year: Number.parseInt(passingYear, 10),
        status,
        score_type: status === "completed" ? scoreType : null,
        score: status === "completed" && score !== "" ? Number(score) : null,
      });
      onUpdated(updated);
      setInstitution("");
      setScore("");
      setSuccess("Qualification added to your profile.");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    setError(null);
    try {
      const updated = await deleteEducation(id);
      onUpdated(updated);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div>
      <StepHeader
        icon={<GraduationCap className="h-3.5 w-3.5" />}
        badge="Step 3 of 7 • At least 1 Required"
        title="Education & Academic Qualifications"
        subtitle="Add your IT degrees, diplomas, or highest schooling so we match degree & percentage rules."
      />
      <FormAlert error={error} success={success} />

      {/* Existing Saved Qualifications */}
      {profile.educations.length > 0 && (
        <div className="mb-6 space-y-2.5">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Saved Qualifications ({profile.educations.length})
          </p>
          {profile.educations.map((ed) => (
            <div
              key={ed.id}
              className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-[#EFF6FF]/55 p-4"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-[#0B192C] px-2.5 py-0.5 text-[11px] font-bold text-white">
                    {ed.level}
                  </span>
                  {ed.degree_id && (
                    <span className="text-sm font-bold text-[#0B192C]">
                      {degreeMap.get(ed.degree_id) ?? "Degree"}
                    </span>
                  )}
                  {ed.specialisation_id && (
                    <span className="text-xs font-semibold text-[#2563EB]">
                      • {specMap.get(ed.specialisation_id)}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-sm font-medium text-slate-700">{ed.institution}</p>
                <p className="mt-1 text-xs font-semibold text-slate-500">
                  Passing Year: {ed.passing_year} •{" "}
                  {ed.status === "final_year"
                    ? "Final Year / Appearing"
                    : `${ed.score ?? "-"}${ed.score_type === "cgpa" ? " CGPA" : "%"}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleDelete(ed.id)}
                disabled={deletingId === ed.id}
                aria-label="Delete qualification"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
              >
                {deletingId === ed.id ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Trash2 className="h-4 w-4" />
                )}
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Add Qualification Form */}
      <form
        onSubmit={handleAdd}
        className="rounded-2xl border border-slate-200 bg-[#F8FAFC]/75 p-4 sm:p-5"
        noValidate
      >
        <p className="mb-4 text-sm font-bold text-[#0B192C]">
          {profile.educations.length > 0
            ? "Add Another Qualification"
            : "Add Your Primary Qualification"}
        </p>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="ed-level" className={STEP_LABEL_CLASS}>
              Education Level *
            </label>
            <select
              id="ed-level"
              value={level}
              onChange={(e) => setLevel(e.target.value as EducationLevel)}
              className={STEP_INPUT_CLASS}
            >
              {EDUCATION_LEVELS.map((lv) => (
                <option key={lv} value={lv}>
                  {lv}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="ed-degree" className={STEP_LABEL_CLASS}>
              Degree (if applicable)
            </label>
            <select
              id="ed-degree"
              value={degreeId}
              onChange={(e) => {
                setDegreeId(e.target.value);
                setSpecialisationId("");
              }}
              className={STEP_INPUT_CLASS}
            >
              <option value="">Select degree (optional for 10th/12th)</option>
              {lookups.degrees.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="ed-spec" className={STEP_LABEL_CLASS}>
              Specialisation / Branch
            </label>
            <select
              id="ed-spec"
              value={specialisationId}
              onChange={(e) => setSpecialisationId(e.target.value)}
              className={STEP_INPUT_CLASS}
            >
              <option value="">Select branch / stream (optional)</option>
              {availableSpecs.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="ed-year" className={STEP_LABEL_CLASS}>
              Passing Year *
            </label>
            <input
              id="ed-year"
              type="number"
              min={1965}
              max={new Date().getFullYear() + 5}
              value={passingYear}
              onChange={(e) => setPassingYear(e.target.value)}
              className={STEP_INPUT_CLASS}
              required
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="ed-inst" className={STEP_LABEL_CLASS}>
              University / Board / Institute Name *
            </label>
            <input
              id="ed-inst"
              type="text"
              value={institution}
              onChange={(e) => setInstitution(e.target.value)}
              placeholder="e.g., Gujarat Technological University"
              className={STEP_INPUT_CLASS}
              required
            />
          </div>

          <div>
            <span className={STEP_LABEL_CLASS}>Completion Status *</span>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: "completed", label: "Completed" },
                { id: "final_year", label: "Final Year" },
              ].map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setStatus(st.id as "completed" | "final_year")}
                  className={`min-h-[46px] rounded-xl border text-xs font-bold transition sm:text-sm ${
                    status === st.id
                      ? "border-[#2563EB] bg-white text-[#2563EB] ring-2 ring-[#2563EB]/15"
                      : "border-slate-200 bg-white text-slate-600"
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>

          {status === "completed" && (
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="ed-score-type" className={STEP_LABEL_CLASS}>
                  Scale *
                </label>
                <select
                  id="ed-score-type"
                  value={scoreType}
                  onChange={(e) => setScoreType(e.target.value as "percent" | "cgpa")}
                  className={STEP_INPUT_CLASS}
                >
                  <option value="percent">Percentage (%)</option>
                  <option value="cgpa">CGPA (10-pt)</option>
                </select>
              </div>
              <div>
                <label htmlFor="ed-score" className={STEP_LABEL_CLASS}>
                  Score *
                </label>
                <input
                  id="ed-score"
                  type="number"
                  step="0.01"
                  value={score}
                  onChange={(e) => setScore(e.target.value)}
                  placeholder={scoreType === "percent" ? "76.5" : "8.4"}
                  className={STEP_INPUT_CLASS}
                  required
                />
              </div>
            </div>
          )}
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#2563EB] bg-white px-5 text-sm font-bold text-[#2563EB] transition hover:bg-[#EFF6FF] disabled:opacity-60"
          >
            {isSaving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
            <span>Add Qualification</span>
          </button>
        </div>
      </form>

      <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="min-h-[46px] rounded-full border border-slate-200 bg-white px-5 text-sm font-bold text-[#0B192C] transition hover:bg-slate-50"
          >
            Back
          </button>
        ) : (
          <span />
        )}
        {mode === "onboarding" && onNext && (
          <PrimaryActionPill
            type="button"
            label="Save & Continue"
            loadingLabel="Saving..."
            isLoading={isSaving}
            onClick={() => {
              void (async () => {
                setError(null);
                setSuccess(null);

                if (institution.trim()) {
                  setIsSaving(true);
                  try {
                    const updated = await addEducation({
                      level,
                      degree_id: degreeId || null,
                      specialisation_id: specialisationId || null,
                      institution: institution.trim(),
                      passing_year: Number.parseInt(passingYear, 10),
                      status,
                      score_type: status === "completed" ? scoreType : null,
                      score:
                        status === "completed" && score !== "" ? Number(score) : null,
                    });
                    onUpdated(updated);
                    setInstitution("");
                    setScore("");
                    onNext();
                  } catch (err) {
                    setError(getErrorMessage(err));
                  } finally {
                    setIsSaving(false);
                  }
                  return;
                }

                if (profile.educations.length === 0) {
                  setError("Please add at least one qualification before continuing.");
                  return;
                }

                onNext();
              })();
            }}
          />
        )}
      </div>
    </div>
  );
}

// ============================================================================
// Step 4: Skills & Certifications (Optional)
// ============================================================================

export function SkillsStepForm({
  profile,
  lookups,
  onUpdated,
  mode = "onboarding",
  onNext,
  onBack,
}: StepFormProps) {
  const [skillIds, setSkillIds] = useState<string[]>(profile.skills.skill_ids);
  const [customSkills, setCustomSkills] = useState<string[]>(
    profile.skills.custom_skills,
  );
  const [customInput, setCustomInput] = useState("");
  const [certIds, setCertIds] = useState<string[]>(
    profile.skills.certification_ids,
  );
  const [typingEn, setTypingEn] = useState(
    profile.skills.typing_speed_en != null
      ? String(profile.skills.typing_speed_en)
      : "",
  );
  const [typingHi, setTypingHi] = useState(
    profile.skills.typing_speed_hi != null
      ? String(profile.skills.typing_speed_hi)
      : "",
  );

  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const toggleId = (id: string, list: string[], setter: (next: string[]) => void) => {
    if (list.includes(id)) {
      setter(list.filter((item) => item !== id));
    } else {
      setter([...list, id]);
    }
  };

  const addCustomSkill = () => {
    const trimmed = customInput.trim();
    if (!trimmed) return;
    if (!customSkills.includes(trimmed)) {
      setCustomSkills([...customSkills, trimmed]);
    }
    setCustomInput("");
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setIsSaving(true);
    try {
      const updated = await saveSkillsAndCertifications({
        skill_ids: skillIds,
        custom_skills: customSkills,
        certification_ids: certIds,
        typing_speed_en: typingEn ? Number.parseInt(typingEn, 10) : null,
        typing_speed_hi: typingHi ? Number.parseInt(typingHi, 10) : null,
      });
      onUpdated(updated);
      setSuccess("Skills and certifications saved.");
      if (mode === "onboarding" && onNext) onNext();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      <StepHeader
        icon={<Award className="h-3.5 w-3.5" />}
        badge="Step 4 of 7 • Optional"
        title="IT Skills & Certifications"
        subtitle="Boost your job recommendation score for Developer, Network, Cloud, and Data Entry roles."
      />
      <FormAlert error={error} success={mode === "edit" ? success : null} />

      <div className="space-y-6">
        <div>
          <span className={STEP_LABEL_CLASS}>Select IT Skills</span>
          <div className="flex flex-wrap gap-2">
            {lookups.skills.map((skill) => {
              const selected = skillIds.includes(skill.id);
              return (
                <button
                  key={skill.id}
                  type="button"
                  onClick={() => toggleId(skill.id, skillIds, setSkillIds)}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition ${
                    selected
                      ? "border-[#2563EB] bg-[#2563EB] text-white"
                      : "border-slate-200 bg-white text-[#0B192C] hover:border-[#2563EB]/40 hover:bg-[#EFF6FF]"
                  }`}
                >
                  {selected && <Check className="h-3.5 w-3.5" />}
                  <span>{skill.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label htmlFor="custom-skill" className={STEP_LABEL_CLASS}>
            Additional Custom Skills
          </label>
          <div className="flex gap-2">
            <input
              id="custom-skill"
              type="text"
              value={customInput}
              onChange={(e) => setCustomInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addCustomSkill();
                }
              }}
              placeholder="e.g., NIC e-Office, Kubernetes"
              className={STEP_INPUT_CLASS}
            />
            <button
              type="button"
              onClick={addCustomSkill}
              className="min-h-[46px] shrink-0 rounded-xl border border-[#2563EB] bg-[#EFF6FF] px-4 text-sm font-bold text-[#2563EB] transition hover:bg-[#2563EB] hover:text-white"
            >
              Add
            </button>
          </div>
          {customSkills.length > 0 && (
            <div className="mt-2.5 flex flex-wrap gap-2">
              {customSkills.map((cs) => (
                <span
                  key={cs}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#F97316]/30 bg-orange-50 px-3 py-1 text-xs font-bold text-[#0B192C]"
                >
                  {cs}
                  <button
                    type="button"
                    onClick={() =>
                      setCustomSkills(customSkills.filter((item) => item !== cs))
                    }
                    className="text-slate-500 hover:text-red-600"
                    aria-label={`Remove ${cs}`}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        <div>
          <span className={STEP_LABEL_CLASS}>Certifications (CCC, O Level, CCNA, AWS...)</span>
          <div className="flex flex-wrap gap-2">
            {lookups.certifications.map((cert) => {
              const selected = certIds.includes(cert.id);
              return (
                <button
                  key={cert.id}
                  type="button"
                  onClick={() => toggleId(cert.id, certIds, setCertIds)}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition ${
                    selected
                      ? "border-[#047857] bg-[#047857] text-white"
                      : "border-slate-200 bg-white text-[#0B192C] hover:border-[#10B981]/50"
                  }`}
                >
                  {selected && <Check className="h-3.5 w-3.5" />}
                  <span>{cert.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="typing-en" className={STEP_LABEL_CLASS}>
              English Typing Speed (WPM, optional)
            </label>
            <input
              id="typing-en"
              type="number"
              min={0}
              max={250}
              value={typingEn}
              onChange={(e) => setTypingEn(e.target.value)}
              placeholder="e.g., 35"
              className={STEP_INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="typing-hi" className={STEP_LABEL_CLASS}>
              Hindi Typing Speed (WPM, optional)
            </label>
            <input
              id="typing-hi"
              type="number"
              min={0}
              max={250}
              value={typingHi}
              onChange={(e) => setTypingHi(e.target.value)}
              placeholder="e.g., 30"
              className={STEP_INPUT_CLASS}
            />
          </div>
        </div>
      </div>

      <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="min-h-[46px] rounded-full border border-slate-200 bg-white px-5 text-sm font-bold text-[#0B192C] transition hover:bg-slate-50"
          >
            Back
          </button>
        ) : (
          <span />
        )}
        <div className="flex flex-wrap items-center gap-2.5">
          {mode === "onboarding" && onNext && (
            <button
              type="button"
              onClick={onNext}
              className="min-h-[46px] rounded-full border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 hover:text-[#0B192C]"
            >
              Skip
            </button>
          )}
          <PrimaryActionPill
            label={mode === "onboarding" ? "Save & Continue" : "Save Skills"}
            loadingLabel="Saving..."
            isLoading={isSaving}
          />
        </div>
      </div>
    </form>
  );
}

// ============================================================================
// Step 5: Work Experience (Optional)
// ============================================================================

export function ExperienceStepForm({
  profile,
  onUpdated,
  mode = "onboarding",
  onNext,
  onBack,
}: StepFormProps) {
  const [organisation, setOrganisation] = useState("");
  const [title, setTitle] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [isCurrent, setIsCurrent] = useState(false);

  const [isSaving, setIsSaving] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!organisation.trim() || !title.trim() || !from) {
      setError("Enter organisation, job title, and start date.");
      return;
    }

    setIsSaving(true);
    try {
      const updated = await addExperience({
        organisation: organisation.trim(),
        title: title.trim(),
        from,
        to: isCurrent ? null : to || null,
        is_current: isCurrent,
      });
      onUpdated(updated);
      setOrganisation("");
      setTitle("");
      setFrom("");
      setTo("");
      setIsCurrent(false);
      setSuccess("Work experience added.");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    setError(null);
    try {
      const updated = await deleteExperience(id);
      onUpdated(updated);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setDeletingId(null);
    }
  };

  const handleContinue = async (skipNewEntry = false) => {
    setError(null);
    setSuccess(null);

    const hasDraftEntry =
      !skipNewEntry && Boolean(organisation.trim() || title.trim() || from);

    if (hasDraftEntry && (!organisation.trim() || !title.trim() || !from)) {
      setError("Enter organisation, job title, and start date, or click Skip.");
      return;
    }

    setIsConfirming(true);
    try {
      let updated: HydratedCandidateProfile | null = null;
      if (hasDraftEntry) {
        updated = await addExperience({
          organisation: organisation.trim(),
          title: title.trim(),
          from,
          to: isCurrent ? null : to || null,
          is_current: isCurrent,
        });
        setOrganisation("");
        setTitle("");
        setFrom("");
        setTo("");
        setIsCurrent(false);
      }
      updated = await confirmExperienceStep();
      onUpdated(updated);
      if (onNext) onNext();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsConfirming(false);
    }
  };

  return (
    <div>
      <StepHeader
        icon={<BriefcaseBusiness className="h-3.5 w-3.5" />}
        badge="Step 5 of 7 • Optional"
        title="Work Experience"
        subtitle="Add relevant IT roles for notifications that require post-qualification experience, or continue as a fresher."
      />
      <FormAlert error={error} success={success} />

      {profile.experiences.length > 0 && (
        <div className="mb-6 space-y-2.5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Experience Entries ({profile.experiences.length})
            </p>
            <span className="rounded-full bg-[#EFF6FF] px-3 py-0.5 text-xs font-bold text-[#2563EB]">
              Total: {profile.profile.total_experience_months} months
            </span>
          </div>
          {profile.experiences.map((exp) => (
            <div
              key={exp.id}
              className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-[#EFF6FF]/55 p-4"
            >
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#0B192C]">{exp.title}</p>
                <p className="text-sm font-medium text-slate-700">{exp.organisation}</p>
                <p className="mt-1 text-xs font-semibold text-slate-500">
                  {exp.from} — {exp.is_current ? "Present" : exp.to}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleDelete(exp.id)}
                disabled={deletingId === exp.id}
                aria-label="Delete experience"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
              >
                {deletingId === exp.id ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Trash2 className="h-4 w-4" />
                )}
              </button>
            </div>
          ))}
        </div>
      )}

      <form
        onSubmit={handleAdd}
        className="rounded-2xl border border-slate-200 bg-[#F8FAFC]/75 p-4 sm:p-5"
        noValidate
      >
        <p className="mb-4 text-sm font-bold text-[#0B192C]">Add Work Experience</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="exp-org" className={STEP_LABEL_CLASS}>
              Organisation / Company *
            </label>
            <input
              id="exp-org"
              type="text"
              value={organisation}
              onChange={(e) => setOrganisation(e.target.value)}
              placeholder="e.g., NIC / TCS / PSU Project"
              className={STEP_INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="exp-title" className={STEP_LABEL_CLASS}>
              Job Title / Designation *
            </label>
            <input
              id="exp-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Software Engineer"
              className={STEP_INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="exp-from" className={STEP_LABEL_CLASS}>
              Start Date *
            </label>
            <input
              id="exp-from"
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              max={new Date().toISOString().slice(0, 10)}
              className={STEP_INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="exp-to" className={STEP_LABEL_CLASS}>
              End Date {isCurrent ? "(Currently working)" : "*"}
            </label>
            <input
              id="exp-to"
              type="date"
              value={to}
              disabled={isCurrent}
              onChange={(e) => setTo(e.target.value)}
              className={`${STEP_INPUT_CLASS} disabled:bg-slate-100`}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm font-semibold text-[#0B192C]">
              <input
                type="checkbox"
                checked={isCurrent}
                onChange={(e) => {
                  setIsCurrent(e.target.checked);
                  if (e.target.checked) setTo("");
                }}
                className="h-4 w-4 rounded border-slate-300 text-[#2563EB]"
              />
              <span>I currently work here</span>
            </label>
          </div>
        </div>
        <div className="mt-4 flex justify-end">
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#2563EB] bg-white px-5 text-sm font-bold text-[#2563EB] transition hover:bg-[#EFF6FF] disabled:opacity-60"
          >
            {isSaving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
            <span>Add Experience</span>
          </button>
        </div>
      </form>

      <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="min-h-[46px] rounded-full border border-slate-200 bg-white px-5 text-sm font-bold text-[#0B192C] transition hover:bg-slate-50"
          >
            Back
          </button>
        ) : (
          <span />
        )}
        {mode === "onboarding" && onNext && (
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={isConfirming || isSaving}
              onClick={() => void handleContinue(true)}
              className="min-h-[46px] rounded-full border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 hover:text-[#0B192C] disabled:opacity-60"
            >
              Skip
            </button>
            <PrimaryActionPill
              type="button"
              label="Save & Continue"
              loadingLabel="Saving..."
              isLoading={isConfirming}
              disabled={isSaving}
              onClick={() => void handleContinue(false)}
            />
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// Step 6: Job Preferences
// ============================================================================

export function PreferencesStepForm({
  profile,
  lookups,
  onUpdated,
  mode = "onboarding",
  onNext,
  onBack,
}: StepFormProps) {
  const [openToAllIndia, setOpenToAllIndia] = useState(
    profile.preferences.open_to_all_india,
  );
  const [stateIds, setStateIds] = useState<string[]>(profile.preferences.state_ids);
  const [orgTypeIds, setOrgTypeIds] = useState<string[]>(
    profile.preferences.org_type_ids,
  );
  const [jobRoleIds, setJobRoleIds] = useState<string[]>(
    profile.preferences.job_role_ids,
  );

  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const toggleId = (id: string, list: string[], setter: (next: string[]) => void) => {
    if (list.includes(id)) setter(list.filter((item) => item !== id));
    else setter([...list, id]);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (orgTypeIds.length === 0) {
      setError("Select at least one preferred Government organisation sector.");
      return;
    }
    if (jobRoleIds.length === 0) {
      setError("Select at least one preferred IT job role.");
      return;
    }
    if (!openToAllIndia && stateIds.length === 0) {
      setError("Select at least one preferred state or enable All-India postings.");
      return;
    }

    setIsSaving(true);
    try {
      const updated = await saveJobPreferences({
        open_to_all_india: openToAllIndia,
        state_ids: stateIds,
        org_type_ids: orgTypeIds,
        job_role_ids: jobRoleIds,
      });
      onUpdated(updated);
      setSuccess("Job preferences updated.");
      if (mode === "onboarding" && onNext) onNext();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      <StepHeader
        icon={<MapPin className="h-3.5 w-3.5" />}
        badge="Step 6 of 7 • Required"
        title="Job Preferences & Locations"
        subtitle="Tell us which sectors, IT roles, and posting locations to prioritize for your recommendations."
      />
      <FormAlert error={error} success={mode === "edit" ? success : null} />

      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#2563EB]/20 bg-[#EFF6FF]/75 p-4">
          <div>
            <p className="text-sm font-bold text-[#0B192C]">
              Open to All-India Postings?
            </p>
            <p className="text-xs text-slate-600">
              Recommended if you want Central Govt & PSU IT notifications across India.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={openToAllIndia}
            onClick={() => setOpenToAllIndia((prev) => !prev)}
            className={`inline-flex min-h-[42px] items-center gap-2 rounded-full px-4 text-xs font-bold transition ${
              openToAllIndia
                ? "bg-[#047857] text-white"
                : "border border-slate-200 bg-white text-slate-600"
            }`}
          >
            <span>{openToAllIndia ? "All-India Enabled" : "Specific States Only"}</span>
          </button>
        </div>

        <div>
          <span className={STEP_LABEL_CLASS}>Preferred Organisation Sectors *</span>
          <div className="flex flex-wrap gap-2">
            {lookups.organisation_types.map((ot) => {
              const selected = orgTypeIds.includes(ot.id);
              return (
                <button
                  key={ot.id}
                  type="button"
                  onClick={() => toggleId(ot.id, orgTypeIds, setOrgTypeIds)}
                  className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold transition sm:text-sm ${
                    selected
                      ? "border-[#2563EB] bg-[#2563EB] text-white"
                      : "border-slate-200 bg-white text-[#0B192C] hover:bg-[#EFF6FF]"
                  }`}
                >
                  {selected && <Check className="h-3.5 w-3.5" />}
                  <span>{ot.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <span className={STEP_LABEL_CLASS}>Preferred IT Job Roles *</span>
          <div className="flex flex-wrap gap-2">
            {lookups.job_roles.map((role) => {
              const selected = jobRoleIds.includes(role.id);
              return (
                <button
                  key={role.id}
                  type="button"
                  onClick={() => toggleId(role.id, jobRoleIds, setJobRoleIds)}
                  className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold transition sm:text-sm ${
                    selected
                      ? "border-[#0B192C] bg-[#0B192C] text-white"
                      : "border-slate-200 bg-white text-[#0B192C] hover:bg-[#EFF6FF]"
                  }`}
                >
                  {selected && <Check className="h-3.5 w-3.5" />}
                  <span>{role.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <span className={STEP_LABEL_CLASS}>
            Preferred Posting States {openToAllIndia ? "(Optional extra priority)" : "*"}
          </span>
          <div className="grid max-h-[210px] grid-cols-2 gap-2 overflow-y-auto rounded-2xl border border-slate-200 bg-[#F8FAFC]/60 p-3 sm:grid-cols-3">
            {lookups.states.map((st) => {
              const selected = stateIds.includes(st.id);
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => toggleId(st.id, stateIds, setStateIds)}
                  className={`flex min-h-[38px] items-center justify-between rounded-lg border px-2.5 text-left text-xs font-bold transition ${
                    selected
                      ? "border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]"
                      : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                  }`}
                >
                  <span className="truncate">{st.name}</span>
                  {selected && <Check className="h-3.5 w-3.5 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="min-h-[46px] rounded-full border border-slate-200 bg-white px-5 text-sm font-bold text-[#0B192C] transition hover:bg-slate-50"
          >
            Back
          </button>
        ) : (
          <span />
        )}
        <PrimaryActionPill
          label={mode === "onboarding" ? "Save & Continue" : "Save Preferences"}
          loadingLabel="Saving..."
          isLoading={isSaving}
        />
      </div>
    </form>
  );
}

// ============================================================================
// Step 7: Resume Upload (+ Onboarding Complete Action)
// ============================================================================

export function ResumeStepForm({
  profile,
  onUpdated,
  mode = "onboarding",
  onBack,
  onFinishOnboarding,
  isFinishing,
}: Omit<StepFormProps, "lookups"> & {
  onFinishOnboarding?: () => void;
  isFinishing?: boolean;
}) {
  const [isUploading, setIsUploading] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setError(null);
    setSuccess(null);

    if (file.size > 5 * 1024 * 1024) {
      setError("Resume file size cannot exceed 5 MB.");
      return;
    }

    setIsUploading(true);
    try {
      const updated = await uploadCandidateResume(file);
      onUpdated(updated);
      setSuccess(`Uploaded "${file.name}" successfully.`);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsUploading(false);
    }
  };

  const handleDownload = async () => {
    setIsDownloading(true);
    setError(null);
    try {
      const link = await getResumeDownloadLink();
      window.open(link.download_url, "_blank", "noopener,noreferrer");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsDownloading(false);
    }
  };

  const missingSteps = profile.completion.missing_required_steps;

  return (
    <div>
      <StepHeader
        icon={<FileText className="h-3.5 w-3.5" />}
        badge={mode === "onboarding" ? "Step 7 of 7 • Required" : "Resume Vault"}
        title="Resume Upload & Final Review"
        subtitle="Upload your latest resume (PDF, DOC, or DOCX, max 5 MB). Stored privately for your Job Setu profile."
      />
      <FormAlert error={error} success={success} />

      {profile.resume && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white text-[#047857] shadow-xs">
              <FileText className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-[#0B192C]">
                {profile.resume.original_name}
              </p>
              <p className="text-xs font-semibold text-emerald-800">
                {(profile.resume.size / 1024).toFixed(1)} KB • Verified & Stored Privately
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleDownload()}
            disabled={isDownloading}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-emerald-300 bg-white px-4 text-xs font-bold text-[#0B192C] transition hover:bg-emerald-100/60"
          >
            {isDownloading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            <span>Download</span>
          </button>
        </div>
      )}

      <label
        htmlFor="resume-upload-input"
        className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#2563EB]/35 bg-[#EFF6FF]/60 px-6 py-9 text-center transition hover:border-[#2563EB] hover:bg-[#EFF6FF]"
      >
        <div className="grid h-14 w-14 place-items-center rounded-2xl bg-[#0B192C] text-white shadow-sm">
          {isUploading ? (
            <Loader2 className="h-6 w-6 animate-spin" />
          ) : (
            <UploadCloud className="h-6 w-6 text-[#C2410C]" />
          )}
        </div>
        <p className="mt-4 text-sm font-bold text-[#0B192C] sm:text-base">
          {isUploading
            ? "Uploading your resume securely..."
            : profile.resume
              ? "Click to replace your resume"
              : "Click to upload your resume"}
        </p>
        <p className="mt-1 text-xs font-medium text-slate-500">
          PDF, DOC, or DOCX up to 5 MB
        </p>
        <input
          id="resume-upload-input"
          type="file"
          accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          onChange={(e) => void handleFileChange(e)}
          disabled={isUploading}
          className="sr-only"
        />
      </label>

      {mode === "onboarding" && (
        <div className="mt-6 rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="flex items-center gap-2 text-sm font-bold text-[#0B192C]">
              <Sparkles className="h-4 w-4 text-[#C2410C]" />
              <span>Onboarding Readiness Check</span>
            </p>
            <span className="text-xs font-extrabold text-[#2563EB]">
              {profile.completion.percent}% Complete
            </span>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
            {(
              [
                ["basic", "Basic"],
                ["category", "Category"],
                ["education", "Education"],
                ["preferences", "Preferences"],
                ["resume", "Resume"],
              ] as const
            ).map(([key, label]) => {
              const done = profile.completion.required_steps_done[key];
              return (
                <div
                  key={key}
                  className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-bold ${
                    done
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-amber-200 bg-amber-50 text-amber-800"
                  }`}
                >
                  {done ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#047857]" />
                  ) : (
                    <AlertCircle className="h-3.5 w-3.5 shrink-0 text-[#C2410C]" />
                  )}
                  <span className="truncate">{label}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="min-h-[46px] rounded-full border border-slate-200 bg-white px-5 text-sm font-bold text-[#0B192C] transition hover:bg-slate-50"
          >
            Back
          </button>
        ) : (
          <span />
        )}

        {mode === "onboarding" && onFinishOnboarding && (
          <PrimaryActionPill
            type="button"
            label="Save & Continue"
            loadingLabel="Opening Dashboard..."
            isLoading={Boolean(isFinishing)}
            disabled={missingSteps.length > 0 || isUploading}
            onClick={onFinishOnboarding}
          />
        )}
      </div>
    </div>
  );
}
