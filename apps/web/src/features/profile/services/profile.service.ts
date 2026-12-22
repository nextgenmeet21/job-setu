import {
  getAuthApiBaseUrl,
  AuthApiError,
  invalidateAuthSessionCache,
  parseAuthErrorResponse,
} from "@/features/auth/services/auth.service";

export interface LookupState {
  id: string;
  name: string;
  slug: string;
  code: string | null;
}

export interface LookupCity {
  id: string;
  name: string;
  state_id: string;
}

export interface LookupCategory {
  id: string;
  name: string;
  code: string;
}

export interface LookupQualificationLevel {
  id: string;
  name: string;
  sort_order: number;
}

export interface LookupDegree {
  id: string;
  name: string;
  slug: string;
  qualification_level_id: string | null;
}

export interface LookupSpecialisation {
  id: string;
  name: string;
  degree_id: string | null;
}

export interface LookupJobRole {
  id: string;
  name: string;
  slug: string;
}

export interface LookupSkill {
  id: string;
  name: string;
  slug: string;
}

export interface LookupCertification {
  id: string;
  name: string;
  issuing_authority: string | null;
}

export interface LookupOrganisationType {
  id: string;
  name: string;
  slug: string;
}

export interface MasterLookups {
  states: LookupState[];
  cities: LookupCity[];
  categories: LookupCategory[];
  qualification_levels: LookupQualificationLevel[];
  degrees: LookupDegree[];
  specialisations: LookupSpecialisation[];
  job_roles: LookupJobRole[];
  skills: LookupSkill[];
  certifications: LookupCertification[];
  organisation_types: LookupOrganisationType[];
}

export type EducationLevel =
  | "10th"
  | "12th"
  | "Diploma"
  | "Graduation"
  | "Post-graduation"
  | "PhD";

export type RequiredOnboardingStepKey =
  | "basic"
  | "category"
  | "education"
  | "preferences"
  | "resume";

export interface CandidateEducationItem {
  id: string;
  level: EducationLevel;
  degree_id: string | null;
  specialisation_id: string | null;
  institution: string;
  passing_year: number;
  score: number | null;
  score_type: "percent" | "cgpa" | null;
  status: "completed" | "final_year";
}

export interface CandidateExperienceItem {
  id: string;
  organisation: string;
  title: string;
  from: string;
  to: string | null;
  is_current: boolean;
}

export interface HydratedCandidateProfile {
  user: {
    id: string;
    name: string | null;
    email: string;
    email_verified_at: string | null;
    avatar: string | null;
    onboarding_step: number;
    onboarding_completed_at: string | null;
    onboarding_completed: boolean;
    status: string;
    last_login_at: string | null;
  };
  profile: {
    dob: string | null;
    gender: "male" | "female" | "other" | null;
    mobile: string | null;
    domicile_state_id: string | null;
    city_id: string | null;
    category_id: string | null;
    is_pwbd: boolean | null;
    pwbd_type: string | null;
    is_ex_serviceman: boolean | null;
    total_experience_months: number;
    open_to_all_india: boolean;
    typing_speed_en: number | null;
    typing_speed_hi: number | null;
    completion_percent: number;
  };
  educations: CandidateEducationItem[];
  skills: {
    skill_ids: string[];
    custom_skills: string[];
    certification_ids: string[];
    typing_speed_en: number | null;
    typing_speed_hi: number | null;
  };
  experiences: CandidateExperienceItem[];
  preferences: {
    state_ids: string[];
    org_type_ids: string[];
    job_role_ids: string[];
    open_to_all_india: boolean;
  };
  resume: {
    id: string;
    original_name: string;
    mime: string;
    size: number;
    updated_at: string | null;
  } | null;
  completion: {
    percent: number;
    required_steps_done: Record<RequiredOnboardingStepKey, boolean>;
    missing_required_steps: RequiredOnboardingStepKey[];
  };
}

function getRequiredApiBase(): string {
  const baseUrl = getAuthApiBaseUrl();
  if (!baseUrl) {
    throw new AuthApiError(
      "API URL is not configured (NEXT_PUBLIC_API_URL).",
      0,
      { code: "API_UNCONFIGURED" },
    );
  }
  return baseUrl;
}

async function apiJson<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const baseUrl = getRequiredApiBase();
  const res = await fetch(`${baseUrl}${path}`, {
    credentials: "include",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...(options.headers ?? {}),
    },
    ...options,
  });

  if (!res.ok) {
    throw await parseAuthErrorResponse(res);
  }

  const body = (await res.json()) as { data?: T };
  if (body?.data === undefined) {
    throw new AuthApiError("Invalid response payload from server.", res.status);
  }
  return body.data;
}

let inFlightLookupsPromise: Promise<MasterLookups> | null = null;
let cachedLookups: { data: MasterLookups; expiresAt: number } | null = null;
const LOOKUPS_TTL_MS = 5 * 60_000;

let inFlightProfilePromise: Promise<HydratedCandidateProfile> | null = null;
let cachedProfile: { data: HydratedCandidateProfile; expiresAt: number } | null =
  null;
const PROFILE_TTL_MS = 20_000;

function updateProfileCache(data: HydratedCandidateProfile): HydratedCandidateProfile {
  cachedProfile = { data, expiresAt: Date.now() + PROFILE_TTL_MS };
  invalidateAuthSessionCache();
  return data;
}

export function clearCandidateProfileCache(): void {
  inFlightProfilePromise = null;
  cachedProfile = null;
}

