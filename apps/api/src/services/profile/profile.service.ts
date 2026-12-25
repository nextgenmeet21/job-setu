import crypto from "node:crypto";
import path from "node:path";
import jwt from "jsonwebtoken";
import { Types } from "mongoose";
import {
  CandidateCertification,
  CandidateEducation,
  CandidateExperience,
  CandidatePreference,
  CandidateProfile,
  CandidateSkill,
  Category,
  Certification,
  City,
  Degree,
  JobRoleMaster,
  OrganisationType,
  Resume,
  Skill,
  Specialisation,
  State,
  User,
} from "../../models/index.js";
import { candidateProfileRepository } from "../../repositories/index.js";
import { storageService } from "../storage/storage.service.js";
import { recomputeMatchesForCandidate } from "../jobs/matching.service.js";
import { notificationsService } from "../notifications/notifications.service.js";
import { logger } from "../../utils/logger.js";
import {
  ProfileNotFoundError,
  ProfileValidationError,
  type HydratedProfileResponse,
  type RequiredOnboardingStepKey,
} from "./profile.types.js";

const ACTIVE_MASTER_FILTER = { is_active: true, deleted_at: null };
const MAX_RESUME_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_RESUME_EXTENSIONS = new Set([".pdf", ".doc", ".docx"]);
const ALLOWED_RESUME_MIMES = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

interface ResumeDownloadJwtPayload {
  purpose: "resume_download";
  userId: string;
  resumeId: string;
}

function getResumeTokenSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.trim().length < 32) {
    throw new Error("JWT_SECRET must be configured for signed resume URLs.");
  }
  return secret.trim();
}

function verifyResumeMagicBytes(buffer: Buffer, ext: string): boolean {
  if (buffer.length < 4) return false;
  if (ext === ".pdf") {
    return buffer.subarray(0, 4).toString("ascii") === "%PDF";
  }
  if (ext === ".doc") {
    // Legacy OLE2 Compound File Binary format: D0 CF 11 E0
    return (
      buffer[0] === 0xd0 &&
      buffer[1] === 0xcf &&
      buffer[2] === 0x11 &&
      buffer[3] === 0xe0
    );
  }
  if (ext === ".docx") {
    // OOXML ZIP header: 50 4B 03 04
    return (
      buffer[0] === 0x50 &&
      buffer[1] === 0x4b &&
      buffer[2] === 0x03 &&
      buffer[3] === 0x04
    );
  }
  return false;
}

function calculateMergedExperienceMonths(
  entries: Array<{ from: Date; to?: Date | null; is_current: boolean }>,
): number {
  if (entries.length === 0) return 0;
  const now = new Date();
  const intervals = entries
    .map((entry) => {
      const start = entry.from.getTime();
      const end = (entry.is_current || !entry.to ? now : entry.to).getTime();
      return { start, end: Math.max(start, end) };
    })
    .sort((a, b) => a.start - b.start);

  const merged: Array<{ start: number; end: number }> = [];
  for (const current of intervals) {
    const last = merged[merged.length - 1];
    if (!last || current.start > last.end) {
      merged.push({ ...current });
    } else {
      last.end = Math.max(last.end, current.end);
    }
  }

  const totalMs = merged.reduce((sum, item) => sum + (item.end - item.start), 0);
  return Math.max(0, Math.round(totalMs / (1000 * 60 * 60 * 24 * 30.4375)));
}

