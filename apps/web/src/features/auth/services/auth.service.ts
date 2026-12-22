export interface AuthUser {
  id: string;
  email: string;
  name: string | null;
  avatar: string | null;
  email_verified_at: string | null;
  onboarding_step: number;
  onboarding_completed_at: string | null;
  status: string;
  last_login_at: string | null;
}

export interface CandidateProfileSummary {
  id: string;
  gender: string | null;
  mobile: string | null;
  completion_percent: number;
}

/** Checks whether a candidate account has verified its email and is active. */
export function isCandidateVerified(user: AuthUser | null | undefined): boolean {
  return Boolean(
    user?.email_verified_at && (!user.status || user.status === "active"),
  );
}

/** Checks whether the candidate has finished onboarding. */
export function isCandidateOnboardingCompleted(
  user: AuthUser | null | undefined,
): boolean {
  return Boolean(user?.onboarding_completed_at);
}

export interface RequestOtpResult {
  success: boolean;
  message: string;
}

export interface VerifyOtpPayload {
  email: string;
  otp: string;
  device_name?: string;
}

export interface VerifyOtpResult {
  user: AuthUser;
  is_new_user: boolean;
  onboarding_completed: boolean;
  message: string;
}

export interface MeResult {
  user: AuthUser & {
    created_at?: string;
    updated_at?: string;
  };
  profile: CandidateProfileSummary | null;
}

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

export function getWebDeviceName(): string {
  if (typeof navigator === "undefined") {
    return "Job Setu Web Browser";
  }

  const ua = navigator.userAgent;
  let browser = "Browser";
  if (ua.includes("Edg/")) browser = "Edge";
  else if (ua.includes("Chrome/") && !ua.includes("Edg/")) browser = "Chrome";
  else if (ua.includes("Firefox/")) browser = "Firefox";
  else if (ua.includes("Safari/") && !ua.includes("Chrome/")) browser = "Safari";

  let os = "Web";
  if (ua.includes("Mac OS X")) os = "macOS";
  else if (ua.includes("Windows")) os = "Windows";
  else if (ua.includes("Android")) os = "Android";
  else if (ua.includes("iPhone") || ua.includes("iPad")) os = "iOS";
  else if (ua.includes("Linux")) os = "Linux";

  return `Web (${browser} on ${os})`.slice(0, 100);
}

export async function parseAuthErrorResponse(res: Response): Promise<AuthApiError> {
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

function requireApiBaseUrl(): string {
  const baseUrl = getAuthApiBaseUrl();
  if (!baseUrl) {
    throw new AuthApiError(
      "Authentication API URL is not configured (NEXT_PUBLIC_API_URL).",
      0,
      { code: "API_UNCONFIGURED" },
    );
  }
  return baseUrl;
}

export async function requestEmailOtp(email: string): Promise<RequestOtpResult> {
  const baseUrl = requireApiBaseUrl();

  const res = await fetch(`${baseUrl}/api/v1/auth/email/request-otp`, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ email: email.trim().toLowerCase() }),
  });

  if (!res.ok) {
    throw await parseAuthErrorResponse(res);
  }

  const payload = (await res.json()) as {
    data?: { success?: boolean };
    message?: string;
  };

  return {
    success: payload?.data?.success !== false,
    message:
      payload?.message ||
      "If an account exists or is eligible, a 6-digit verification code has been sent.",
  };
}

export async function verifyEmailOtp(
  input: VerifyOtpPayload,
): Promise<VerifyOtpResult> {
  const baseUrl = requireApiBaseUrl();

  const res = await fetch(`${baseUrl}/api/v1/auth/email/verify-otp`, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      email: input.email.trim().toLowerCase(),
      otp: input.otp.trim(),
      device_name: input.device_name || getWebDeviceName(),
      platform: "web",
    }),
  });

  if (!res.ok) {
    throw await parseAuthErrorResponse(res);
  }

  const payload = (await res.json()) as {
    data?: {
      user?: AuthUser;
      is_new_user?: boolean;
      onboarding_completed?: boolean;
    };
    message?: string;
  };

  if (!payload?.data?.user) {
    throw new AuthApiError("Unexpected authentication response from server.", 500);
  }

  return {
    user: payload.data.user,
    is_new_user: Boolean(payload.data.is_new_user),
    onboarding_completed: Boolean(payload.data.onboarding_completed),
    message: payload.message || "Authentication successful",
  };
}

export async function getAuthenticatedCandidate(): Promise<MeResult | null> {
  const baseUrl = getAuthApiBaseUrl();
  if (!baseUrl) return null;

  try {
    const res = await fetch(`${baseUrl}/api/v1/me`, {
      method: "GET",
      credentials: "include",
      cache: "no-store",
      headers: {
        Accept: "application/json",
      },
    });

    if (res.status === 401 || !res.ok) {
      return null;
    }

    const payload = (await res.json()) as {
      data?: MeResult;
    };

    return payload?.data?.user ? payload.data : null;
  } catch {
    return null;
  }
}

export async function logoutCandidate(): Promise<void> {
  const baseUrl = requireApiBaseUrl();

  const res = await fetch(`${baseUrl}/api/v1/auth/logout`, {
    method: "POST",
    credentials: "include",
    headers: {
      Accept: "application/json",
    },
  });

  if (!res.ok && res.status !== 401) {
    throw await parseAuthErrorResponse(res);
  }
}
