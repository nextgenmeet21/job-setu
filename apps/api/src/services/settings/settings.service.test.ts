import { describe, expect, it } from "vitest";
import {
  DEFAULT_SITE_SETTINGS,
  STATIC_PAGE_SLUGS,
} from "./settings.service.js";

describe("SettingsService defaults", () => {
  it("exposes expected static page slugs and non-government affiliation disclaimer", () => {
    expect(STATIC_PAGE_SLUGS).toEqual([
      "about",
      "privacy",
      "terms",
      "disclaimer",
      "contact",
    ]);
    expect(DEFAULT_SITE_SETTINGS.site_name).toBe("Job Setu");
    expect(DEFAULT_SITE_SETTINGS.disclaimer_text.toLowerCase()).toContain(
      "not affiliated with any government",
    );
  });
});