export class ProfileService {
  /**
   * Computes profile completion percentage & required-step flags from current records,
   * and persists completion_percent onto CandidateProfile.
   */
  private computeCompletion(params: {
    userName: string | null;
    profile: {
      dob: Date | null;
      gender: string | null;
      domicile_state_id: unknown;
      category_id: unknown;
      is_pwbd: boolean | null;
      is_ex_serviceman: boolean | null;
      open_to_all_india: boolean | null;
      typing_speed_en: number | null;
      typing_speed_hi: number | null;
    };
    educationCount: number;
    skillCount: number;
    certificationCount: number;
    experienceCount: number;
    preference: {
      state_ids?: unknown[];
      org_type_ids?: unknown[];
      job_role_ids?: unknown[];
    } | null;
    hasResume: boolean;
  }): {
    percent: number;
    required_steps_done: Record<RequiredOnboardingStepKey, boolean>;
    missing_required_steps: RequiredOnboardingStepKey[];
  } {
    const basicDone = Boolean(
      params.userName &&
        params.profile.dob &&
        params.profile.gender &&
        params.profile.domicile_state_id,
    );
    const categoryDone = Boolean(
      params.profile.category_id &&
        params.profile.is_pwbd !== null &&
        params.profile.is_ex_serviceman !== null,
    );
    const educationDone = params.educationCount > 0;
    const preferencesDone = Boolean(
      params.preference &&
        (params.preference.org_type_ids?.length ?? 0) > 0 &&
        (params.preference.job_role_ids?.length ?? 0) > 0 &&
        (params.profile.open_to_all_india === true ||
          (params.preference.state_ids?.length ?? 0) > 0),
    );
    const resumeDone = params.hasResume;

    const skillsDone =
      params.skillCount > 0 ||
      params.certificationCount > 0 ||
      params.profile.typing_speed_en !== null ||
      params.profile.typing_speed_hi !== null;
    const experienceDone = params.experienceCount > 0;

    let percent = 0;
    if (basicDone) percent += 20;
    if (categoryDone) percent += 15;
    if (educationDone) percent += 20;
    if (preferencesDone) percent += 15;
    if (resumeDone) percent += 15;
    if (skillsDone) percent += 10;
    if (experienceDone) percent += 5;

    const required_steps_done: Record<RequiredOnboardingStepKey, boolean> = {
      basic: basicDone,
      category: categoryDone,
      education: educationDone,
      preferences: preferencesDone,
      resume: resumeDone,
    };

    const missing_required_steps = (
      Object.entries(required_steps_done) as Array<[RequiredOnboardingStepKey, boolean]>
    )
      .filter(([, done]) => !done)
      .map(([key]) => key);

    return {
      percent: Math.min(100, percent),
      required_steps_done,
      missing_required_steps,
    };
  }

