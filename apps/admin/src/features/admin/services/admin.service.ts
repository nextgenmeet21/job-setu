import {
  AuthApiError,
  getAuthApiBaseUrl,
  parseAuthErrorResponse,
} from "@/lib/api-client";

const ADMIN_TOKEN_STORAGE_KEY = "job_setu_admin_token";

export interface AdminProfile {
  id: string;
  name: string;
  email: string;
  role: string;
  permitted_modules?: string[];
  two_factor_enabled: boolean;
  last_login_at: string | null;
}

export interface AdminDashboardStats {
  candidates: {
    total: number;
    new_today: number;
    new_7d: number;
    new_30d: number;
    onboarding_completed_count: number;
    onboarding_completion_percent: number;
  };
  jobs: {
    total: number;
    published: number;
    draft: number;
    expired: number;
    closing_this_week: number;
    featured: number;
  };
  organisations_total: number;
  master_total?: number;
  needs_attention?: {
    closing_in_7d: number;
    expired_published: number;
    drafts: number;
    failed_imports: number;
    incomplete_listings: number;
    failed_bg_jobs?: number;
  };
  notifications_today?: {
    email_sent: number;
    push_sent: number;
    failed: number;
  };
  signups_30d?: Array<{
    date: string;
    count: number;
  }>;
  top_saved_jobs: Array<{
    job_id: string;
    title: string;
    slug: string;
    status: string;
    last_date: string | null;
    saves: number;
  }>;
  recent_activity: Array<{
    id: string;
    action: string;
    subject_type: string;
    description: string | null;
    actor?: { name: string; email: string } | null;
    changes?: Record<string, unknown> | null;
    created_at: string | null;
  }>;
}

export interface AdminOrganisationItem {
  id: string;
  name: string;
  slug: string;
  organisation_type_id: string;
  organisation_type_name: string;
  state_id: string | null;
  state_name: string | null;
  logo: string | null;
  website: string | null;
  is_active?: boolean;
  created_at: string | null;
}

export interface AdminJobListItem {
  id: string;
  title: string;
  slug: string;
  organisation_id: string;
  organisation_name: string;
  advt_no: string | null;
  total_vacancies: number | null;
  last_date: string | null;
  status: "draft" | "published" | "expired" | "archived";
  is_featured: boolean;
  published_at: string | null;
  created_at: string | null;
}

export interface AdminJobDetail extends AdminJobListItem {
  department: string | null;
  notification_date: string | null;
  pay_scale: string | null;
  salary_min: number | null;
  salary_max: number | null;
  start_date: string | null;
  fee_last_date: string | null;
  exam_date_text: string | null;
  fee_text: string | null;
  min_age: number | null;
  max_age: number | null;
  age_cutoff_date: string | null;
  min_percent: number | null;
  final_year_allowed: boolean;
  min_experience_months: number | null;
  eligibility_html: string | null;
  selection_html: string | null;
  how_to_apply_html: string | null;
  notification_url: string | null;
  apply_url: string | null;
  official_website: string | null;
  meta_title: string | null;
  meta_description: string | null;
  degree_ids: string[];
  specialisation_ids: string[];
  state_ids: string[];
  domicile_state_ids: string[];
  job_role_ids: string[];
  certification_ids: string[];
  posts: Array<{
    post_name: string;
    vacancies: number;
    category_split: Record<string, number> | null;
  }>;
  age_relaxations: Array<{ category_id: string; years: number }>;
}

export interface AdminCandidateItem {
  matched_count?: number;
  saved_count?: number;
  id: string;
  name: string | null;
  email: string;
  status: "active" | "blocked";
  onboarding_completed: boolean;
  onboarding_step: number;
  completion_percent: number;
  domicile_state: string | null;
  category: string | null;
  has_resume: boolean;
  resume_name: string | null;
  last_login_at: string | null;
  created_at: string | null;
}

export interface PaginationMeta {
  current_page: number;
  per_page: number;
  total: number;
  last_page: number;
}

export interface CsvImportPreviewResponse {
  preview: true;
  totals: {
    total_rows: number;
    valid_rows: number;
    invalid_rows: number;
  };
  rows: Array<{
    row_number: number;
    title: string;
    organisation_slug: string;
    advt_no: string | null;
    valid: boolean;
    errors: string[];
    action_preview: "create" | "update" | "invalid";
  }>;
}

export interface CsvImportCommitResponse {
  preview: false;
  import_id: string;
  status: string;
  totals: {
    total_rows: number;
    created: number;
    updated: number;
    failed: number;
    failed_rows: Array<{ row_number: number; title: string; errors: string[] }>;
  };
}

export interface CsvImportQueuedResponse {
  preview: false;
  import_id: string;
  status: string;
  totals: null;
}

