import {
  buildConsentRedirectUrl,
  isTermsConsentRequiredError,
} from "./consent-redirect";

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
  terms_accepted_at?: string | null;
  terms_version?: string | null;
  terms_accepted?: boolean;
}

export const CURRENT_TERMS_VERSION = "1.0";

/** Checks whether the candidate has accepted the current Terms & Privacy version. */
export function isCandidateTermsAccepted(
  user: AuthUser | null | undefined,
): boolean {
  if (!user) return false;
  if (typeof user.terms_accepted === "boolean") return user.terms_accepted;
  return Boolean(
    user.terms_accepted_at && user.terms_version === CURRENT_TERMS_VERSION,
  );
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

const ACTIVE_PORTAL_STORAGE_KEY = "jobsetu_active_portal";
const PORTAL_STATE_EVENT = "jobsetu:portal-state";

/** Marks that an onboarded candidate session is active in this browser. */
export function markCandidatePortalActive(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(ACTIVE_PORTAL_STORAGE_KEY, "1");
    window.dispatchEvent(new Event(PORTAL_STATE_EVENT));
  } catch {
    // ignore storage errors
  }
}

/** Clears the local active candidate portal marker on sign-out or session loss. */
export function clearCandidatePortalActive(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(ACTIVE_PORTAL_STORAGE_KEY);
    window.dispatchEvent(new Event(PORTAL_STATE_EVENT));
  } catch {
    // ignore storage errors
  }
}

/** Checks whether the browser has an active candidate portal session hint. */
export function isCandidatePortalHintActive(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(ACTIVE_PORTAL_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

/** Subscribes to changes in the local active candidate portal session marker. */
export function subscribeCandidatePortalState(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === ACTIVE_PORTAL_STORAGE_KEY) {
      onStoreChange();
    }
  };
  window.addEventListener(PORTAL_STATE_EVENT, onStoreChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(PORTAL_STATE_EVENT, onStoreChange);
    window.removeEventListener("storage", onStorage);
  };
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
    // In a deployed browser, call our own origin (see rewrites in next.config.ts).
    if (
      typeof window !== "undefined" &&
      !["localhost", "127.0.0.1"].includes(window.location.hostname)
    ) {
      return window.location.origin;
    }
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

  // Centrally redirect authenticated candidates to /consent on 403 TERMS_CONSENT_REQUIRED
  if (
    typeof window !== "undefined" &&
    isTermsConsentRequiredError(res.status, fieldErrors)
  ) {
    const currentPath = `${window.location.pathname}${window.location.search}`;
    const isAuthOrConsentPage =
      window.location.pathname.startsWith("/consent") ||
      window.location.pathname.startsWith("/login");
    if (!isAuthOrConsentPage && !consentRedirectPending) {
      consentRedirectPending = true;
      window.location.replace(buildConsentRedirectUrl(currentPath));
    }
  }

  return new AuthApiError(message, res.status, {
    code: firstCode,
    retryAfterSeconds,
    fieldErrors,
  });
}

let consentRedirectPending = false;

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

let inFlightMePromise: Promise<MeResult | null> | null = null;
let cachedMeResult: { data: MeResult | null; expiresAt: number } | null = null;
const ME_CACHE_TTL_MS = 10_000;

export function invalidateAuthSessionCache(): void {
  inFlightMePromise = null;
  cachedMeResult = null;
}

export async function getAuthenticatedCandidate(): Promise<MeResult | null> {
  const baseUrl = getAuthApiBaseUrl();
  if (!baseUrl) return null;

  const now = Date.now();
  if (cachedMeResult && cachedMeResult.expiresAt > now) {
    return cachedMeResult.data;
  }

  if (inFlightMePromise) {
    return inFlightMePromise;
  }

  inFlightMePromise = (async () => {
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
        clearCandidatePortalActive();
        cachedMeResult = { data: null, expiresAt: Date.now() + 30_000 };
        return null;
      }

      const payload = (await res.json()) as {
        data?: MeResult;
      };

      if (!payload?.data?.user) {
        clearCandidatePortalActive();
        cachedMeResult = { data: null, expiresAt: Date.now() + 30_000 };
        return null;
      }

      if (isCandidateVerified(payload.data.user)) {
        markCandidatePortalActive();
      } else {
        clearCandidatePortalActive();
      }

      cachedMeResult = {
        data: payload.data,
        expiresAt: Date.now() + ME_CACHE_TTL_MS,
      };
      return payload.data;
    } catch {
      return null;
    } finally {
      inFlightMePromise = null;
    }
  })();

  return inFlightMePromise;
}

