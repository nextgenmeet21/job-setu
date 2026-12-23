import { adminCandidatesQuerySchema } from "../../validators/admin-panel.validator.js";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { Types } from "mongoose";
import {
  adminCsvImportSchema,
  adminJobBodySchema,
  adminOrganisationBodySchema,
} from "../../validators/admin-panel.validator.js";
import { parseCsvText, AdminPanelService } from "./admin-panel.service.js";
import {
  CandidateProfile,
  CandidatePreference,
  City,
  Job,
  JobDegree,
  JobDomicileState,
  JobMatch,
  JobPost,
  JobState,
  SavedJob,
  Organisation,
  OrganisationType,
  Category,
  State,
  User,
} from "../../models/index.js";
import { activityLogRepository } from "../../repositories/index.js";
import { authService } from "../auth/auth.service.js";
import { AuthError } from "../auth/auth.types.js";

describe("Admin Panel Validators & CSV Parser", () => {
  const validId = new Types.ObjectId().toString();

  it("validates organisation payload", () => {
    const ok = adminOrganisationBodySchema.safeParse({
      name: "ISRO",
      organisation_type_id: validId,
      website: "https://www.isro.gov.in",
    });
    expect(ok.success).toBe(true);

    const badUrl = adminOrganisationBodySchema.safeParse({
      name: "ISRO",
      organisation_type_id: validId,
      website: "ftp://isro.gov.in",
    });
    expect(badUrl.success).toBe(false);
  });

  it("enforces age and salary range bounds in job payload", () => {
    const badSalary = adminJobBodySchema.safeParse({
      title: "Scientist SC (CS)",
      organisation_id: validId,
      salary_min: 80000,
      salary_max: 40000,
    });
    expect(badSalary.success).toBe(false);

    const badAge = adminJobBodySchema.safeParse({
      title: "Scientist SC (CS)",
      organisation_id: validId,
      min_age: 35,
      max_age: 25,
    });
    expect(badAge.success).toBe(false);

    const validJob = adminJobBodySchema.safeParse({
      title: "Scientist SC (CS)",
      organisation_id: validId,
      min_age: 18,
      max_age: 30,
      salary_min: 56100,
      salary_max: 177500,
      status: "published",
    });
    expect(validJob.success).toBe(true);
  });

  it("parses RFC-4180 CSV with quoted commas and pipe lists", () => {
    const csv = `title,organisation_slug,total_vacancies,degrees
"Scientist, CS",isro,45,"be-btech|mca"
"IT Officer",sbi,120,"be-btech"`;

    const parsed = parseCsvText(csv);
    expect(parsed.headers).toEqual([
      "title",
      "organisation_slug",
      "total_vacancies",
      "degrees",
    ]);
    expect(parsed.rows).toHaveLength(2);
    expect(parsed.rows[0].title).toBe("Scientist, CS");
    expect(parsed.rows[0].degrees).toBe("be-btech|mca");
    expect(parsed.rows[1].total_vacancies).toBe("120");
  });

  it("validates CSV import payload", () => {
    expect(
      adminCsvImportSchema.safeParse({
        csv_text: "title,organisation_slug\nTest Job,isro",
        preview: true,
      }).success,
    ).toBe(true);
  });
});