  public async getHydratedProfile(
    userId: Types.ObjectId | string,
  ): Promise<HydratedProfileResponse> {
    const uid = userId instanceof Types.ObjectId ? userId : new Types.ObjectId(userId);
    const user = await User.findOne({ _id: uid, deleted_at: null }).exec();
    if (!user) {
      throw new ProfileNotFoundError("Candidate account not found.");
    }

    const profileDoc = await candidateProfileRepository.getOrCreate(uid);

    const [
      educations,
      skills,
      certifications,
      experiences,
      preference,
      resume,
    ] = await Promise.all([
      CandidateEducation.find({ user_id: uid, deleted_at: null })
        .sort({ passing_year: -1, createdAt: -1 })
        .lean(),
      CandidateSkill.find({ user_id: uid, deleted_at: null })
        .sort({ createdAt: 1 })
        .lean(),
      CandidateCertification.find({ user_id: uid, deleted_at: null })
        .sort({ createdAt: 1 })
        .lean(),
      CandidateExperience.find({ user_id: uid, deleted_at: null })
        .sort({ is_current: -1, from: -1 })
        .lean(),
      CandidatePreference.findOne({ user_id: uid, deleted_at: null }).lean(),
      Resume.findOne({ user_id: uid, deleted_at: null }).lean(),
    ]);

    const completion = this.computeCompletion({
      userName: user.name ?? null,
      profile: {
        dob: profileDoc.dob ?? null,
        gender: profileDoc.gender ?? null,
        domicile_state_id: profileDoc.domicile_state_id ?? null,
        category_id: profileDoc.category_id ?? null,
        is_pwbd: profileDoc.is_pwbd ?? null,
        is_ex_serviceman: profileDoc.is_ex_serviceman ?? null,
        open_to_all_india: profileDoc.open_to_all_india ?? false,
        typing_speed_en: profileDoc.typing_speed_en ?? null,
        typing_speed_hi: profileDoc.typing_speed_hi ?? null,
      },
      educationCount: educations.length,
      skillCount: skills.length,
      certificationCount: certifications.length,
      experienceCount: experiences.length,
      preference,
      hasResume: Boolean(resume),
    });

    if (profileDoc.completion_percent !== completion.percent) {
      await CandidateProfile.updateOne(
        { _id: profileDoc._id },
        { $set: { completion_percent: completion.percent } },
      );
    }

    const skillIds = skills
      .filter((s) => s.skill_id != null)
      .map((s) => s.skill_id!.toString());
    const customSkills = skills
      .filter((s) => s.skill_id == null && typeof s.custom_name === "string")
      .map((s) => s.custom_name as string);

    return {
      user: {
        id: user._id.toString(),
        name: user.name ?? null,
        email: user.email,
        email_verified_at: user.email_verified_at
          ? user.email_verified_at.toISOString()
          : null,
        avatar: user.avatar ?? null,
        onboarding_step: user.onboarding_step ?? 0,
        onboarding_completed_at: user.onboarding_completed_at
          ? user.onboarding_completed_at.toISOString()
          : null,
        onboarding_completed: user.onboarding_completed_at !== null,
        status: user.status,
        last_login_at: user.last_login_at ? user.last_login_at.toISOString() : null,
      },
      profile: {
        dob: profileDoc.dob ? profileDoc.dob.toISOString().slice(0, 10) : null,
        gender: profileDoc.gender ?? null,
        mobile: profileDoc.mobile ?? null,
        domicile_state_id: profileDoc.domicile_state_id
          ? profileDoc.domicile_state_id.toString()
          : null,
        city_id: profileDoc.city_id ? profileDoc.city_id.toString() : null,
        category_id: profileDoc.category_id ? profileDoc.category_id.toString() : null,
        is_pwbd: profileDoc.is_pwbd ?? null,
        pwbd_type: profileDoc.pwbd_type ?? null,
        is_ex_serviceman: profileDoc.is_ex_serviceman ?? null,
        total_experience_months: profileDoc.total_experience_months ?? 0,
        open_to_all_india: profileDoc.open_to_all_india ?? false,
        typing_speed_en: profileDoc.typing_speed_en ?? null,
        typing_speed_hi: profileDoc.typing_speed_hi ?? null,
        completion_percent: completion.percent,
      },
      educations: educations.map((ed) => ({
        id: ed._id.toString(),
        level: ed.level,
        degree_id: ed.degree_id ? ed.degree_id.toString() : null,
        specialisation_id: ed.specialisation_id
          ? ed.specialisation_id.toString()
          : null,
        institution: ed.institution,
        passing_year: ed.passing_year,
        score: ed.score ?? null,
        score_type: ed.score_type ?? null,
        status: ed.status,
      })),
      skills: {
        skill_ids: skillIds,
        custom_skills: customSkills,
        certification_ids: certifications.map((c) => c.certification_id.toString()),
        typing_speed_en: profileDoc.typing_speed_en ?? null,
        typing_speed_hi: profileDoc.typing_speed_hi ?? null,
      },
      experiences: experiences.map((exp) => ({
        id: exp._id.toString(),
        organisation: exp.organisation,
        title: exp.title,
        from: exp.from.toISOString().slice(0, 10),
        to: exp.to ? exp.to.toISOString().slice(0, 10) : null,
        is_current: exp.is_current,
      })),
      preferences: {
        state_ids: (preference?.state_ids ?? []).map((id) => id.toString()),
        org_type_ids: (preference?.org_type_ids ?? []).map((id) => id.toString()),
        job_role_ids: (preference?.job_role_ids ?? []).map((id) => id.toString()),
        open_to_all_india: profileDoc.open_to_all_india ?? false,
      },
      resume: resume
        ? {
            id: resume._id.toString(),
            original_name: resume.original_name,
            mime: resume.mime,
            size: resume.size,
            updated_at: resume.updatedAt ? resume.updatedAt.toISOString() : null,
          }
        : null,
      completion,
    };
  }

  private async advanceOnboardingStep(
    uid: Types.ObjectId,
    step: number,
    extraSet?: Record<string, unknown>,
  ): Promise<void> {
    const updateDoc: Record<string, unknown> = {
      $max: { onboarding_step: step },
    };
    if (extraSet) {
      updateDoc.$set = extraSet;
    }
    await User.updateOne({ _id: uid, deleted_at: null }, updateDoc);
  }

