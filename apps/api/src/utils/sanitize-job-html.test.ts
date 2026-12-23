import { describe, expect, it } from "vitest";
import { sanitizeJobHtml } from "./sanitize-job-html.js";

describe("sanitizeJobHtml", () => {
  it("removes scripts, event handlers and javascript links", () => {
    const out = sanitizeJobHtml(
      '<p onclick="x()">Hi<script>alert(1)</script><a href="javascript:alert(1)">a</a></p>',
    );
    expect(out).not.toMatch(/script|onclick|javascript:/);
  });

  it("leaves plain text unchanged", () => {
    expect(sanitizeJobHtml("Age < 30 & B.Tech")).toBe("Age < 30 & B.Tech");
  });
});
