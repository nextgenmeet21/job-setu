import { beforeEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";
import {
  basicProfileSchema,
  categoryProfileSchema,
  educationBodySchema,
  experienceBodySchema,
  preferencesProfileSchema,
  skillsProfileSchema,
} from "../../validators/profile.validator.js";
import { ProfileService } from "./profile.service.js";
import { ProfileValidationError } from "./profile.types.js";
import {
  CandidateCertification,
  CandidateEducation,
  CandidateExperience,
  CandidatePreference,
  CandidateProfile,
  CandidateSkill,
  Resume,
  State,
  User,
} from "../../models/index.js";
import { candidateProfileRepository } from "../../repositories/index.js";

describe("Profile Validators", () => {
  const validId = new Types.ObjectId().toString();

  it("validates basic profile details", () => {
    const valid = basicProfileSchema.safeParse({
      name: "Meet Patel",
      dob: "1999-05-14",
      gender: "male",
      mobile: "9876543210",
      domicile_state_id: validId,
      city_id: "",
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.city_id).toBeNull();
    }

    const badMobile = basicProfileSchema.safeParse({
      name: "Meet Patel",
      dob: "1999-05-14",
      gender: "male",
      mobile: "12345",
      domicile_state_id: validId,
    });
    expect(badMobile.success).toBe(false);
  });

  it("requires pwbd_type when is_pwbd is true", () => {
    const missingType = categoryProfileSchema.safeParse({
      category_id: validId,
      is_pwbd: true,
      pwbd_type: "",
      is_ex_serviceman: false,
    });
    expect(missingType.success).toBe(false);

    const ok = categoryProfileSchema.safeParse({
      category_id: validId,
      is_pwbd: true,
      pwbd_type: "OH (Orthopedically Handicapped)",
      is_ex_serviceman: false,
    });
    expect(ok.success).toBe(true);
  });

  it("validates completed vs final_year education score rules", () => {
    const completedWithoutScore = educationBodySchema.safeParse({
      level: "Graduation",
      degree_id: validId,
      specialisation_id: validId,
      institution: "GTU Ahmedabad",
      passing_year: 2023,
      status: "completed",
    });
    expect(completedWithoutScore.success).toBe(false);

    const finalYearWithoutScore = educationBodySchema.safeParse({
      level: "Graduation",
      degree_id: validId,
      institution: "GTU Ahmedabad",
      passing_year: 2026,
      status: "final_year",
    });
    expect(finalYearWithoutScore.success).toBe(true);
  });

  it("validates experience date logic", () => {
    const missingEnd = experienceBodySchema.safeParse({
      organisation: "NIC",
      title: "Junior Developer",
      from: "2023-01-01",
      is_current: false,
    });
    expect(missingEnd.success).toBe(false);

    const currentJob = experienceBodySchema.safeParse({
      organisation: "NIC",
      title: "Junior Developer",
      from: "2023-01-01",
      to: null,
      is_current: true,
    });
    expect(currentJob.success).toBe(true);
  });

  it("requires states when open_to_all_india is false", () => {
    const invalid = preferencesProfileSchema.safeParse({
      open_to_all_india: false,
      state_ids: [],
      org_type_ids: [validId],
      job_role_ids: [validId],
    });
    expect(invalid.success).toBe(false);

    const valid = preferencesProfileSchema.safeParse({
      open_to_all_india: true,
      state_ids: [],
      org_type_ids: [validId],
      job_role_ids: [validId],
    });
    expect(valid.success).toBe(true);
  });

  it("validates skills payload defaults", () => {
    const parsed = skillsProfileSchema.safeParse({});
    expect(parsed.success).toBe(true);
  });
});

describe("ProfileService", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("rejects resume upload with non-PDF/DOC/DOCX magic bytes", async () => {
    const service = new ProfileService();
    const userId = new Types.ObjectId();

    await expect(
      service.uploadResume(userId, {
        originalname: "fake.pdf",
        mimetype: "application/pdf",
        size: 16,
        buffer: Buffer.from("NOT_A_REAL_PDF_123"),
      }),
    ).rejects.toThrow(ProfileValidationError);
  });

  it("rejects completeOnboarding when required sections are incomplete", async () => {
    const service = new ProfileService();
    const userId = new Types.ObjectId();
    const profileId = new Types.ObjectId();

    vi.spyOn(User, "findOne").mockReturnValue({
      exec: vi.fn().mockResolvedValue({
        _id: userId,
        name: null,
        email: "candidate@example.com",
        email_verified_at: new Date(),
        avatar: null,
        onboarding_step: 0,
        onboarding_completed_at: null,
        status: "active",
        last_login_at: new Date(),
      }),
    } as never);

    vi.spyOn(candidateProfileRepository, "getOrCreate").mockResolvedValue({
      _id: profileId,
      user_id: userId,
      dob: null,
      gender: null,
      mobile: null,
      domicile_state_id: null,
      city_id: null,
      category_id: null,
      is_pwbd: null,
      pwbd_type: null,
      is_ex_serviceman: null,
      total_experience_months: 0,
      open_to_all_india: false,
      typing_speed_en: null,
      typing_speed_hi: null,
      completion_percent: 0,
    } as never);

    const emptyQuery = {
      sort: vi.fn().mockReturnThis(),
      lean: vi.fn().mockResolvedValue([]),
    };
    const nullQuery = {
      lean: vi.fn().mockResolvedValue(null),
    };

    vi.spyOn(CandidateEducation, "find").mockReturnValue(emptyQuery as never);
    vi.spyOn(CandidateSkill, "find").mockReturnValue(emptyQuery as never);
    vi.spyOn(CandidateCertification, "find").mockReturnValue(emptyQuery as never);
    vi.spyOn(CandidateExperience, "find").mockReturnValue(emptyQuery as never);
    vi.spyOn(CandidatePreference, "findOne").mockReturnValue(nullQuery as never);
    vi.spyOn(Resume, "findOne").mockReturnValue(nullQuery as never);
    vi.spyOn(CandidateProfile, "updateOne").mockResolvedValue({} as never);

    await expect(service.completeOnboarding(userId)).rejects.toMatchObject({
      statusCode: 422,
    });
  });

  it("updates basic details using $max and $set objects (no array pipeline)", async () => {
    const service = new ProfileService();
    const userId = new Types.ObjectId();
    const stateId = new Types.ObjectId().toString();
    const profileId = new Types.ObjectId();

    vi.spyOn(State, "exists").mockResolvedValue({ _id: stateId } as never);
    vi.spyOn(candidateProfileRepository, "getOrCreate").mockResolvedValue({
      _id: profileId,
      user_id: userId,
      dob: new Date("1999-05-14"),
      gender: "male",
      mobile: null,
      domicile_state_id: new Types.ObjectId(stateId),
      city_id: null,
      category_id: null,
      is_pwbd: null,
      pwbd_type: null,
      is_ex_serviceman: null,
      total_experience_months: 0,
      open_to_all_india: false,
      typing_speed_en: null,
      typing_speed_hi: null,
      completion_percent: 20,
    } as never);

    const userUpdateSpy = vi.spyOn(User, "updateOne").mockResolvedValue({} as never);
    vi.spyOn(CandidateProfile, "updateOne").mockResolvedValue({} as never);

    vi.spyOn(User, "findOne").mockReturnValue({
      exec: vi.fn().mockResolvedValue({
        _id: userId,
        name: "Meet Patel",
        email: "candidate@example.com",
        email_verified_at: new Date(),
        avatar: null,
        onboarding_step: 1,
        onboarding_completed_at: null,
        status: "active",
        last_login_at: new Date(),
      }),
    } as never);

    const emptyQuery = {
      sort: vi.fn().mockReturnThis(),
      lean: vi.fn().mockResolvedValue([]),
    };
    const nullQuery = {
      lean: vi.fn().mockResolvedValue(null),
    };

    vi.spyOn(CandidateEducation, "find").mockReturnValue(emptyQuery as never);
    vi.spyOn(CandidateSkill, "find").mockReturnValue(emptyQuery as never);
    vi.spyOn(CandidateCertification, "find").mockReturnValue(emptyQuery as never);
    vi.spyOn(CandidateExperience, "find").mockReturnValue(emptyQuery as never);
    vi.spyOn(CandidatePreference, "findOne").mockReturnValue(nullQuery as never);
    vi.spyOn(Resume, "findOne").mockReturnValue(nullQuery as never);

    const res = await service.updateBasicDetails(userId, {
      name: "Meet Patel",
      dob: "1999-05-14",
      gender: "male",
      mobile: null,
      domicile_state_id: stateId,
      city_id: null,
    });

    expect(userUpdateSpy).toHaveBeenCalledWith(
      { _id: userId, deleted_at: null },
      { $max: { onboarding_step: 1 }, $set: { name: "Meet Patel" } },
    );
    expect(Array.isArray(userUpdateSpy.mock.calls[0]?.[1])).toBe(false);
    expect(res.completion.percent).toBe(20);
  });
});
