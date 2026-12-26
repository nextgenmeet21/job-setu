/**
 * Safely normalises a post-consent return path so only same-site relative paths
 * are allowed (blocks open redirects like "//evil.com", "https://...", or loops
 * back to "/consent" or "/login").
 */
export function sanitizeReturnPath(
  raw?: string | null,
  fallback = "/dashboard",
): string {
  if (!raw || typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/")) return fallback;
  if (trimmed.startsWith("//") || trimmed.startsWith("/\\")) return fallback;
  if (/[\u0000-\u001F\u007F]/.test(trimmed)) return fallback;

  const pathOnly = trimmed.split(/[?#]/)[0] ?? "";
  if (
    pathOnly === "/consent" ||
    pathOnly.startsWith("/consent/") ||
    pathOnly === "/login" ||
    pathOnly.startsWith("/login/")
  ) {
    return fallback;
  }

  return trimmed;
}

export function buildConsentRedirectUrl(currentPath?: string | null): string {
  const safeTarget = sanitizeReturnPath(currentPath, "");
  return safeTarget
    ? `/consent?returnTo=${encodeURIComponent(safeTarget)}`
    : "/consent";
}

export function isTermsConsentRequiredError(
  status: number,
  fieldErrors?: Array<{ code?: string }>,
): boolean {
  if (status !== 403) return false;
  return Boolean(
    fieldErrors?.some((item) => item.code === "TERMS_CONSENT_REQUIRED"),
  );
}