export async function fetchLookups(): Promise<MasterLookups> {
  const now = Date.now();
  if (cachedLookups && cachedLookups.expiresAt > now) {
    return cachedLookups.data;
  }
  if (inFlightLookupsPromise) {
    return inFlightLookupsPromise;
  }

  inFlightLookupsPromise = apiJson<MasterLookups>("/api/v1/lookups", {
    method: "GET",
  })
    .then((data) => {
      cachedLookups = { data, expiresAt: Date.now() + LOOKUPS_TTL_MS };
      return data;
    })
    .finally(() => {
      inFlightLookupsPromise = null;
    });

  return inFlightLookupsPromise;
}

export async function fetchCandidateProfile(): Promise<HydratedCandidateProfile> {
  const now = Date.now();
  if (cachedProfile && cachedProfile.expiresAt > now) {
    return cachedProfile.data;
  }
  if (inFlightProfilePromise) {
    return inFlightProfilePromise;
  }

  inFlightProfilePromise = apiJson<HydratedCandidateProfile>("/api/v1/profile", {
    method: "GET",
  })
    .then((data) => {
      cachedProfile = { data, expiresAt: Date.now() + PROFILE_TTL_MS };
      return data;
    })
    .finally(() => {
      inFlightProfilePromise = null;
    });

  return inFlightProfilePromise;
}

export async function saveBasicDetails(payload: {
  name: string;
  dob: string;
  gender: "male" | "female" | "other";
  mobile: string | null;
  domicile_state_id: string;
  city_id: string | null;
}): Promise<HydratedCandidateProfile> {
  return updateProfileCache(
    await apiJson<HydratedCandidateProfile>("/api/v1/profile/basic", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  );
}

export async function saveCategoryDetails(payload: {
  category_id: string;
  is_pwbd: boolean;
  pwbd_type: string | null;
  is_ex_serviceman: boolean;
}): Promise<HydratedCandidateProfile> {
  return updateProfileCache(
    await apiJson<HydratedCandidateProfile>("/api/v1/profile/category", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  );
}

export async function addEducation(payload: {
  level: EducationLevel;
  degree_id: string | null;
  specialisation_id: string | null;
  institution: string;
  passing_year: number;
  status: "completed" | "final_year";
  score: number | null;
  score_type: "percent" | "cgpa" | null;
}): Promise<HydratedCandidateProfile> {
  return updateProfileCache(
    await apiJson<HydratedCandidateProfile>("/api/v1/profile/educations", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  );
}

export async function updateEducation(
  id: string,
  payload: {
    level: EducationLevel;
    degree_id: string | null;
    specialisation_id: string | null;
    institution: string;
    passing_year: number;
    status: "completed" | "final_year";
    score: number | null;
    score_type: "percent" | "cgpa" | null;
  },
): Promise<HydratedCandidateProfile> {
  return updateProfileCache(
    await apiJson<HydratedCandidateProfile>(`/api/v1/profile/educations/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  );
}

export async function deleteEducation(id: string): Promise<HydratedCandidateProfile> {
  return updateProfileCache(
    await apiJson<HydratedCandidateProfile>(`/api/v1/profile/educations/${id}`, {
      method: "DELETE",
    }),
  );
}

export async function saveSkillsAndCertifications(payload: {
  skill_ids: string[];
  custom_skills: string[];
  certification_ids: string[];
  typing_speed_en: number | null;
  typing_speed_hi: number | null;
}): Promise<HydratedCandidateProfile> {
  return updateProfileCache(
    await apiJson<HydratedCandidateProfile>("/api/v1/profile/skills", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  );
}

export async function addExperience(payload: {
  organisation: string;
  title: string;
  from: string;
  to: string | null;
  is_current: boolean;
}): Promise<HydratedCandidateProfile> {
  return updateProfileCache(
    await apiJson<HydratedCandidateProfile>("/api/v1/profile/experiences", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  );
}

export async function deleteExperience(id: string): Promise<HydratedCandidateProfile> {
  return updateProfileCache(
    await apiJson<HydratedCandidateProfile>(`/api/v1/profile/experiences/${id}`, {
      method: "DELETE",
    }),
  );
}

export async function confirmExperienceStep(): Promise<HydratedCandidateProfile> {
  return updateProfileCache(
    await apiJson<HydratedCandidateProfile>("/api/v1/profile/experiences/confirm", {
      method: "POST",
      body: JSON.stringify({}),
    }),
  );
}

export async function saveJobPreferences(payload: {
  open_to_all_india: boolean;
  state_ids: string[];
  org_type_ids: string[];
  job_role_ids: string[];
}): Promise<HydratedCandidateProfile> {
  return updateProfileCache(
    await apiJson<HydratedCandidateProfile>("/api/v1/profile/preferences", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  );
}

export async function uploadCandidateResume(
  file: File,
): Promise<HydratedCandidateProfile> {
  const baseUrl = getRequiredApiBase();
  const formData = new FormData();
  formData.append("resume", file);

  const res = await fetch(`${baseUrl}/api/v1/profile/resume`, {
    method: "POST",
    credentials: "include",
    headers: {
      Accept: "application/json",
    },
    body: formData,
  });

  if (!res.ok) {
    throw await parseAuthErrorResponse(res);
  }

  const body = (await res.json()) as { data?: HydratedCandidateProfile };
  if (!body?.data) {
    throw new AuthApiError("Invalid response after resume upload.", res.status);
  }
  return updateProfileCache(body.data);
}

export async function getResumeDownloadLink(): Promise<{
  download_url: string;
  expires_in_seconds: number;
}> {
  return apiJson<{ download_url: string; expires_in_seconds: number }>(
    "/api/v1/profile/resume",
    { method: "GET" },
  );
}

export async function completeCandidateOnboarding(): Promise<HydratedCandidateProfile> {
  return updateProfileCache(
    await apiJson<HydratedCandidateProfile>("/api/v1/profile/complete-onboarding", {
      method: "POST",
      body: JSON.stringify({}),
    }),
  );
}
