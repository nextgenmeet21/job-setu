import { describe, expect, it } from "vitest";
import { publicJobsQuerySchema } from "./jobs.validator.js";

describe("publicJobsQuerySchema organisation filters", () => {
  it("defaults both filters to empty", () => {
    const query = publicJobsQuerySchema.parse({});
    expect(query.organisation).toBe("");
    expect(query.organisation_type).toBe("");
  });

  it("accepts and trims slugs", () => {
    const query = publicJobsQuerySchema.parse({ organisation: " upsc ", organisation_type: "psu" });
    expect(query.organisation).toBe("upsc");
    expect(query.organisation_type).toBe("psu");
  });
});