  public async updateBasicDetails(
    userId: Types.ObjectId | string,
    input: {
      name: string;
      dob: string;
      gender: "male" | "female" | "other";
      mobile: string | null;
      domicile_state_id: string;
      city_id: string | null;
    },
  ): Promise<HydratedProfileResponse> {
    const uid = new Types.ObjectId(userId);
    const dobDate = new Date(input.dob);
    const now = new Date();
    const ageApprox =
      (now.getTime() - dobDate.getTime()) / (1000 * 60 * 60 * 24 * 365.25);
    if (ageApprox < 14 || ageApprox > 80) {
      throw new ProfileValidationError(
        "Candidate age must be between 14 and 80 years.",
        "dob",
      );
    }

    const stateExists = await State.exists({
      _id: input.domicile_state_id,
      ...ACTIVE_MASTER_FILTER,
    });
    if (!stateExists) {
      throw new ProfileValidationError(
        "Selected domicile state is invalid.",
        "domicile_state_id",
      );
    }

    if (input.city_id) {
      const city = await City.findOne({
        _id: input.city_id,
        ...ACTIVE_MASTER_FILTER,
      })
        .select("state_id")
        .lean();
      if (!city) {
        throw new ProfileValidationError("Selected city is invalid.", "city_id");
      }
      if (city.state_id.toString() !== input.domicile_state_id) {
        throw new ProfileValidationError(
          "Selected city does not belong to the chosen domicile state.",
          "city_id",
        );
      }
    }

    const profile = await candidateProfileRepository.getOrCreate(uid);
    await Promise.all([
      this.advanceOnboardingStep(uid, 1, { name: input.name }),
      CandidateProfile.updateOne(
        { _id: profile._id },
        {
          $set: {
            dob: dobDate,
            gender: input.gender,
            mobile: input.mobile,
            domicile_state_id: new Types.ObjectId(input.domicile_state_id),
            city_id: input.city_id ? new Types.ObjectId(input.city_id) : null,
          },
        },
      ),
    ]);

    void recomputeMatchesForCandidate(uid);
    void notificationsService.sendWelcomeEmail(uid);
    return this.getHydratedProfile(uid);
  }

  public async updateCategoryDetails(
    userId: Types.ObjectId | string,
    input: {
      category_id: string;
      is_pwbd: boolean;
      pwbd_type: string | null;
      is_ex_serviceman: boolean;
    },
  ): Promise<HydratedProfileResponse> {
    const uid = new Types.ObjectId(userId);
    const categoryExists = await Category.exists({
      _id: input.category_id,
      ...ACTIVE_MASTER_FILTER,
    });
    if (!categoryExists) {
      throw new ProfileValidationError(
        "Selected category is invalid.",
        "category_id",
      );
    }

    const profile = await candidateProfileRepository.getOrCreate(uid);
    await Promise.all([
      CandidateProfile.updateOne(
        { _id: profile._id },
        {
          $set: {
            category_id: new Types.ObjectId(input.category_id),
            is_pwbd: input.is_pwbd,
            pwbd_type: input.is_pwbd ? input.pwbd_type : null,
            is_ex_serviceman: input.is_ex_serviceman,
          },
        },
      ),
      this.advanceOnboardingStep(uid, 2),
    ]);

    void recomputeMatchesForCandidate(uid);
    void notificationsService.sendWelcomeEmail(uid);
    return this.getHydratedProfile(uid);
  }

  private async validateEducationRefs(input: {
    degree_id: string | null;
    specialisation_id: string | null;
  }): Promise<void> {
    if (input.degree_id) {
      const degreeExists = await Degree.exists({
        _id: input.degree_id,
        ...ACTIVE_MASTER_FILTER,
      });
      if (!degreeExists) {
        throw new ProfileValidationError(
          "Selected degree is invalid.",
          "degree_id",
        );
      }
    }

    if (input.specialisation_id) {
      const spec = await Specialisation.findOne({
        _id: input.specialisation_id,
        ...ACTIVE_MASTER_FILTER,
      })
        .select("degree_id")
        .lean();
      if (!spec) {
        throw new ProfileValidationError(
          "Selected specialisation is invalid.",
          "specialisation_id",
        );
      }
      if (
        input.degree_id &&
        spec.degree_id &&
        spec.degree_id.toString() !== input.degree_id
      ) {
        throw new ProfileValidationError(
          "Selected specialisation does not match the chosen degree.",
          "specialisation_id",
        );
      }
    }
  }

  public async listEducations(userId: Types.ObjectId | string) {
    const profile = await this.getHydratedProfile(userId);
    return profile.educations;
  }

  public async createEducation(
    userId: Types.ObjectId | string,
    input: {
      level: "10th" | "12th" | "Diploma" | "Graduation" | "Post-graduation" | "PhD";
      degree_id: string | null;
      specialisation_id: string | null;
      institution: string;
      passing_year: number;
      status: "completed" | "final_year";
      score: number | null;
      score_type: "percent" | "cgpa" | null;
    },
  ): Promise<HydratedProfileResponse> {
    await this.validateEducationRefs(input);
    const uid = new Types.ObjectId(userId);

    await CandidateEducation.create({
      user_id: uid,
      level: input.level,
      degree_id: input.degree_id ? new Types.ObjectId(input.degree_id) : null,
      specialisation_id: input.specialisation_id
        ? new Types.ObjectId(input.specialisation_id)
        : null,
      institution: input.institution,
      passing_year: input.passing_year,
      status: input.status,
      score: input.status === "completed" ? input.score : null,
      score_type: input.status === "completed" ? input.score_type : null,
      deleted_at: null,
    });

    await this.advanceOnboardingStep(uid, 3);

    void recomputeMatchesForCandidate(uid);
    void notificationsService.sendWelcomeEmail(uid);
    return this.getHydratedProfile(uid);
  }

