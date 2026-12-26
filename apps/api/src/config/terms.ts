export const CURRENT_TERMS_VERSION = "1.0";

export interface TermsConsentFields {
  termsAcceptedAt?: Date | string | null;
  termsVersion?: string | null;
}

export function hasAcceptedCurrentTerms(
  user?: TermsConsentFields | null,
): boolean {
  if (!user) return false;
  return Boolean(
    user.termsAcceptedAt && user.termsVersion === CURRENT_TERMS_VERSION,
  );
}
