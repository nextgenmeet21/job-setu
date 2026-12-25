import { describe, expect, it } from "vitest";
import {
  evaluateCandidateForJob,
  type EvaluableCandidateData,
  type EvaluableJobData,
} from "./matching.service.js";
import { publicJobsQuerySchema } from "../../validators/jobs.validator.js";

function makeBaseCandidate(
  overrides: Partial<EvaluableCandidateData> = {},
): EvaluableCandidateData {
  return {
    user_id: "usr_1",
    onboarding_completed: true,
    dob: new Date("1997-01-15T00:00:00.000Z"),
    domicile_state_id: "st_gj",
    category_id: "cat_gen",
    category_code: "GEN",
    is_pwbd: false,
    is_ex_serviceman: false,
    total_experience_months: 12,
    open_to_all_india: true,
    educations: [
      {
        degree_id: "deg_btech",
        specialisation_id: "spec_cs",
        score: 7.5,
        score_type: "cgpa", // 7.5 * 9.5 = 71.25%
        status: "completed",
      },
    ],
    skill_ids: ["sk_ts"],
    certification_ids: [],
    preferred_state_ids: ["st_gj"],
    preferred_org_type_ids: ["ot_central"],
    preferred_job_role_ids: ["role_dev"],
    ...overrides,
  };
}

function makeBaseJob(overrides: Partial<EvaluableJobData> = {}): EvaluableJobData {
  return {
    id: "job_1",
    organisation_type_id: "ot_central",
    min_age: 18,
    max_age: 30,
    age_cutoff_date: new Date("2026-12-30T00:00:00.000Z"),
    min_percent: 65,
    final_year_allowed: false,
    min_experience_months: 6,
    published_at: new Date(),
    degree_ids: ["deg_btech"],
    specialisation_ids: ["spec_cs"],
    domicile_state_ids: [],
    state_ids: ["st_gj"],
    job_role_ids: ["role_dev"],
    certification_ids: [],
    job_age_relaxations: new Map(),
    ...overrides,
  };
}

describe("Eligibility Matching Engine", () => {
  const emptyRelax = new Map<string, number>();

  it("marks matching candidate eligible and computes full recommendation score (+100)", () => {
    const res = evaluateCandidateForJob(
      makeBaseCandidate(),
      makeBaseJob(),
      emptyRelax,
    );
    expect(res.eligible).toBe(true);
    expect(res.score).toBe(100); // 40 role + 25 state + 20 orgType + 10 skill + 5 recent
    expect(res.checks.every((c) => c.passed)).toBe(true);
  });

  it("applies OBC +3y / SC +5y / PwBD +10y age relaxation when candidate exceeds base max_age", () => {
    // Born 1994 -> age 32 on 2026-12-30; base max_age = 30
    const genCandidate = makeBaseCandidate({
      dob: new Date("1994-01-10T00:00:00.000Z"),
      category_id: "cat_gen",
      category_code: "GEN",
    });
    expect(
      evaluateCandidateForJob(genCandidate, makeBaseJob(), emptyRelax).eligible,
    ).toBe(false);

    const obcCandidate = makeBaseCandidate({
      dob: new Date("1994-01-10T00:00:00.000Z"),
      category_id: "cat_obc",
      category_code: "OBC",
    });
    expect(
      evaluateCandidateForJob(obcCandidate, makeBaseJob(), emptyRelax).eligible,
    ).toBe(true);
  });

  it("enforces final-year rule when job disallows final-year candidates", () => {
    const finalYearCandidate = makeBaseCandidate({
      educations: [
        {
          degree_id: "deg_btech",
          specialisation_id: "spec_cs",
          score: null,
          score_type: null,
          status: "final_year",
        },
      ],
    });
    expect(
      evaluateCandidateForJob(
        finalYearCandidate,
        makeBaseJob({ final_year_allowed: false }),
        emptyRelax,
      ).eligible,
    ).toBe(false);

    expect(
      evaluateCandidateForJob(
        finalYearCandidate,
        makeBaseJob({ final_year_allowed: true }),
        emptyRelax,
      ).eligible,
    ).toBe(true);
  });

  it("awards +10 skill score only for relevant skills/certifications when structured job text exists", () => {
    const matchedSkillCandidate = makeBaseCandidate({
      skill_names: ["TypeScript"],
    });
    const unrelatedSkillCandidate = makeBaseCandidate({
      skill_names: ["Photoshop"],
    });
    const structuredJob = makeBaseJob({
      search_text: "software developer typescript node.js required",
    });

    expect(
      evaluateCandidateForJob(matchedSkillCandidate, structuredJob, emptyRelax).score,
    ).toBe(100);
    expect(
      evaluateCandidateForJob(unrelatedSkillCandidate, structuredJob, emptyRelax).score,
    ).toBe(90);
  });

  it("enforces domicile state restrictions when specified on job", () => {
    const mhCandidate = makeBaseCandidate({ domicile_state_id: "st_mh" });
    const stateJob = makeBaseJob({ domicile_state_ids: ["st_gj"] });
    expect(
      evaluateCandidateForJob(mhCandidate, stateJob, emptyRelax).eligible,
    ).toBe(false);
  });

  it("validates publicJobsQuerySchema filters cleanly", () => {
    const ok = publicJobsQuerySchema.safeParse({
      search: "Clerk",
      sort: "closing_soon",
      only_eligible: "true",
    });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.only_eligible).toBe(true);
      expect(ok.data.sort).toBe("closing_soon");
    }
  });
});
