import { describe, expect, it } from "vitest";
import { sanitizeJobHtml } from "./sanitize-job-html.js";

describe("sanitizeJobHtml", () => {
  it("removes scripts, event handlers and javascript links", () => {
    const out = sanitizeJobHtml(
      '<p onclick="x()">Hi<script>alert(1)</script><a href="javascript:alert(1)">a</a></p>',
    );
    expect(out).not.toMatch(/script|onclick|javascript:/);
  });

  it("strips entity-obfuscated javascript URLs and disallowed elements while keeping safe links", () => {
    const out = sanitizeJobHtml(
      '<div style="color:red"><img src=x onerror=alert(1)><a href="&#106;avascript:alert(1)">bad</a><a href="https://nic.in/apply">Official Link</a></div>',
    );
    expect(out).not.toMatch(/javascript:|onerror|<img|<div/i);
    expect(out).toContain(
      '<a href="https://nic.in/apply" target="_blank" rel="noopener noreferrer">Official Link</a>',
    );
  });

  it("leaves plain text unchanged", () => {
    expect(sanitizeJobHtml("Age < 30 & B.Tech")).toBe("Age < 30 & B.Tech");
  });
});