  public async updateEducation(
    userId: Types.ObjectId | string,
    educationId: string,
    input: {
      level: "10th" | "12th" | "Diploma" | "Graduation" | "Post-graduation" | "PhD";
      degree_id: string | null;
      specialisation_id: string | null;
      institution: string;
      passing_year: number;
      status: "completed" | "final_year";
      score: number | null;
      score_type: "percent" | "cgpa" | null;
    },
  ): Promise<HydratedProfileResponse> {
    await this.validateEducationRefs(input);
    const uid = new Types.ObjectId(userId);

    const updated = await CandidateEducation.findOneAndUpdate(
      { _id: new Types.ObjectId(educationId), user_id: uid, deleted_at: null },
      {
        $set: {
          level: input.level,
          degree_id: input.degree_id ? new Types.ObjectId(input.degree_id) : null,
          specialisation_id: input.specialisation_id
            ? new Types.ObjectId(input.specialisation_id)
            : null,
          institution: input.institution,
          passing_year: input.passing_year,
          status: input.status,
          score: input.status === "completed" ? input.score : null,
          score_type: input.status === "completed" ? input.score_type : null,
        },
      },
      { returnDocument: "after" },
    );

    if (!updated) {
      throw new ProfileNotFoundError("Education entry not found.");
    }

    void recomputeMatchesForCandidate(uid);
    void notificationsService.sendWelcomeEmail(uid);
    return this.getHydratedProfile(uid);
  }

  public async deleteEducation(
    userId: Types.ObjectId | string,
    educationId: string,
  ): Promise<HydratedProfileResponse> {
    const uid = new Types.ObjectId(userId);
    const result = await CandidateEducation.updateOne(
      { _id: new Types.ObjectId(educationId), user_id: uid, deleted_at: null },
      { $set: { deleted_at: new Date() } },
    );
    if (result.matchedCount === 0) {
      throw new ProfileNotFoundError("Education entry not found.");
    }

    void recomputeMatchesForCandidate(uid);
    void notificationsService.sendWelcomeEmail(uid);
    return this.getHydratedProfile(uid);
  }

  public async updateSkillsAndCertifications(
    userId: Types.ObjectId | string,
    input: {
      skill_ids: string[];
      custom_skills: string[];
      certification_ids: string[];
      typing_speed_en: number | null;
      typing_speed_hi: number | null;
    },
  ): Promise<HydratedProfileResponse> {
    const uid = new Types.ObjectId(userId);
    const uniqueSkillIds = [...new Set(input.skill_ids)];
    const uniqueCertIds = [...new Set(input.certification_ids)];
    const uniqueCustomSkills = [
      ...new Set(input.custom_skills.map((s) => s.trim()).filter(Boolean)),
    ];

    if (uniqueSkillIds.length > 0) {
      const count = await Skill.countDocuments({
        _id: { $in: uniqueSkillIds.map((id) => new Types.ObjectId(id)) },
        ...ACTIVE_MASTER_FILTER,
      });
      if (count !== uniqueSkillIds.length) {
        throw new ProfileValidationError(
          "One or more selected skills are invalid.",
          "skill_ids",
        );
      }
    }

    if (uniqueCertIds.length > 0) {
      const count = await Certification.countDocuments({
        _id: { $in: uniqueCertIds.map((id) => new Types.ObjectId(id)) },
        ...ACTIVE_MASTER_FILTER,
      });
      if (count !== uniqueCertIds.length) {
        throw new ProfileValidationError(
          "One or more selected certifications are invalid.",
          "certification_ids",
        );
      }
    }

    const now = new Date();
    const profile = await candidateProfileRepository.getOrCreate(uid);

    await Promise.all([
      CandidateSkill.updateMany(
        { user_id: uid, deleted_at: null },
        { $set: { deleted_at: now } },
      ),
      CandidateCertification.updateMany(
        { user_id: uid, deleted_at: null },
        { $set: { deleted_at: now } },
      ),
      CandidateProfile.updateOne(
        { _id: profile._id },
        {
          $set: {
            typing_speed_en: input.typing_speed_en,
            typing_speed_hi: input.typing_speed_hi,
          },
        },
      ),
      this.advanceOnboardingStep(uid, 4),
    ]);

    const skillDocs = [
      ...uniqueSkillIds.map((id) => ({
        user_id: uid,
        skill_id: new Types.ObjectId(id),
        custom_name: null,
        deleted_at: null,
      })),
      ...uniqueCustomSkills.map((customName) => ({
        user_id: uid,
        skill_id: null,
        custom_name: customName,
        deleted_at: null,
      })),
    ];

    if (skillDocs.length > 0) {
      await CandidateSkill.insertMany(skillDocs);
    }

    if (uniqueCertIds.length > 0) {
      await CandidateCertification.insertMany(
        uniqueCertIds.map((id) => ({
          user_id: uid,
          certification_id: new Types.ObjectId(id),
          deleted_at: null,
        })),
      );
    }

    void recomputeMatchesForCandidate(uid);
    void notificationsService.sendWelcomeEmail(uid);
    return this.getHydratedProfile(uid);
  }

