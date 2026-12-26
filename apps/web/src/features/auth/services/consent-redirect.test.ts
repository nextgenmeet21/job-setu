import assert from "node:assert/strict";
import {
  buildConsentRedirectUrl,
  isTermsConsentRequiredError,
  sanitizeReturnPath,
} from "./consent-redirect";

// Safe same-site relative paths allowed
assert.equal(sanitizeReturnPath("/saved"), "/saved");
assert.equal(sanitizeReturnPath("/profile"), "/profile");
assert.equal(
  sanitizeReturnPath("/settings/notifications"),
  "/settings/notifications",
);
assert.equal(
  sanitizeReturnPath("/dashboard/jobs?sort=closing_soon"),
  "/dashboard/jobs?sort=closing_soon",
);
assert.equal(
  sanitizeReturnPath("/jobs/test-it-officer-2027"),
  "/jobs/test-it-officer-2027",
);

// Open redirects and loops rejected
assert.equal(sanitizeReturnPath("https://evil.example/phish"), "/dashboard");
assert.equal(sanitizeReturnPath("http://evil.example"), "/dashboard");
assert.equal(sanitizeReturnPath("//evil.example/x"), "/dashboard");
assert.equal(sanitizeReturnPath("/\\evil.example"), "/dashboard");
assert.equal(sanitizeReturnPath("javascript:alert(1)"), "/dashboard");
assert.equal(sanitizeReturnPath("/consent"), "/dashboard");
assert.equal(sanitizeReturnPath("/consent?returnTo=/saved"), "/dashboard");
assert.equal(sanitizeReturnPath("/login"), "/dashboard");
assert.equal(sanitizeReturnPath(""), "/dashboard");
assert.equal(sanitizeReturnPath(null), "/dashboard");

// Redirect URL builder
assert.equal(
  buildConsentRedirectUrl("/saved"),
  "/consent?returnTo=%2Fsaved",
);
assert.equal(buildConsentRedirectUrl("https://evil.example"), "/consent");
assert.equal(buildConsentRedirectUrl("/consent"), "/consent");

// Error detection
assert.equal(
  isTermsConsentRequiredError(403, [{ code: "TERMS_CONSENT_REQUIRED" }]),
  true,
);
assert.equal(isTermsConsentRequiredError(403, [{ code: "FORBIDDEN" }]), false);
assert.equal(
  isTermsConsentRequiredError(401, [{ code: "TERMS_CONSENT_REQUIRED" }]),
  false,
);
assert.equal(isTermsConsentRequiredError(403, []), false);

console.log("consent-redirect tests passed (19/19)");