export interface CsvImportHistoryItem {
  id: string;
  file: string;
  status: string;
  totals: {
    total_rows?: number;
    created?: number;
    updated?: number;
    failed?: number;
  } | null;
  created_at: string | null;
}

export function getAdminToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.sessionStorage.getItem(ADMIN_TOKEN_STORAGE_KEY);
}

export function setAdminToken(token: string): void {
  if (typeof window !== "undefined") {
    window.sessionStorage.setItem(ADMIN_TOKEN_STORAGE_KEY, token);
  }
}

export function clearAdminToken(): void {
  if (typeof window !== "undefined") {
    window.sessionStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
  }
}

function getApiBase(): string {
  const base = getAuthApiBaseUrl();
  if (!base) {
    throw new AuthApiError(
      "API URL is not configured (NEXT_PUBLIC_API_URL).",
      0,
      { code: "API_UNCONFIGURED" },
    );
  }
  return base;
}

async function adminFetchJson<T>(
  path: string,
  options: RequestInit = {},
  requireToken = true,
): Promise<{ data: T; meta: PaginationMeta & Record<string, unknown> }> {
  const base = getApiBase();
  const token = getAdminToken();
  if (requireToken && !token) {
    throw new AuthApiError("Admin session missing. Please sign in.", 401);
  }

  const res = await fetch(`${base}${path}`, {
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers ?? {}),
    },
    ...options,
  });

  if (res.status === 401 && requireToken) {
    clearAdminToken();
  }

  if (!res.ok) {
    throw await parseAuthErrorResponse(res);
  }

  const body = (await res.json()) as {
    data: T;
    meta: PaginationMeta & Record<string, unknown>;
  };
  return { data: body.data, meta: body.meta ?? ({} as PaginationMeta) };
}

export async function adminLogin(input: {
  email: string;
  password: string;
  totp_code?: string;
}): Promise<
  | { requires_2fa: true; email: string }
  | { requires_2fa: false; token: string; admin: AdminProfile }
> {
  const res = await adminFetchJson<{
    requires_2fa?: boolean;
    email?: string;
    token?: string;
    admin?: AdminProfile;
  }>(
    "/api/v1/admin/auth/login",
    {
      method: "POST",
      body: JSON.stringify(input),
    },
    false,
  );

  if (res.data.requires_2fa) {
    return { requires_2fa: true, email: res.data.email || input.email };
  }
  if (!res.data.token || !res.data.admin) {
    throw new AuthApiError("Invalid admin login response.", 500);
  }

  setAdminToken(res.data.token);
  return { requires_2fa: false, token: res.data.token, admin: res.data.admin };
}

export async function adminLogout(): Promise<void> {
  try {
    await adminFetchJson("/api/v1/admin/auth/logout", { method: "POST" });
  } catch {
    // Ignore errors when clearing local session
  } finally {
    clearAdminToken();
  }
}

export async function fetchAdminProfile(): Promise<AdminProfile> {
  const res = await adminFetchJson<{ admin: AdminProfile } | AdminProfile>(
    "/api/v1/admin/me",
  );
  const d = res.data;
  if (typeof d === "object" && d !== null && "admin" in d) {
    return d.admin;
  }
  return d as AdminProfile;
}

export async function fetchAdminDashboard(): Promise<AdminDashboardStats> {
  const res = await adminFetchJson<AdminDashboardStats>("/api/v1/admin/dashboard");
  return res.data;
}

export async function fetchAdminOrganisations(params: {
  page?: number;
  per_page?: number;
  search?: string;
} = {}): Promise<{ items: AdminOrganisationItem[]; meta: PaginationMeta }> {
  const qs = new URLSearchParams();
  if (params.page) qs.set("page", String(params.page));
  if (params.per_page) qs.set("per_page", String(params.per_page));
  if (params.search) qs.set("search", params.search);
  const res = await adminFetchJson<AdminOrganisationItem[]>(
    `/api/v1/admin/organisations?${qs.toString()}`,
  );
  return { items: res.data, meta: res.meta };
}

export async function createAdminOrganisation(payload: {
  name: string;
  slug?: string | null;
  organisation_type_id: string;
  state_id?: string | null;
  website?: string | null;
  logo?: string | null;
  is_active?: boolean;
}): Promise<AdminOrganisationItem> {
  const res = await adminFetchJson<AdminOrganisationItem>(
    "/api/v1/admin/organisations",
    { method: "POST", body: JSON.stringify(payload) },
  );
  return res.data;
}

export async function updateAdminOrganisation(
  id: string,
  payload: {
    name: string;
    slug?: string | null;
    organisation_type_id: string;
    state_id?: string | null;
    website?: string | null;
    logo?: string | null;
    is_active?: boolean;
  },
): Promise<AdminOrganisationItem> {
  const res = await adminFetchJson<AdminOrganisationItem>(
    `/api/v1/admin/organisations/${id}`,
    { method: "PUT", body: JSON.stringify(payload) },
  );
  return res.data;
}