describe("AdminPanelService", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("rejects creating organisation with invalid organisation_type_id", async () => {
    const service = new AdminPanelService();
    vi.spyOn(OrganisationType, "exists").mockResolvedValue(null);

    await expect(
      service.createOrganisation(
        {
          name: "CDAC",
          slug: "cdac",
          organisation_type_id: new Types.ObjectId().toString(),
          state_id: null,
          logo: null,
          website: "https://www.cdac.in",
        },
        { adminId: new Types.ObjectId() },
      ),
    ).rejects.toMatchObject({ statusCode: 400, field: "organisation_type_id" });
  });

  it("preserves existing published job slug on update per PRD SEO rule", async () => {
    const service = new AdminPanelService();
    const jobId = new Types.ObjectId();
    const orgId = new Types.ObjectId();
    const adminId = new Types.ObjectId();

    vi.spyOn(Job, "findOne").mockResolvedValue({
      _id: jobId,
      slug: "isro-scientist-cs-2026",
      published_at: new Date("2026-12-01"),
      meta_title: "Old Title",
      meta_description: null,
    } as never);
    vi.spyOn(Organisation, "exists").mockResolvedValue({ _id: orgId } as never);
    const jobUpdateSpy = vi.spyOn(Job, "updateOne").mockResolvedValue({} as never);
    vi.spyOn(
      service as unknown as { syncJobRelations: () => Promise<void> },
      "syncJobRelations",
    ).mockResolvedValue(undefined);
    vi.spyOn(activityLogRepository, "logActivity").mockResolvedValue({} as never);
    vi.spyOn(service, "getHydratedJob").mockResolvedValue({
      id: jobId.toString(),
      slug: "isro-scientist-cs-2026",
    } as never);

    await service.updateJob(
      jobId.toString(),
      {
        title: "ISRO Updated Title",
        slug: "completely-different-slug",
        organisation_id: orgId.toString(),
        department: null,
        advt_no: null,
        notification_date: null,
        total_vacancies: 10,
        pay_scale: null,
        salary_min: null,
        salary_max: null,
        start_date: null,
        last_date: null,
        fee_last_date: null,
        exam_date_text: null,
        fee_text: null,
        min_age: null,
        max_age: null,
        age_cutoff_date: null,
        min_percent: null,
        final_year_allowed: false,
        min_experience_months: null,
        eligibility_html: null,
        selection_html: null,
        how_to_apply_html: null,
        notification_url: null,
        apply_url: null,
        official_website: null,
        meta_title: null,
        meta_description: null,
        status: "published",
        is_featured: false,
        degree_ids: [],
        specialisation_ids: [],
        state_ids: [],
        domicile_state_ids: [],
        job_role_ids: [],
        certification_ids: [],
        posts: [],
        age_relaxations: [],
      },
      { adminId },
    );

    const updateSet = (jobUpdateSpy.mock.calls[0]?.[1] as { $set: { slug: string } })
      ?.$set;
    expect(updateSet.slug).toBe("isro-scientist-cs-2026");
  });

  it("blocks deleting organisation when active jobs reference it", async () => {
    const service = new AdminPanelService();
    vi.spyOn(Job, "countDocuments").mockResolvedValue(2);

    await expect(
      service.deleteOrganisation(new Types.ObjectId().toString(), {
        adminId: new Types.ObjectId(),
      }),
    ).rejects.toMatchObject({ statusCode: 409 });
  });

  it("blocks deleting a master record that is still referenced", async () => {
    const service = new AdminPanelService();
    vi.spyOn(City, "countDocuments").mockResolvedValue(3 as never);
    vi.spyOn(Organisation, "countDocuments").mockResolvedValue(1 as never);
    vi.spyOn(JobState, "countDocuments").mockResolvedValue(0 as never);
    vi.spyOn(JobDomicileState, "countDocuments").mockResolvedValue(0 as never);
    vi.spyOn(CandidateProfile, "countDocuments").mockResolvedValue(0 as never);
    vi.spyOn(CandidatePreference, "countDocuments").mockResolvedValue(0 as never);
    const updateSpy = vi.spyOn(State, "findOneAndDelete");

    await expect(
      service.deleteMasterItem("states", new Types.ObjectId().toString(), {
        adminId: new Types.ObjectId(),
      }),
    ).rejects.toMatchObject({
      statusCode: 409,
      message: expect.stringContaining("3 city/cities, 1 organisation(s)"),
    });
    expect(updateSpy).not.toHaveBeenCalled();
  });

  it("hard-deletes an unreferenced master record and logs it", async () => {
    const service = new AdminPanelService();
    const stateId = new Types.ObjectId();
    vi.spyOn(City, "countDocuments").mockResolvedValue(0 as never);
    vi.spyOn(Organisation, "countDocuments").mockResolvedValue(0 as never);
    vi.spyOn(JobState, "countDocuments").mockResolvedValue(0 as never);
    vi.spyOn(JobDomicileState, "countDocuments").mockResolvedValue(0 as never);
    vi.spyOn(CandidateProfile, "countDocuments").mockResolvedValue(0 as never);
    vi.spyOn(CandidatePreference, "countDocuments").mockResolvedValue(0 as never);
    vi.spyOn(State, "findOneAndDelete").mockReturnValue({
      lean: () => Promise.resolve({ _id: stateId, name: "Goa" }),
    } as never);
    const logSpy = vi
      .spyOn(activityLogRepository, "logActivity")
      .mockResolvedValue({} as never);

    await service.deleteMasterItem("states", stateId.toString(), {
      adminId: new Types.ObjectId(),
    });

    expect(logSpy).toHaveBeenCalledWith(
      expect.objectContaining({ action: "delete", subject_type: "State" }),
    );
  });

  it("hard-deletes a job and all rows that hang off it", async () => {
    const service = new AdminPanelService();
    const jobId = new Types.ObjectId();
    const findDelete = vi
      .spyOn(Job, "findOneAndDelete")
      .mockResolvedValue({ _id: jobId, title: "ISRO Scientist" } as never);
    const pivot = vi.spyOn(JobDegree, "deleteMany").mockResolvedValue({} as never);
    const posts = vi.spyOn(JobPost, "deleteMany").mockResolvedValue({} as never);
    const matches = vi.spyOn(JobMatch, "deleteMany").mockResolvedValue({} as never);
    const saved = vi.spyOn(SavedJob, "deleteMany").mockResolvedValue({} as never);
    vi.spyOn(activityLogRepository, "logActivity").mockResolvedValue({} as never);

    // Remaining pivot models are covered by the same Promise.all; stub them lazily.
    const models = await import("../../models/index.js");
    for (const m of [
      models.JobSpecialisation,
      models.JobState,
      models.JobDomicileState,
      models.JobRoleLink,
      models.JobCertification,
      models.JobAgeRelaxation,
    ]) {
      vi.spyOn(m, "deleteMany").mockResolvedValue({} as never);
    }

    await service.deleteJob(jobId.toString(), { adminId: new Types.ObjectId() });

    expect(findDelete).toHaveBeenCalledWith({ _id: jobId });
    for (const spy of [pivot, posts, matches, saved]) {
      expect(spy).toHaveBeenCalledWith({ job_id: jobId });
    }
  });

  it("updates candidate status and logs admin activity", async () => {
    const service = new AdminPanelService();
    const userId = new Types.ObjectId();
    const adminId = new Types.ObjectId();

    vi.spyOn(User, "findOneAndUpdate").mockResolvedValue({
      _id: userId,
      email: "user@example.com",
      status: "active",
    } as never);
    const logSpy = vi
      .spyOn(activityLogRepository, "logActivity")
      .mockResolvedValue({} as never);

    const res = await service.updateCandidateStatus(
      userId.toString(),
      "active",
      { adminId },
    );

    expect(res.status).toBe("active");
    expect(logSpy).toHaveBeenCalledTimes(1);
  });

  it("deletes a candidate through the account-deletion flow and logs it", async () => {
    const service = new AdminPanelService();
    const userId = new Types.ObjectId();
    const adminId = new Types.ObjectId();
    const scheduled = new Date("2027-01-20T00:00:00.000Z");

    vi.spyOn(User, "findOne").mockReturnValue({
      select: () => ({ lean: async () => ({ _id: userId, email: "gone@example.com" }) }),
    } as never);
    const deleteSpy = vi.spyOn(authService, "deleteAccount").mockResolvedValue({
      deleted: true,
      deletion_scheduled_at: scheduled,
    } as never);
    const logSpy = vi
      .spyOn(activityLogRepository, "logActivity")
      .mockResolvedValue({} as never);

    const res = await service.deleteCandidate(userId.toString(), { adminId });

    expect(deleteSpy).toHaveBeenCalledTimes(1);
    expect(res).toMatchObject({ id: userId.toString(), deleted: true });
    expect(logSpy).toHaveBeenCalledWith(
      expect.objectContaining({ action: "delete", subject_type: "Candidate" }),
    );
  });

  it("returns 404 when deleting a missing or already deleted candidate", async () => {
    const service = new AdminPanelService();
    const userId = new Types.ObjectId();

    vi.spyOn(User, "findOne").mockReturnValue({
      select: () => ({ lean: async () => null }),
    } as never);
    await expect(
      service.deleteCandidate(userId.toString(), { adminId: new Types.ObjectId() }),
    ).rejects.toMatchObject({ statusCode: 404 });

    vi.spyOn(User, "findOne").mockReturnValue({
      select: () => ({ lean: async () => ({ _id: userId, email: "x@example.com" }) }),
    } as never);
    vi.spyOn(authService, "deleteAccount").mockRejectedValue(new AuthError("already"));
    await expect(
      service.deleteCandidate(userId.toString(), { adminId: new Types.ObjectId() }),
    ).rejects.toMatchObject({ statusCode: 404 });
  });

  it("exports candidates as CSV and neutralises formula injection", async () => {
    const service = new AdminPanelService();
    const userId = new Types.ObjectId();
    const stateId = new Types.ObjectId();

    vi.spyOn(User, "find").mockReturnValue({
      sort: () => ({
        limit: () => ({
          lean: async () => [
            {
              _id: userId,
              name: '=HYPERLINK("http://evil")',
              email: "a@example.com",
              status: "active",
              onboarding_completed_at: new Date(),
              createdAt: new Date("2026-12-01T00:00:00.000Z"),
              last_login_at: null,
            },
          ],
        }),
      }),
    } as never);
    vi.spyOn(CandidateProfile, "find").mockReturnValue({
      lean: async () => [
        { user_id: userId, completion_percent: 80, domicile_state_id: stateId, category_id: null },
      ],
    } as never);
    vi.spyOn(State, "find").mockReturnValue({
      select: () => ({ lean: async () => [{ _id: stateId, name: "Gujarat" }] }),
    } as never);
    vi.spyOn(Category, "find").mockReturnValue({
      select: () => ({ lean: async () => [] }),
    } as never);

    const csv = await service.exportCandidatesCsv({});
    const [header, row] = csv.split("\r\n");

    expect(header).toContain('"Email"');
    expect(row).toContain("\"'=HYPERLINK(");
    expect(row).toContain('"Gujarat"');
    expect(row).toContain('"80"');
  });

  it("computes IST window bounds including today start through +7 days end", () => {
    const service = new AdminPanelService() as unknown as {
      getIstWindowBounds: (now: Date) => {
        todayStartIst: Date;
        sevenDaysEndIst: Date;
        dayKeys30: string[];
      };
    };

    // 2026-12-17 11:30 IST = 2026-12-17 06:00 UTC
    const bounds = service.getIstWindowBounds(new Date("2026-12-17T06:00:00.000Z"));
    expect(bounds.todayStartIst.toISOString()).toBe("2026-12-16T18:30:00.000Z");
    expect(bounds.sevenDaysEndIst.toISOString()).toBe("2026-12-24T18:29:59.999Z");
    expect(bounds.dayKeys30).toHaveLength(30);
    expect(bounds.dayKeys30[29]).toBe("2026-12-17");
  });
});

describe("Admin list filters", () => {
  it("accepts candidate signup dates and rejects malformed ones", () => {
    expect(adminCandidatesQuerySchema.safeParse({ signup_from: "2026-12-01" }).success).toBe(true);
    expect(adminCandidatesQuerySchema.safeParse({ signup_from: "01/12/2026" }).success).toBe(false);
  });
});
