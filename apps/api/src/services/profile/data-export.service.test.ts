import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  user: null as Record<string, unknown> | null,
  selects: [] as string[],
  filters: [] as Array<Record<string, unknown>>,
}));

vi.mock("../../models/index.js", () => {
  const query = (result: unknown) => {
    const chain = {
      select: (fields: string) => {
        state.selects.push(fields);
        return chain;
      },
      populate: () => chain,
      sort: () => chain,
      lean: () => Promise.resolve(result),
    };
    return chain;
  };
  const model = (one: () => unknown) => ({
    findOne: (filter: Record<string, unknown>) => {
      state.filters.push(filter);
      return query(one());
    },
    find: (filter: Record<string, unknown>) => {
      state.filters.push(filter);
      return query([]);
    },
  });
  const empty = () => model(() => null);
  return {
    User: model(() => state.user),
    CandidateCertification: empty(),
    CandidateEducation: empty(),
    CandidateExperience: empty(),
    CandidatePreference: empty(),
    CandidateProfile: empty(),
    CandidateSkill: empty(),
    Device: empty(),
    JobAlertSubscription: empty(),
    JobMatch: empty(),
    Notification: empty(),
    NotificationSetting: empty(),
    Resume: empty(),
    SavedJob: empty(),
    SocialAccount: empty(),
  };
});

const { buildCandidateDataExport } = await import("./data-export.service.js");

const userId = "507f1f77bcf86cd799439011";

describe("buildCandidateDataExport", () => {
  beforeEach(() => {
    state.user = { email: "a@example.com", email_verified_at: new Date() };
    state.selects.length = 0;
    state.filters.length = 0;
  });

  it("never selects secrets or internal fields", async () => {
    await buildCandidateDataExport(userId);
    const fields = state.selects.join(" ").split(" ");
    for (const secret of ["path", "fcm_token", "provider_user_id"]) {
      expect(fields).not.toContain(secret);
    }
  });

  it("scopes every query to the candidate", async () => {
    await buildCandidateDataExport(userId);
    for (const filter of state.filters) {
      const owner = filter.user_id ?? filter._id ?? filter.email;
      expect([userId, "a@example.com"]).toContain(String(owner));
    }
  });

  it("skips email-based job alerts for an unverified email", async () => {
    state.user = { email: "a@example.com", email_verified_at: null };
    await buildCandidateDataExport(userId);
    expect(state.filters.some((filter) => "email" in filter)).toBe(false);
  });

  it("rejects a missing account", async () => {
    state.user = null;
    await expect(buildCandidateDataExport(userId)).rejects.toThrow(
      "Candidate account not found.",
    );
  });
});