  private async syncTotalExperienceMonths(uid: Types.ObjectId): Promise<void> {
    const entries = await CandidateExperience.find({
      user_id: uid,
      deleted_at: null,
    })
      .select("from to is_current")
      .lean();
    const months = calculateMergedExperienceMonths(entries);
    const profile = await candidateProfileRepository.getOrCreate(uid);
    await CandidateProfile.updateOne(
      { _id: profile._id },
      { $set: { total_experience_months: months } },
    );
  }

  public async listExperiences(userId: Types.ObjectId | string) {
    const profile = await this.getHydratedProfile(userId);
    return {
      experiences: profile.experiences,
      total_experience_months: profile.profile.total_experience_months,
    };
  }

  public async createExperience(
    userId: Types.ObjectId | string,
    input: {
      organisation: string;
      title: string;
      from: string;
      to: string | null;
      is_current: boolean;
    },
  ): Promise<HydratedProfileResponse> {
    const uid = new Types.ObjectId(userId);
    await CandidateExperience.create({
      user_id: uid,
      organisation: input.organisation,
      title: input.title,
      from: new Date(input.from),
      to: input.is_current || !input.to ? null : new Date(input.to),
      is_current: input.is_current,
      deleted_at: null,
    });

    await Promise.all([
      this.syncTotalExperienceMonths(uid),
      this.advanceOnboardingStep(uid, 5),
    ]);

    void recomputeMatchesForCandidate(uid);
    void notificationsService.sendWelcomeEmail(uid);
    return this.getHydratedProfile(uid);
  }

  public async updateExperience(
    userId: Types.ObjectId | string,
    experienceId: string,
    input: {
      organisation: string;
      title: string;
      from: string;
      to: string | null;
      is_current: boolean;
    },
  ): Promise<HydratedProfileResponse> {
    const uid = new Types.ObjectId(userId);
    const updated = await CandidateExperience.findOneAndUpdate(
      { _id: new Types.ObjectId(experienceId), user_id: uid, deleted_at: null },
      {
        $set: {
          organisation: input.organisation,
          title: input.title,
          from: new Date(input.from),
          to: input.is_current || !input.to ? null : new Date(input.to),
          is_current: input.is_current,
        },
      },
      { returnDocument: "after" },
    );

    if (!updated) {
      throw new ProfileNotFoundError("Experience entry not found.");
    }

    await this.syncTotalExperienceMonths(uid);
    void recomputeMatchesForCandidate(uid);
    void notificationsService.sendWelcomeEmail(uid);
    return this.getHydratedProfile(uid);
  }

  public async deleteExperience(
    userId: Types.ObjectId | string,
    experienceId: string,
  ): Promise<HydratedProfileResponse> {
    const uid = new Types.ObjectId(userId);
    const result = await CandidateExperience.updateOne(
      { _id: new Types.ObjectId(experienceId), user_id: uid, deleted_at: null },
      { $set: { deleted_at: new Date() } },
    );
    if (result.matchedCount === 0) {
      throw new ProfileNotFoundError("Experience entry not found.");
    }

    await this.syncTotalExperienceMonths(uid);
    void recomputeMatchesForCandidate(uid);
    void notificationsService.sendWelcomeEmail(uid);
    return this.getHydratedProfile(uid);
  }