export async function deleteAdminOrganisation(id: string): Promise<void> {
  await adminFetchJson(`/api/v1/admin/organisations/${id}`, {
    method: "DELETE",
  });
}

export type AdminJobAttentionFilter =
  | "closing_7d"
  | "expired_published"
  | "incomplete";

export interface AdminJobExtraFilters {
  organisation_id?: string;
  organisation_type_id?: string;
  last_date_from?: string;
  last_date_to?: string;
}

export async function fetchAdminJobs(params: {
  page?: number;
  per_page?: number;
  search?: string;
  status?: string;
  attention?: AdminJobAttentionFilter;
} & AdminJobExtraFilters = {}): Promise<{ items: AdminJobListItem[]; meta: PaginationMeta }> {
  const qs = new URLSearchParams();
  if (params.page) qs.set("page", String(params.page));
  if (params.per_page) qs.set("per_page", String(params.per_page));
  if (params.search) qs.set("search", params.search);
  if (params.status) qs.set("status", params.status);
  if (params.attention) qs.set("attention", params.attention);
  for (const key of ["organisation_id", "organisation_type_id", "last_date_from", "last_date_to"] as const) {
    const value = params[key];
    if (value) qs.set(key, value);
  }
  const res = await adminFetchJson<AdminJobListItem[]>(
    `/api/v1/admin/jobs?${qs.toString()}`,
  );
  return { items: res.data, meta: res.meta };
}

export async function fetchAdminJob(id: string): Promise<AdminJobDetail> {
  const res = await adminFetchJson<AdminJobDetail>(`/api/v1/admin/jobs/${id}`);
  return res.data;
}

export type AdminJobSavePayload = {
  title: string;
  slug?: string | null;
  organisation_id: string;
  department: string | null;
  advt_no: string | null;
  notification_date: string | null;
  total_vacancies: number | null;
  pay_scale: string | null;
  salary_min: number | null;
  salary_max: number | null;
  start_date: string | null;
  last_date: string | null;
  fee_last_date: string | null;
  exam_date_text: string | null;
  fee_text: string | null;
  min_age: number | null;
  max_age: number | null;
  age_cutoff_date: string | null;
  min_percent: number | null;
  final_year_allowed: boolean;
  min_experience_months: number | null;
  eligibility_html: string | null;
  selection_html: string | null;
  how_to_apply_html: string | null;
  notification_url: string | null;
  apply_url: string | null;
  official_website: string | null;
  meta_title: string | null;
  meta_description: string | null;
  status: "draft" | "published" | "expired" | "archived";
  is_featured: boolean;
  degree_ids: string[];
  specialisation_ids: string[];
  state_ids: string[];
  domicile_state_ids: string[];
  job_role_ids: string[];
  certification_ids: string[];
  posts?: AdminJobDetail["posts"];
  age_relaxations?: AdminJobDetail["age_relaxations"];
};