export async function logoutAllCandidates(): Promise<{ revoked_count?: number }> {
  invalidateAuthSessionCache();
  clearCandidatePortalActive();
  const baseUrl = requireApiBaseUrl();

  const res = await fetch(`${baseUrl}/api/v1/auth/logout-all`, {
    method: "POST",
    credentials: "include",
    headers: {
      Accept: "application/json",
    },
  });

  if (!res.ok) {
    throw await parseAuthErrorResponse(res);
  }
  const body = (await res.json().catch(() => ({}))) as {
    data?: { revoked_count?: number };
  };
  return body.data ?? {};
}

export async function acceptCandidateTermsConsent(
  version: string = CURRENT_TERMS_VERSION,
): Promise<{
  terms_accepted_at: string | null;
  terms_version: string | null;
  terms_accepted: boolean;
}> {
  invalidateAuthSessionCache();
  const baseUrl = requireApiBaseUrl();

  const res = await fetch(`${baseUrl}/api/v1/me/consent`, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ version }),
  });

  if (!res.ok) {
    throw await parseAuthErrorResponse(res);
  }

  const payload = (await res.json()) as {
    data?: {
      terms_accepted_at: string | null;
      terms_version: string | null;
      terms_accepted: boolean;
    };
  };
  return (
    payload.data ?? {
      terms_accepted_at: new Date().toISOString(),
      terms_version: version,
      terms_accepted: true,
    }
  );
}

export async function logoutCandidate(): Promise<void> {
  invalidateAuthSessionCache();
  clearCandidatePortalActive();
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

export async function loginWithGoogleIdToken(
  idToken: string,
): Promise<VerifyOtpResult> {
  const baseUrl = requireApiBaseUrl();

  const res = await fetch(`${baseUrl}/api/v1/auth/google`, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      id_token: idToken.trim(),
      device_name: getWebDeviceName(),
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
    throw new AuthApiError("Unexpected Google authentication response.", 500);
  }

  invalidateAuthSessionCache();
  if (payload.data.onboarding_completed) {
    markCandidatePortalActive();
  }

  return {
    user: payload.data.user,
    is_new_user: Boolean(payload.data.is_new_user),
    onboarding_completed: Boolean(payload.data.onboarding_completed),
    message: payload.message || "Google sign-in successful",
  };
}

export async function loginWithAppleIdToken(input: {
  identity_token: string;
  first_name?: string;
  last_name?: string;
}): Promise<VerifyOtpResult> {
  const baseUrl = requireApiBaseUrl();

  const res = await fetch(`${baseUrl}/api/v1/auth/apple`, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      identity_token: input.identity_token.trim(),
      ...(input.first_name ? { first_name: input.first_name } : {}),
      ...(input.last_name ? { last_name: input.last_name } : {}),
      device_name: getWebDeviceName(),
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
    throw new AuthApiError("Unexpected Apple authentication response.", 500);
  }

  invalidateAuthSessionCache();
  if (payload.data.onboarding_completed) {
    markCandidatePortalActive();
  }

  return {
    user: payload.data.user,
    is_new_user: Boolean(payload.data.is_new_user),
    onboarding_completed: Boolean(payload.data.onboarding_completed),
    message: payload.message || "Apple sign-in successful",
  };
}

export async function deleteCandidateAccount(): Promise<void> {
  const baseUrl = requireApiBaseUrl();

  const res = await fetch(`${baseUrl}/api/v1/me`, {
    method: "DELETE",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ confirm: true }),
  });

  if (!res.ok) {
    throw await parseAuthErrorResponse(res);
  }

  invalidateAuthSessionCache();
  clearCandidatePortalActive();
}
