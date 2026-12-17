export interface ApiFieldError {
  field?: string;
  code?: string;
  message: string;
}

export class AuthApiError extends Error {
  public readonly status: number;
  public readonly code?: string;
  public readonly retryAfterSeconds?: number;
  public readonly fieldErrors: ApiFieldError[];

  constructor(
    message: string,
    status: number,
    options: {
      code?: string;
      retryAfterSeconds?: number;
      fieldErrors?: ApiFieldError[];
    } = {},
  ) {
    super(message);
    this.name = "AuthApiError";
    this.status = status;
    this.code = options.code;
    this.retryAfterSeconds = options.retryAfterSeconds;
    this.fieldErrors = options.fieldErrors ?? [];
  }
}

export function getAuthApiBaseUrl(): string | null {
  const configured = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
  }

  if (typeof window !== "undefined") {
    const host = window.location.hostname;
    if (host === "localhost" || host === "127.0.0.1") {
      return "http://localhost:5000";
    }
  }

  return null;
}

export async function parseAuthErrorResponse(
  res: Response,
): Promise<AuthApiError> {
  const retryHeader = res.headers.get("Retry-After");
  const parsedRetry = retryHeader ? Number.parseInt(retryHeader, 10) : NaN;
  const retryAfterSeconds =
    Number.isFinite(parsedRetry) && parsedRetry > 0 ? parsedRetry : undefined;

  let body: {
    message?: unknown;
    errors?: unknown;
  } | null = null;

  try {
    body = (await res.json()) as { message?: unknown; errors?: unknown };
  } catch {
    body = null;
  }

  const fieldErrors: ApiFieldError[] = Array.isArray(body?.errors)
    ? body.errors
        .filter(
          (item): item is Record<string, unknown> =>
            typeof item === "object" && item !== null,
        )
        .map((item) => ({
          field: typeof item.field === "string" ? item.field : undefined,
          code: typeof item.code === "string" ? item.code : undefined,
          message:
            typeof item.message === "string"
              ? item.message
              : "Validation error",
        }))
    : [];

  const firstCode = fieldErrors[0]?.code;
  const message =
    typeof body?.message === "string" && body.message.trim()
      ? body.message
      : `Request failed with status ${res.status}.`;

  return new AuthApiError(message, res.status, {
    code: firstCode,
    retryAfterSeconds,
    fieldErrors,
  });
}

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

export async function fetchLookups(): Promise<MasterLookups> {
  const baseUrl = getAuthApiBaseUrl();
  if (!baseUrl) {
    throw new AuthApiError(
      "API URL is not configured (NEXT_PUBLIC_API_URL).",
      0,
      { code: "API_UNCONFIGURED" },
    );
  }

  const res = await fetch(`${baseUrl}/api/v1/lookups`, {
    method: "GET",
    cache: "no-store",
    headers: { Accept: "application/json" },
  });

  if (!res.ok) {
    throw await parseAuthErrorResponse(res);
  }

  const body = (await res.json()) as { data?: MasterLookups };
  if (body?.data === undefined) {
    throw new AuthApiError("Invalid response payload from server.", res.status);
  }
  return body.data;
}