  public async confirmExperienceStep(
    userId: Types.ObjectId | string,
  ): Promise<HydratedProfileResponse> {
    const uid = new Types.ObjectId(userId);
    await this.advanceOnboardingStep(uid, 5);
    return this.getHydratedProfile(uid);
  }

  public async updatePreferences(
    userId: Types.ObjectId | string,
    input: {
      open_to_all_india: boolean;
      state_ids: string[];
      org_type_ids: string[];
      job_role_ids: string[];
    },
  ): Promise<HydratedProfileResponse> {
    const uid = new Types.ObjectId(userId);
    const uniqueStates = [...new Set(input.state_ids)];
    const uniqueOrgTypes = [...new Set(input.org_type_ids)];
    const uniqueRoles = [...new Set(input.job_role_ids)];

    if (uniqueStates.length > 0) {
      const count = await State.countDocuments({
        _id: { $in: uniqueStates.map((id) => new Types.ObjectId(id)) },
        ...ACTIVE_MASTER_FILTER,
      });
      if (count !== uniqueStates.length) {
        throw new ProfileValidationError(
          "One or more selected states are invalid.",
          "state_ids",
        );
      }
    }

    const [orgCount, roleCount] = await Promise.all([
      OrganisationType.countDocuments({
        _id: { $in: uniqueOrgTypes.map((id) => new Types.ObjectId(id)) },
        ...ACTIVE_MASTER_FILTER,
      }),
      JobRoleMaster.countDocuments({
        _id: { $in: uniqueRoles.map((id) => new Types.ObjectId(id)) },
        ...ACTIVE_MASTER_FILTER,
      }),
    ]);

    if (orgCount !== uniqueOrgTypes.length) {
      throw new ProfileValidationError(
        "One or more organisation types are invalid.",
        "org_type_ids",
      );
    }
    if (roleCount !== uniqueRoles.length) {
      throw new ProfileValidationError(
        "One or more preferred job roles are invalid.",
        "job_role_ids",
      );
    }

    const profile = await candidateProfileRepository.getOrCreate(uid);
    await Promise.all([
      CandidateProfile.updateOne(
        { _id: profile._id },
        { $set: { open_to_all_india: input.open_to_all_india } },
      ),
      CandidatePreference.findOneAndUpdate(
        { user_id: uid, deleted_at: null },
        {
          $set: {
            state_ids: uniqueStates.map((id) => new Types.ObjectId(id)),
            org_type_ids: uniqueOrgTypes.map((id) => new Types.ObjectId(id)),
            job_role_ids: uniqueRoles.map((id) => new Types.ObjectId(id)),
            deleted_at: null,
          },
        },
        { upsert: true, returnDocument: "after" },
      ),
      this.advanceOnboardingStep(uid, 6),
    ]);

    void recomputeMatchesForCandidate(uid);
    void notificationsService.sendWelcomeEmail(uid);
    return this.getHydratedProfile(uid);
  }

  public async uploadResume(
    userId: Types.ObjectId | string,
    file: { originalname: string; mimetype: string; size: number; buffer: Buffer },
  ): Promise<HydratedProfileResponse> {
    const uid = new Types.ObjectId(userId);
    const ext = path.extname(file.originalname).toLowerCase();

    if (!ALLOWED_RESUME_EXTENSIONS.has(ext)) {
      throw new ProfileValidationError(
        "Resume must be a PDF, DOC, or DOCX file.",
        "resume",
      );
    }
    if (!ALLOWED_RESUME_MIMES.has(file.mimetype)) {
      throw new ProfileValidationError(
        "Unsupported file MIME type. Please upload PDF, DOC, or DOCX.",
        "resume",
      );
    }
    if (file.size <= 0 || file.size > MAX_RESUME_BYTES) {
      throw new ProfileValidationError(
        "Resume file size must be between 1 byte and 5 MB.",
        "resume",
      );
    }
    if (!verifyResumeMagicBytes(file.buffer, ext)) {
      throw new ProfileValidationError(
        "Uploaded file contents do not match PDF, DOC, or DOCX format.",
        "resume",
      );
    }

    const baseName = path
      .basename(file.originalname, ext)
      .replace(/[^a-zA-Z0-9._-]+/g, "-")
      .slice(0, 64);
    const key = `resumes/${uid.toString()}/${crypto.randomUUID()}-${baseName || "resume"}${ext}`;

    const uploaded = await storageService.uploadPrivateFile({
      pathname: key,
      buffer: file.buffer,
      contentType: file.mimetype,
    });

    if (!uploaded.success || !uploaded.path) {
      throw new ProfileValidationError(
        uploaded.error || "Unable to store uploaded resume.",
        "resume",
        500,
      );
    }

    const previousResume = await Resume.findOne({
      user_id: uid,
      deleted_at: null,
    }).lean();

    if (previousResume) {
      await Resume.updateOne(
        { _id: previousResume._id },
        { $set: { deleted_at: new Date() } },
      );
    }

    await Resume.create({
      user_id: uid,
      path: uploaded.path,
      original_name: file.originalname.slice(0, 180),
      mime: file.mimetype,
      size: file.size,
      deleted_at: null,
    });

    if (previousResume?.path) {
      storageService.deleteFile(previousResume.path).catch((err) => {
        logger.warn(
          { context: "STORAGE", err: err instanceof Error ? err.message : String(err) },
          "Best-effort cleanup of replaced resume failed",
        );
      });
    }

    await this.advanceOnboardingStep(uid, 7);

    return this.getHydratedProfile(uid);
  }