export async function createAdminJob(
  payload: AdminJobSavePayload,
): Promise<AdminJobDetail> {
  const res = await adminFetchJson<AdminJobDetail>("/api/v1/admin/jobs", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function updateAdminJob(
  id: string,
  payload: AdminJobSavePayload,
): Promise<AdminJobDetail> {
  const res = await adminFetchJson<AdminJobDetail>(`/api/v1/admin/jobs/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function patchAdminJobStatus(
  id: string,
  patch: {
    status?: "draft" | "published" | "expired" | "archived";
    is_featured?: boolean;
  },
): Promise<AdminJobDetail> {
  const res = await adminFetchJson<AdminJobDetail>(
    `/api/v1/admin/jobs/${id}/status`,
    { method: "PATCH", body: JSON.stringify(patch) },
  );
  return res.data;
}

export async function duplicateAdminJob(id: string): Promise<AdminJobDetail> {
  const res = await adminFetchJson<AdminJobDetail>(
    `/api/v1/admin/jobs/${id}/duplicate`,
    { method: "POST", body: JSON.stringify({}) },
  );
  return res.data;
}

export async function deleteAdminJob(id: string): Promise<void> {
  await adminFetchJson(`/api/v1/admin/jobs/${id}`, { method: "DELETE" });
}

export async function downloadAdminCsvTemplate(): Promise<void> {
  const base = getApiBase();
  const token = getAdminToken();
  if (!token) throw new AuthApiError("Admin session missing.", 401);
  const res = await fetch(`${base}/api/v1/admin/csv-imports/template`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw await parseAuthErrorResponse(res);
  const text = await res.text();
  const blob = new Blob([text], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "job-setu-import-template.csv";
  a.click();
  URL.revokeObjectURL(url);
}

export async function submitAdminCsvImport(payload: {
  csv_text: string;
  filename: string;
  preview: boolean;
  publish_on_import: boolean;
}): Promise<CsvImportPreviewResponse | CsvImportQueuedResponse> {
  const res = await adminFetchJson<
    CsvImportPreviewResponse | CsvImportQueuedResponse
  >("/api/v1/admin/csv-imports", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function waitForAdminCsvImport(id: string): Promise<CsvImportCommitResponse> {
  for (let attempt = 0; attempt < 150; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 2000));
    const { data } = await adminFetchJson<CsvImportHistoryItem>(`/api/v1/admin/csv-imports/${id}`);
    if (data.status === "completed" || data.status === "failed") {
      if (!data.totals) throw new Error("CSV import failed. Please try again.");
      return {
        preview: false,
        import_id: data.id,
        status: data.status,
        totals: data.totals as CsvImportCommitResponse["totals"],
      };
    }
  }
  throw new Error("Import is still queued. Check the import history later.");
}

export async function downloadAdminCsvImportErrors(id: string): Promise<void> {
  const token = getAdminToken();
  if (!token) throw new AuthApiError("Admin session missing.", 401);
  const res = await fetch(`${getApiBase()}/api/v1/admin/csv-imports/${id}/errors`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw await parseAuthErrorResponse(res);
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement("a");
  a.href = url;
  a.download = "failed-rows.csv";
  a.click();
  URL.revokeObjectURL(url);
}

export async function fetchAdminCsvImports(): Promise<CsvImportHistoryItem[]> {
  const res = await adminFetchJson<{ items: CsvImportHistoryItem[] }>(
    "/api/v1/admin/csv-imports",
  );
  return res.data.items;
}

const CANDIDATE_EXTRA_KEYS = ["state_id", "degree_id", "signup_from", "signup_to"] as const;

export type AdminCandidateExtraFilters = Partial<Record<(typeof CANDIDATE_EXTRA_KEYS)[number], string>>;

export interface AdminCandidateDetail {
  id: string;
  name: string | null;
  email: string;
  basic: Record<string, string | number | boolean | null>;
  educations: Array<Record<string, string | number | null>>;
  experiences: Array<Record<string, string | boolean | null>>;
  skills: string[];
  certifications: string[];
  preferences: {
    open_to_all_india: boolean;
    states: string[];
    organisation_types: string[];
    job_roles: string[];
  };
  matched_jobs: AdminCandidateJob[];
  saved_jobs: AdminCandidateJob[];
}

export interface AdminCandidateJob {
  id: string;
  title: string;
  status: string;
  last_date: string | null;
  score: number | null;
}

export async function fetchAdminCandidateDetail(id: string): Promise<AdminCandidateDetail> {
  const res = await adminFetchJson<AdminCandidateDetail>(`/api/v1/admin/candidates/${id}`);
  return res.data;
}

export interface AdminCandidateFilters extends AdminCandidateExtraFilters {
  search?: string;
  status?: "active" | "blocked";
  onboarding_completed?: "true" | "false";
}

export async function fetchAdminCandidates(params: {
  page?: number;
  per_page?: number;
} & AdminCandidateFilters = {}): Promise<{ items: AdminCandidateItem[]; meta: PaginationMeta }> {
  const qs = new URLSearchParams();
  if (params.page) qs.set("page", String(params.page));
  if (params.per_page) qs.set("per_page", String(params.per_page));
  if (params.search) qs.set("search", params.search);
  if (params.status) qs.set("status", params.status);
  if (params.onboarding_completed) {
    qs.set("onboarding_completed", params.onboarding_completed);
  }
  for (const key of CANDIDATE_EXTRA_KEYS) {
    const value = params[key];
    if (value) qs.set(key, value);
  }
  const res = await adminFetchJson<AdminCandidateItem[]>(
    `/api/v1/admin/candidates?${qs.toString()}`,
  );
  return { items: res.data, meta: res.meta };
}

export async function deleteAdminCandidate(id: string): Promise<void> {
  await adminFetchJson(`/api/v1/admin/candidates/${id}`, { method: "DELETE" });
}

/** Downloads the filtered candidate list as a CSV file in the browser. */
export async function downloadAdminCandidatesCsv(
  filters: AdminCandidateFilters = {},
): Promise<void> {
  const token = getAdminToken();
  if (!token) {
    throw new AuthApiError("Admin session missing. Please sign in.", 401);
  }
  const qs = new URLSearchParams();
  if (filters.search) qs.set("search", filters.search);
  if (filters.status) qs.set("status", filters.status);
  if (filters.onboarding_completed) {
    qs.set("onboarding_completed", filters.onboarding_completed);
  }
  for (const key of CANDIDATE_EXTRA_KEYS) {
    const value = filters[key];
    if (value) qs.set(key, value);
  }
  const res = await fetch(
    `${getApiBase()}/api/v1/admin/candidates/export?${qs.toString()}`,
    { cache: "no-store", headers: { Authorization: `Bearer ${token}` } },
  );
  if (res.status === 401) clearAdminToken();
  if (!res.ok) throw await parseAuthErrorResponse(res);

  const url = URL.createObjectURL(await res.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = "candidates.csv";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export async function updateAdminCandidateStatus(
  id: string,
  status: "active" | "blocked",
): Promise<void> {
  await adminFetchJson(`/api/v1/admin/candidates/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

export async function fetchAdminCandidateResume(
  id: string,
): Promise<{ download_url: string }> {
  const res = await adminFetchJson<{ download_url: string }>(
    `/api/v1/admin/candidates/${id}/resume`,
  );
  return res.data;
}

export type AdminMasterResource =
  | "skills"
  | "certifications"
  | "job-roles"
  | "states"
  | "cities"
  | "categories"
  | "qualification-levels"
  | "degrees"
  | "specialisations"
  | "organisation-types";

export interface AdminMasterItem {
  id: string;
  name: string;
  slug: string | null;
  code: string | null;
  issuing_authority: string | null;
  sort_order: number | null;
  state_id: string | null;
  state_name: string | null;
  degree_id: string | null;
  degree_name: string | null;
  qualification_level_id: string | null;
  qualification_level_name: string | null;
  relaxation_years?: number | null;
  is_active: boolean;
  created_at: string | null;
}

export interface AdminMasterPayload {
  relaxation_years?: number | null;
  name: string;
  code?: string | null;
  issuing_authority?: string | null;
  sort_order?: number | null;
  state_id?: string | null;
  degree_id?: string | null;
  qualification_level_id?: string | null;
  is_active?: boolean;
}

export async function fetchAdminMasterItems(
  resource: AdminMasterResource,
  params: { search?: string; include_inactive?: boolean; per_page?: number } = {},
): Promise<{ items: AdminMasterItem[]; meta: PaginationMeta }> {
  const qs = new URLSearchParams();
  qs.set("per_page", String(params.per_page ?? 100));
  if (params.search) qs.set("search", params.search);
  if (params.include_inactive) qs.set("include_inactive", "true");
  const res = await adminFetchJson<AdminMasterItem[]>(
    `/api/v1/admin/master/${resource}?${qs.toString()}`,
  );
  return { items: res.data, meta: res.meta };
}

export async function createAdminMasterItem(
  resource: AdminMasterResource,
  payload: AdminMasterPayload,
): Promise<AdminMasterItem> {
  const res = await adminFetchJson<AdminMasterItem>(
    `/api/v1/admin/master/${resource}`,
    { method: "POST", body: JSON.stringify(payload) },
  );
  return res.data;
}

export async function updateAdminMasterItem(
  resource: AdminMasterResource,
  id: string,
  payload: AdminMasterPayload,
): Promise<void> {
  await adminFetchJson(`/api/v1/admin/master/${resource}/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function deleteAdminMasterItem(
  resource: AdminMasterResource,
  id: string,
): Promise<void> {
  await adminFetchJson(`/api/v1/admin/master/${resource}/${id}`, {
    method: "DELETE",
  });
}

export interface AdminActivityLogItem {
  id: string;
  action: string;
  subject_type: string;
  description: string | null;
  actor?: { name: string; email: string } | null;
  changes?: Record<string, unknown> | null;
  ip_address: string | null;
  created_at: string | null;
}

export async function fetchAdminActivityLogs(
  limit = 40,
  type: "admin" | "user" = "admin",
  userId?: string,
): Promise<AdminActivityLogItem[]> {
  const params = new URLSearchParams({
    limit: String(limit),
    type,
  });
  if (userId) {
    params.set("user_id", userId);
  }
  const res = await adminFetchJson<
    | { logs?: Array<Record<string, unknown>> }
    | Array<Record<string, unknown>>
  >(`/api/v1/admin/activity-logs?${params.toString()}`);
  const rawList = Array.isArray(res.data) ? res.data : (res.data?.logs ?? []);
  return rawList.map((row) => ({
    id: String(row.id ?? row._id ?? ""),
    action: String(row.action ?? "update"),
    subject_type: String(row.subject_type ?? ""),
    description: typeof row.description === "string" ? row.description : null,
    actor:
      row.actor && typeof row.actor === "object"
        ? (row.actor as { name: string; email: string })
        : null,
    changes:
      row.changes && typeof row.changes === "object"
        ? (row.changes as Record<string, unknown>)
        : null,
    ip_address: typeof row.ip_address === "string" ? row.ip_address : null,
    created_at:
      typeof row.created_at === "string"
        ? row.created_at
        : typeof row.createdAt === "string"
          ? row.createdAt
          : null,
  }));
}

export async function updateAdminProfile(input: {
  name: string;
  email: string;
}): Promise<Pick<AdminProfile, "id" | "name" | "email" | "role" | "two_factor_enabled">> {
  const res = await adminFetchJson<
    Pick<AdminProfile, "id" | "name" | "email" | "role" | "two_factor_enabled">
  >("/api/v1/admin/profile", { method: "PUT", body: JSON.stringify(input) });
  return res.data;
}

export async function changeAdminPassword(input: {
  current_password: string;
  new_password: string;
  confirm_new_password: string;
}): Promise<void> {
  await adminFetchJson("/api/v1/admin/change-password", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export type AdminUserRole = "super_admin" | "editor" | "moderator";

export const ADMIN_MODULE_OPTIONS: Array<{ key: string; label: string }> = [
  { key: "overview", label: "Dashboard" },
  { key: "jobs", label: "Jobs" },
  { key: "organisations", label: "Organisations" },
  { key: "master_data", label: "Master Data" },
  { key: "csv_import", label: "CSV Import" },
  { key: "candidates", label: "Candidates" },
  { key: "notifications", label: "Notifications" },
  { key: "activity_logs", label: "Activity Logs" },
  { key: "settings", label: "Site Settings" },
  { key: "ads", label: "Ads" },
];

export interface AdminUserItem {
  id: string;
  name: string;
  email: string;
  role: AdminUserRole;
  permitted_modules: string[];
  two_factor_enabled: boolean;
  last_login_at: string | null;
  created_at: string | null;
}

export async function fetchAdminUsers(
  params: { page?: number; per_page?: number; search?: string; role?: AdminUserRole } = {},
): Promise<{ items: AdminUserItem[]; meta: PaginationMeta }> {
  const qs = new URLSearchParams();
  qs.set("page", String(params.page ?? 1));
  qs.set("per_page", String(params.per_page ?? 20));
  if (params.search) qs.set("search", params.search);
  if (params.role) qs.set("role", params.role);
  const res = await adminFetchJson<AdminUserItem[]>(
    `/api/v1/admin/users?${qs.toString()}`,
  );
  return { items: res.data, meta: res.meta };
}

export async function createAdminUser(payload: {
  name: string;
  email: string;
  password: string;
  role: AdminUserRole;
  permitted_modules?: string[];
}): Promise<AdminUserItem> {
  const res = await adminFetchJson<AdminUserItem>("/api/v1/admin/users", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function updateAdminUser(
  id: string,
  payload: {
    name?: string;
    email?: string;
    role?: AdminUserRole;
    permitted_modules?: string[];
  },
): Promise<AdminUserItem> {
  const res = await adminFetchJson<AdminUserItem>(`/api/v1/admin/users/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function resetAdminUserPassword(
  id: string,
  newPassword: string,
): Promise<void> {
  await adminFetchJson(`/api/v1/admin/users/${id}/reset-password`, {
    method: "POST",
    body: JSON.stringify({ new_password: newPassword }),
  });
}

export async function deleteAdminUser(id: string): Promise<void> {
  await adminFetchJson(`/api/v1/admin/users/${id}`, { method: "DELETE" });
}

export async function setupAdminTwoFactor(): Promise<{
  secret: string;
  otpauth_url: string;
}> {
  const res = await adminFetchJson<{ secret: string; otpauth_url: string }>(
    "/api/v1/admin/2fa/setup",
    { method: "POST" },
  );
  return res.data;
}

export async function enableAdminTwoFactor(totpCode: string): Promise<void> {
  await adminFetchJson("/api/v1/admin/2fa/verify", {
    method: "POST",
    body: JSON.stringify({ totp_code: totpCode }),
  });
}

export async function disableAdminTwoFactor(password: string): Promise<void> {
  await adminFetchJson("/api/v1/admin/2fa/disable", {
    method: "POST",
    body: JSON.stringify({ password }),
  });
}

export async function bulkAdminJobAction(
  ids: string[],
  action: "publish" | "unpublish" | "archive" | "delete",
): Promise<{ done: number; failed: Array<{ id: string; message: string }> }> {
  const res = await adminFetchJson<{ done: number; failed: Array<{ id: string; message: string }> }>(
    "/api/v1/admin/jobs/bulk",
    { method: "POST", body: JSON.stringify({ ids, action }) },
  );
  return res.data;
}

export interface AdminBroadcastItem {
  id: string;
  title: string;
  message: string;
  channels: Array<"push" | "email">;
  audience: "all" | "filtered";
  filters: {
    state_id?: string | null;
    degree_id?: string | null;
    job_role_id?: string | null;
  } | null;
  status: string;
  delivery_counts: {
    targeted: number;
    email_sent: number;
    email_failed: number;
    push_sent: number;
    push_failed: number;
    skipped_quiet_hours: number;
  };
  sent_at: string | null;
  created_at: string | null;
}

export async function fetchAdminBroadcasts(page = 1): Promise<{
  items: AdminBroadcastItem[];
  today_summary: { email_sent: number; push_sent: number; failed: number };
  meta: PaginationMeta;
}> {
  const res = await adminFetchJson<AdminBroadcastItem[]>(
    `/api/v1/admin/notifications?page=${page}&per_page=20`,
  );
  const raw = res as unknown as {
    data: AdminBroadcastItem[];
    today_summary?: { email_sent: number; push_sent: number; failed: number };
    meta: PaginationMeta;
  };
  return {
    items: raw.data ?? [],
    today_summary: raw.today_summary ?? { email_sent: 0, push_sent: 0, failed: 0 },
    meta: raw.meta,
  };
}

export async function createAdminCandidate(payload: {
  name: string;
  email: string;
  phone?: string | null;
  domicile_state_id?: string | null;
  category_id?: string | null;
  gender?: "male" | "female" | "other" | null;
  status: "active" | "blocked";
}): Promise<{ id: string; name: string | null; email: string; status: string }> {
  const res = await adminFetchJson<{
    id: string;
    name: string | null;
    email: string;
    status: string;
  }>("/api/v1/admin/candidates", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function updateAdminCandidate(
  id: string,
  payload: {
    name: string;
    email: string;
    phone?: string | null;
    domicile_state_id?: string | null;
    category_id?: string | null;
    gender?: "male" | "female" | "other" | null;
    status: "active" | "blocked";
  },
): Promise<{ id: string; name: string | null; email: string; status: string }> {
  const res = await adminFetchJson<{
    id: string;
    name: string | null;
    email: string;
    status: string;
  }>(`/api/v1/admin/candidates/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function createAdminBroadcast(payload: {
  title: string;
  message: string;
  channels: Array<"push" | "email">;
  audience: "all" | "filtered";
  filters?: {
    state_id?: string | null;
    degree_id?: string | null;
    job_role_id?: string | null;
  } | null;
  setting_type?: "job_alerts" | "deadline_reminders" | "announcements" | "marketing";
}): Promise<{ id: string; title: string; status: string }> {
  const res = await adminFetchJson<{ id: string; title: string; status: string }>(
    "/api/v1/admin/notifications",
    { method: "POST", body: JSON.stringify(payload) },
  );
  return res.data;
}

export async function deleteAdminBroadcast(id: string): Promise<void> {
  await adminFetchJson(`/api/v1/admin/notifications/${id}`, {
    method: "DELETE",
  });
}

export interface AdminSitePagesCopy {
  home: {
    hero_badge: string;
    hero_subtitle: string;
    hero_primary_cta: string;
    hero_secondary_cta: string;
    alerts_heading: string;
    alerts_subtitle: string;
    cta_heading: string;
    cta_subtitle: string;
  };
  jobs: {
    heading: string;
    subtitle: string;
  };
  login: {
    badge: string;
    heading: string;
    subtitle: string;
    security_title: string;
    security_description: string;
  };
}

export interface AdminSiteGlanceStats {
  active_jobs: number | null;
  registered_users: number | null;
  organizations: number | null;
  total_vacancies: number | null;
}

export interface AdminSiteSettings {
  site_name: string;
  logo_url: string;
  tagline: string;
  support_email: string;
  disclaimer_text: string;
  social_links: {
    facebook: string;
    twitter: string;
    linkedin: string;
    telegram: string;
    instagram: string;
    youtube: string;
  };
  pages_copy?: AdminSitePagesCopy;
  glance_stats?: AdminSiteGlanceStats;
}

export type AdminStaticPageSlug =
  | "about"
  | "privacy"
  | "terms"
  | "disclaimer"
  | "contact";

export interface AdminStaticPageContactDetails {
  email: string;
  phone: string;
  address: string;
  response_time: string;
}

export interface AdminStaticPage {
  slug: AdminStaticPageSlug;
  title: string;
  badge_label: string | null;
  subtitle: string | null;
  content: string;
  meta_title: string | null;
  meta_description: string | null;
  contact_details: AdminStaticPageContactDetails;
  status: "draft" | "published";
  updated_at: string | null;
}

export async function fetchAdminSiteSettings(): Promise<AdminSiteSettings> {
  const res = await adminFetchJson<AdminSiteSettings>("/api/v1/admin/settings");
  return res.data;
}

export async function updateAdminSiteSettings(
  payload: AdminSiteSettings,
): Promise<AdminSiteSettings> {
  const res = await adminFetchJson<AdminSiteSettings>("/api/v1/admin/settings", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function sendAdminSmtpTestEmail(to: string): Promise<{ messageId: string }> {
  const res = await adminFetchJson<{ messageId: string }>(
    "/api/v1/admin/settings/test-email",
    { method: "POST", body: JSON.stringify({ to }) },
  );
  return res.data;
}

export async function fetchAdminStaticPages(): Promise<AdminStaticPage[]> {
  const res = await adminFetchJson<{ items: AdminStaticPage[] }>("/api/v1/admin/pages");
  return res.data.items;
}

export async function updateAdminStaticPage(
  slug: AdminStaticPageSlug,
  payload: {
    title: string;
    badge_label?: string | null;
    subtitle?: string | null;
    content: string;
    meta_title?: string | null;
    meta_description?: string | null;
    contact_details?: Partial<AdminStaticPageContactDetails> | null;
    status: "draft" | "published";
  },
): Promise<AdminStaticPage> {
  const res = await adminFetchJson<AdminStaticPage>(`/api/v1/admin/pages/${slug}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function resetAdminStaticPage(
  slug: AdminStaticPageSlug,
): Promise<AdminStaticPage> {
  const res = await adminFetchJson<AdminStaticPage>(`/api/v1/admin/pages/${slug}`, {
    method: "DELETE",
  });
  return res.data;
}

export async function regenerateAdminSitemap(): Promise<{
  regenerated: boolean;
  regenerated_at: string;
}> {
  const res = await adminFetchJson<{ regenerated: boolean; regenerated_at: string }>(
    "/api/v1/admin/settings/regenerate-sitemap",
    { method: "POST" },
  );
  return res.data;
}

export type AdminAdPlatform = "web" | "app";
export type AdminAdProvider = "adsense" | "admob" | "manual";
export type AdminAdSlot =
  | "home"
  | "dashboard"
  | "dashboard_jobs"
  | "dashboard_alerts"
  | "saved"
  | "listing"
  | "detail"
  | "hub"
  | "organisation"
  | "static_page"
  | "interstitial"
  | (string & {});

export interface AdminAdPlacement {
  id: string | null;
  placement: string;
  platform: AdminAdPlatform;
  provider: AdminAdProvider;
  ad_unit_id: string | null;
  page_path: string | null;
  title: string | null;
  description: string | null;
  image_url: string | null;
  target_url: string | null;
  cta_text: string | null;
  is_enabled: boolean;
  updated_at: string | null;
}

export interface AdminAdPayload {
  placement: string;
  platform: AdminAdPlatform;
  provider: AdminAdProvider;
  ad_unit_id?: string | null;
  page_path?: string | null;
  title?: string | null;
  description?: string | null;
  image_url?: string | null;
  target_url?: string | null;
  cta_text?: string | null;
  is_enabled: boolean;
}

export async function fetchAdminAds(): Promise<AdminAdPlacement[]> {
  const res = await adminFetchJson<{ items: AdminAdPlacement[] }>("/api/v1/admin/ads");
  return res.data.items;
}

export async function createAdminAd(
  payload: AdminAdPayload,
): Promise<AdminAdPlacement> {
  const res = await adminFetchJson<AdminAdPlacement>("/api/v1/admin/ads", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function updateAdminAdById(
  id: string,
  payload: AdminAdPayload,
): Promise<AdminAdPlacement> {
  const res = await adminFetchJson<AdminAdPlacement>(`/api/v1/admin/ads/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function deleteAdminAdById(id: string): Promise<void> {
  await adminFetchJson(`/api/v1/admin/ads/${id}`, {
    method: "DELETE",
  });
}

export async function updateAdminAds(
  items: AdminAdPayload[],
): Promise<AdminAdPlacement[]> {
  const res = await adminFetchJson<{ items: AdminAdPlacement[] }>("/api/v1/admin/ads", {
    method: "PUT",
    body: JSON.stringify({ items }),
  });
  return res.data.items;
}

export interface AdminJobActivityItem {
  id: string;
  action: string;
  description: string | null;
  admin_name: string | null;
  created_at: string | null;
}

export async function fetchAdminJobActivity(
  jobId: string,
  page = 1,
): Promise<{ items: AdminJobActivityItem[]; meta: PaginationMeta }> {
  const res = await adminFetchJson<AdminJobActivityItem[]>(
    `/api/v1/admin/jobs/${jobId}/activity?page=${page}`,
  );
  return { items: res.data, meta: res.meta };
}

/** Downloads one job as a CSV file in the import template format. */
export async function downloadAdminJobCsv(jobId: string, slug: string): Promise<void> {
  const token = getAdminToken();
  if (!token) {
    throw new AuthApiError("Admin session missing. Please sign in.", 401);
  }
  const res = await fetch(`${getApiBase()}/api/v1/admin/jobs/${jobId}/export`, {
    cache: "no-store",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 401) clearAdminToken();
  if (!res.ok) throw await parseAuthErrorResponse(res);

  const url = URL.createObjectURL(await res.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = `${slug || jobId}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}