  public async getSignedResumeDownload(
    userId: Types.ObjectId | string,
    baseApiUrl: string,
  ): Promise<{
    download_url: string;
    expires_in_seconds: number;
    resume: {
      id: string;
      original_name: string;
      mime: string;
      size: number;
      updated_at: string | null;
    };
  }> {
    const uid = new Types.ObjectId(userId);
    const resume = await Resume.findOne({
      user_id: uid,
      deleted_at: null,
    }).lean();

    if (!resume || !resume.path) {
      throw new ProfileNotFoundError("No resume uploaded yet.");
    }

    const payload: ResumeDownloadJwtPayload = {
      purpose: "resume_download",
      userId: uid.toString(),
      resumeId: resume._id.toString(),
    };
    const token = jwt.sign(payload, getResumeTokenSecret(), {
      expiresIn: "5m",
    });

    return {
      download_url: `${baseApiUrl}/api/v1/profile/resume/download?token=${encodeURIComponent(token)}`,
      expires_in_seconds: 300,
      resume: {
        id: resume._id.toString(),
        original_name: resume.original_name,
        mime: resume.mime,
        size: resume.size,
        updated_at: resume.updatedAt ? resume.updatedAt.toISOString() : null,
      },
    };
  }

  public async streamResumeByToken(token: string): Promise<{
    buffer: Buffer;
    mime: string;
    originalName: string;
  }> {
    let decoded: ResumeDownloadJwtPayload;
    try {
      decoded = jwt.verify(token, getResumeTokenSecret()) as ResumeDownloadJwtPayload;
    } catch {
      throw new ProfileValidationError(
        "Resume download link has expired or is invalid.",
        "token",
        401,
      );
    }

    if (decoded.purpose !== "resume_download") {
      throw new ProfileValidationError("Invalid download token.", "token", 401);
    }

    const resume = await Resume.findOne({
      _id: new Types.ObjectId(decoded.resumeId),
      user_id: new Types.ObjectId(decoded.userId),
      deleted_at: null,
    }).lean();

    if (!resume || !resume.path) {
      throw new ProfileNotFoundError("Resume file no longer exists.");
    }

    const fileResult = await storageService.readPrivateFile(resume.path);
    if (!fileResult.success || !fileResult.buffer) {
      throw new ProfileNotFoundError("Unable to retrieve resume file.");
    }

    return {
      buffer: fileResult.buffer,
      mime: resume.mime,
      originalName: resume.original_name,
    };
  }

  public async completeOnboarding(
    userId: Types.ObjectId | string,
  ): Promise<HydratedProfileResponse> {
    const hydrated = await this.getHydratedProfile(userId);
    if (hydrated.completion.missing_required_steps.length > 0) {
      throw new ProfileValidationError(
        `Please complete all required sections before finishing onboarding: ${hydrated.completion.missing_required_steps.join(", ")}.`,
        hydrated.completion.missing_required_steps[0],
        422,
      );
    }

    const uid = new Types.ObjectId(userId);
    await User.updateOne(
      { _id: uid, deleted_at: null },
      {
        $set: {
          onboarding_completed_at:
            hydrated.user.onboarding_completed_at
              ? new Date(hydrated.user.onboarding_completed_at)
              : new Date(),
          onboarding_step: 7,
        },
      },
    );

    void recomputeMatchesForCandidate(uid);
    void notificationsService.sendWelcomeEmail(uid);
    return this.getHydratedProfile(uid);
  }
}

export const profileService = new ProfileService();
