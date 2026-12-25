import { Types } from "mongoose";
import {
  CandidateCertification,
  CandidateEducation,
  CandidatePreference,
  CandidateProfile,
  CandidateSkill,
  Category,
  CategoryRelaxation,
  Job,
  JobAgeRelaxation,
  JobCertification,
  JobDegree,
  JobDomicileState,
  JobMatch,
  JobRoleLink,
  JobRoleMaster,
  JobSpecialisation,
  JobState,
  Organisation,
  Skill,
  User,
} from "../../models/index.js";
import { logger } from "../../utils/logger.js";

export interface EligibilityRuleCheck {
  rule: "qualification" | "minimum_marks" | "age" | "domicile" | "experience" | "certifications";
  label: string;
  passed: boolean;
  reason: string;
}

export interface JobEvaluationResult {
  eligible: boolean;
  score: number;
  checks: EligibilityRuleCheck[];
}

export interface EvaluableJobData {
  id: string;
  organisation_type_id: string | null;
  min_age: number | null;
  max_age: number | null;
  age_cutoff_date: Date | null;
  min_percent: number | null;
  final_year_allowed: boolean;
  min_experience_months: number | null;
  published_at: Date | null;
  degree_ids: string[];
  specialisation_ids: string[];
  domicile_state_ids: string[];
  state_ids: string[];
  job_role_ids: string[];
  certification_ids: string[];
  job_age_relaxations: Map<string, number>;
  search_text?: string;
}

export interface EvaluableCandidateData {
  user_id: string;
  onboarding_completed: boolean;
  dob: Date | null;
  domicile_state_id: string | null;
  category_id: string | null;
  category_code: string | null;
  is_pwbd: boolean;
  is_ex_serviceman: boolean;
  total_experience_months: number;
  open_to_all_india: boolean;
  educations: Array<{
    degree_id: string | null;
    specialisation_id: string | null;
    score: number | null;
    score_type: "percent" | "cgpa" | null;
    status: "completed" | "final_year";
  }>;
  skill_ids: string[];
  skill_names?: string[];
  certification_ids: string[];
  preferred_state_ids: string[];
  preferred_org_type_ids: string[];
  preferred_job_role_ids: string[];
}

function getDefaultCategoryRelaxationYears(categoryCode: string | null): number {
  const code = (categoryCode || "").toUpperCase();
  if (code.includes("SC") || code.includes("ST")) return 5;
  if (code.includes("OBC")) return 3;
  return 0;
}

function calculateExactAgeYears(dob: Date, onDate: Date): number {
  let age = onDate.getUTCFullYear() - dob.getUTCFullYear();
  const monthDiff = onDate.getUTCMonth() - dob.getUTCMonth();
  if (
    monthDiff < 0 ||
    (monthDiff === 0 && onDate.getUTCDate() < dob.getUTCDate())
  ) {
    age -= 1;
  }
  return age;
}

function toPercentage(
  score: number | null,
  scoreType: "percent" | "cgpa" | null,
): number | null {
  if (score === null || Number.isNaN(score)) return null;
  if (scoreType === "cgpa") return Number((score * 9.5).toFixed(2));
  return score;
}

/**
 * Pure deterministic evaluator implementing PRD Section 6 eligibility + recommendation score.
 */
export function evaluateCandidateForJob(
  candidate: EvaluableCandidateData,
  job: EvaluableJobData,
  defaultCategoryRelaxations: Map<string, number>,
): JobEvaluationResult {
  const checks: EligibilityRuleCheck[] = [];

  // 1. Qualification (Degrees + Specialisations + Final-Year allowance)
  if (job.degree_ids.length > 0 || job.specialisation_ids.length > 0) {
    const degreeSet = new Set(job.degree_ids);
    const specSet = new Set(job.specialisation_ids);

    const matchingEducations = candidate.educations.filter((ed) => {
      if (ed.status === "final_year" && !job.final_year_allowed) {
        return false;
      }
      const degreeOk =
        degreeSet.size === 0 ||
        (ed.degree_id !== null && degreeSet.has(ed.degree_id));
      const specOk =
        specSet.size === 0 ||
        (ed.specialisation_id !== null && specSet.has(ed.specialisation_id));
      return degreeOk && specOk;
    });

    const passed = matchingEducations.length > 0;
    checks.push({
      rule: "qualification",
      label: "Qualification",
      passed,
      reason: passed
        ? "Your degree & specialisation meet the notification criteria."
        : job.final_year_allowed
          ? "Requires matching degree/specialisation listed in the notification."
          : "Requires a completed matching degree/specialisation (final-year not permitted).",
    });

    // 2. Minimum Marks (evaluated against matching educations when defined)
    if (job.min_percent !== null) {
      let marksOk = false;
      for (const ed of matchingEducations) {
        if (ed.status === "final_year" && job.final_year_allowed) {
          marksOk = true;
          break;
        }
        const pct = toPercentage(ed.score, ed.score_type);
        if (pct !== null && pct >= job.min_percent) {
          marksOk = true;
          break;
        }
      }
      checks.push({
        rule: "minimum_marks",
        label: `Min ${job.min_percent}% Marks`,
        passed: marksOk,
        reason: marksOk
          ? `Meets minimum ${job.min_percent}% (CGPA converted ×9.5).`
          : `Requires at least ${job.min_percent}% aggregate in qualifying degree.`,
      });
    }
  } else if (job.min_percent !== null) {
    const marksOk = candidate.educations.some((ed) => {
      if (ed.status === "final_year" && job.final_year_allowed) return true;
      const pct = toPercentage(ed.score, ed.score_type);
      return pct !== null && pct >= job.min_percent!;
    });
    checks.push({
      rule: "minimum_marks",
      label: `Min ${job.min_percent}% Marks`,
      passed: marksOk,
      reason: marksOk
        ? `Meets minimum ${job.min_percent}% requirement.`
        : `Requires at least ${job.min_percent}% in education.`,
    });
  }

  // 3. Age (on cutoff date + Category / PwBD / ESM relaxations)
  if (job.min_age !== null || job.max_age !== null) {
    if (!candidate.dob) {
      checks.push({
        rule: "age",
        label: "Age Limit",
        passed: false,
        reason: "Add your date of birth in your profile to verify age eligibility.",
      });
    } else {
      const cutoff = job.age_cutoff_date ?? new Date();
      const age = calculateExactAgeYears(candidate.dob, cutoff);

      let relaxation = 0;
      if (candidate.category_id) {
        relaxation +=
          job.job_age_relaxations.get(candidate.category_id) ??
          defaultCategoryRelaxations.get(candidate.category_id) ??
          getDefaultCategoryRelaxationYears(candidate.category_code);
      }
      if (candidate.is_pwbd) relaxation += 10;
      if (candidate.is_ex_serviceman) relaxation += 3;

      const minOk = job.min_age === null || age >= job.min_age;
      const effectiveMax = job.max_age !== null ? job.max_age + relaxation : null;
      const maxOk = effectiveMax === null || age <= effectiveMax;
      const passed = minOk && maxOk;

      checks.push({
        rule: "age",
        label: "Age Eligibility",
        passed,
        reason: passed
          ? relaxation > 0
            ? `Age ${age} yrs passes with +${relaxation} yrs category/special relaxation.`
            : `Age ${age} yrs is within the prescribed limit.`
          : `Age ${age} yrs falls outside ${job.min_age ?? 18}–${effectiveMax ?? "∞"} yrs limit.`,
      });
    }
  }

  // 4. Domicile State
  if (job.domicile_state_ids.length > 0) {
    const passed =
      candidate.domicile_state_id !== null &&
      job.domicile_state_ids.includes(candidate.domicile_state_id);
    checks.push({
      rule: "domicile",
      label: "Domicile State",
      passed,
      reason: passed
        ? "Your domicile state qualifies for this state-reserved notification."
        : "Notification is restricted to specific domicile states.",
    });
  }

  // 5. Minimum Experience
  if (job.min_experience_months !== null && job.min_experience_months > 0) {
    const passed = candidate.total_experience_months >= job.min_experience_months;
    checks.push({
      rule: "experience",
      label: "Work Experience",
      passed,
      reason: passed
        ? `Meets minimum ${job.min_experience_months} month(s) experience.`
        : `Requires ${job.min_experience_months} month(s) experience (you have ${candidate.total_experience_months}).`,
    });
  }

  // 6. Required Certifications
  if (job.certification_ids.length > 0) {
    const candidateCerts = new Set(candidate.certification_ids);
    const passed = job.certification_ids.some((cid) => candidateCerts.has(cid));
    checks.push({
      rule: "certifications",
      label: "Certifications",
      passed,
      reason: passed
        ? "Holds required IT certification."
        : "Requires one of the mandatory certifications listed.",
    });
  }

  const eligible = checks.every((c) => c.passed);

  // Recommendation Score (PRD Section 6):
  // +40 preferred job role, +25 state/All-India, +20 org type, +10 skill/recent match, +5 posted last 7d
  let score = 0;
  if (eligible) {
    if (
      job.job_role_ids.length > 0 &&
      job.job_role_ids.some((rid) => candidate.preferred_job_role_ids.includes(rid))
    ) {
      score += 40;
    }
    if (
      candidate.open_to_all_india ||
      job.state_ids.length === 0 ||
      job.state_ids.some((sid) => candidate.preferred_state_ids.includes(sid))
    ) {
      score += 25;
    }
    if (
      job.organisation_type_id &&
      candidate.preferred_org_type_ids.includes(job.organisation_type_id)
    ) {
      score += 20;
    }
    const hasMatchedCert =
      job.certification_ids.length > 0 &&
      job.certification_ids.some((cid) => candidate.certification_ids.includes(cid));
    const hasMatchedSkillName =
      Boolean(job.search_text) &&
      Array.isArray(candidate.skill_names) &&
      candidate.skill_names.some((name) => {
        const token = name.trim().toLowerCase();
        return token.length >= 2 && job.search_text!.includes(token);
      });
    const fallbackUnstructuredSkill =
      candidate.skill_ids.length > 0 && !candidate.skill_names && !job.search_text;

    if (hasMatchedCert || hasMatchedSkillName || fallbackUnstructuredSkill) {
      score += 10;
    }
    if (
      job.published_at &&
      Date.now() - job.published_at.getTime() <= 7 * 24 * 60 * 60 * 1000
    ) {
      score += 5;
    }
  }

  return { eligible, score, checks };
}

export async function loadEvaluableJob(
  jobId: Types.ObjectId | string,
): Promise<EvaluableJobData | null> {
  const jid = jobId instanceof Types.ObjectId ? jobId : new Types.ObjectId(jobId);
  const job = await Job.findOne({ _id: jid, deleted_at: null }).lean();
  if (!job) return null;

  const [
    org,
    degrees,
    specs,
    domicileStates,
    states,
    roles,
    certs,
    ageRelaxations,
  ] = await Promise.all([
    Organisation.findOne({ _id: job.organisation_id, deleted_at: null })
      .select("organisation_type_id")
      .lean(),
    JobDegree.find({ job_id: jid, deleted_at: null }).lean(),
    JobSpecialisation.find({ job_id: jid, deleted_at: null }).lean(),
    JobDomicileState.find({ job_id: jid, deleted_at: null }).lean(),
    JobState.find({ job_id: jid, deleted_at: null }).lean(),
    JobRoleLink.find({ job_id: jid, deleted_at: null }).lean(),
    JobCertification.find({ job_id: jid, deleted_at: null }).lean(),
    JobAgeRelaxation.find({ job_id: jid, deleted_at: null }).lean(),
  ]);

  const roleNames =
    roles.length > 0
      ? await JobRoleMaster.find({
          _id: { $in: roles.map((r) => r.job_role_id) },
          deleted_at: null,
        })
          .select("name")
          .lean()
      : [];

  const searchText = [
    job.title,
    job.department ?? "",
    (job.eligibility_html ?? "").replace(/<[^>]+>/g, " "),
    ...roleNames.map((r) => r.name),
  ]
    .join(" ")
    .toLowerCase();

  return {
    id: job._id.toString(),
    organisation_type_id: org?.organisation_type_id
      ? org.organisation_type_id.toString()
      : null,
    min_age: job.min_age ?? null,
    max_age: job.max_age ?? null,
    age_cutoff_date: job.age_cutoff_date ?? null,
    min_percent: job.min_percent ?? null,
    final_year_allowed: job.final_year_allowed ?? false,
    min_experience_months: job.min_experience_months ?? null,
    published_at: job.published_at ?? null,
    degree_ids: degrees.map((d) => d.degree_id.toString()),
    specialisation_ids: specs.map((s) => s.specialisation_id.toString()),
    domicile_state_ids: domicileStates.map((s) => s.state_id.toString()),
    state_ids: states.map((s) => s.state_id.toString()),
    job_role_ids: roles.map((r) => r.job_role_id.toString()),
    certification_ids: certs.map((c) => c.certification_id.toString()),
    job_age_relaxations: new Map(
      ageRelaxations.map((ar) => [ar.category_id.toString(), ar.years]),
    ),
    search_text: searchText,
  };
}

export async function loadEvaluableCandidate(
  userId: Types.ObjectId | string,
): Promise<EvaluableCandidateData | null> {
  const uid = userId instanceof Types.ObjectId ? userId : new Types.ObjectId(userId);
  const user = await User.findOne({ _id: uid, deleted_at: null, status: "active" })
    .select("onboarding_completed_at")
    .lean();
  if (!user) return null;

  const [profile, educations, skills, certs, pref, categories] = await Promise.all([
    CandidateProfile.findOne({ user_id: uid, deleted_at: null }).lean(),
    CandidateEducation.find({ user_id: uid, deleted_at: null }).lean(),
    CandidateSkill.find({ user_id: uid, deleted_at: null }).lean(),
    CandidateCertification.find({ user_id: uid, deleted_at: null }).lean(),
    CandidatePreference.findOne({ user_id: uid, deleted_at: null }).lean(),
    Category.find({ deleted_at: null }).select("_id code").lean(),
  ]);

  const masterSkillIds = skills
    .map((s) => s.skill_id)
    .filter((id): id is Types.ObjectId => id != null);
  const masterSkills =
    masterSkillIds.length > 0
      ? await Skill.find({ _id: { $in: masterSkillIds }, deleted_at: null })
          .select("name")
          .lean()
      : [];
  const skillNames = [
    ...masterSkills.map((ms) => ms.name),
    ...skills
      .map((s) => s.custom_name)
      .filter((name): name is string => typeof name === "string" && name.trim().length > 0),
  ];

  const catCodeMap = new Map(categories.map((c) => [c._id.toString(), c.code]));
  const catId = profile?.category_id ? profile.category_id.toString() : null;

  return {
    user_id: uid.toString(),
    onboarding_completed: user.onboarding_completed_at !== null,
    dob: profile?.dob ?? null,
    domicile_state_id: profile?.domicile_state_id
      ? profile.domicile_state_id.toString()
      : null,
    category_id: catId,
    category_code: catId ? catCodeMap.get(catId) ?? null : null,
    is_pwbd: Boolean(profile?.is_pwbd),
    is_ex_serviceman: Boolean(profile?.is_ex_serviceman),
    total_experience_months: profile?.total_experience_months ?? 0,
    open_to_all_india: Boolean(profile?.open_to_all_india),
    educations: educations.map((ed) => ({
      degree_id: ed.degree_id ? ed.degree_id.toString() : null,
      specialisation_id: ed.specialisation_id
        ? ed.specialisation_id.toString()
        : null,
      score: ed.score ?? null,
      score_type: ed.score_type ?? null,
      status: ed.status,
    })),
    skill_ids: skills
      .filter((s) => s.skill_id != null)
      .map((s) => s.skill_id!.toString()),
    skill_names: skillNames,
    certification_ids: certs.map((c) => c.certification_id.toString()),
    preferred_state_ids: (pref?.state_ids ?? []).map((id) => id.toString()),
    preferred_org_type_ids: (pref?.org_type_ids ?? []).map((id) => id.toString()),
    preferred_job_role_ids: (pref?.job_role_ids ?? []).map((id) => id.toString()),
  };
}

export async function getDefaultRelaxationMap(): Promise<Map<string, number>> {
  const rows = await CategoryRelaxation.find({ deleted_at: null }).lean();
  return new Map(rows.map((r) => [r.category_id.toString(), r.years]));
}

export async function recomputeMatchesForJob(
  jobId: Types.ObjectId | string,
): Promise<void> {
  try {
    const jid = jobId instanceof Types.ObjectId ? jobId : new Types.ObjectId(jobId);
    const jobDoc = await Job.findOne({ _id: jid, deleted_at: null })
      .select("status")
      .lean();

    if (!jobDoc || jobDoc.status !== "published") {
      await JobMatch.updateMany(
        { job_id: jid, deleted_at: null },
        { $set: { deleted_at: new Date() } },
      );
      return;
    }

    const evaluableJob = await loadEvaluableJob(jid);
    if (!evaluableJob) return;

    const [defaultRelax, activeUsers] = await Promise.all([
      getDefaultRelaxationMap(),
      User.find({
        deleted_at: null,
        status: "active",
        onboarding_completed_at: { $ne: null },
      })
        .select("_id")
        .lean(),
    ]);

    const now = new Date();
    for (const u of activeUsers) {
      const candidate = await loadEvaluableCandidate(u._id);
      if (!candidate) continue;
      const evaluation = evaluateCandidateForJob(
        candidate,
        evaluableJob,
        defaultRelax,
      );
      if (evaluation.eligible) {
        await JobMatch.findOneAndUpdate(
          { user_id: u._id, job_id: jid, deleted_at: null },
          {
            $set: {
              score: evaluation.score,
              matched_at: now,
              deleted_at: null,
            },
          },
          { upsert: true, returnDocument: "after" },
        );
      } else {
        await JobMatch.updateMany(
          { user_id: u._id, job_id: jid, deleted_at: null },
          { $set: { deleted_at: now } },
        );
      }
    }
  } catch (err) {
    logger.warn(
      { context: "MATCHING", err: err instanceof Error ? err.message : String(err) },
      "Best-effort job match recompute failed",
    );
  }
}

export async function recomputeMatchesForCandidate(
  userId: Types.ObjectId | string,
): Promise<void> {
  try {
    const uid = userId instanceof Types.ObjectId ? userId : new Types.ObjectId(userId);
    const candidate = await loadEvaluableCandidate(uid);
    const now = new Date();

    if (!candidate || !candidate.onboarding_completed) {
      await JobMatch.updateMany(
        { user_id: uid, deleted_at: null },
        { $set: { deleted_at: now } },
      );
      return;
    }

    const [defaultRelax, publishedJobs] = await Promise.all([
      getDefaultRelaxationMap(),
      Job.find({ status: "published", deleted_at: null }).select("_id").lean(),
    ]);

    for (const jobDoc of publishedJobs) {
      const evalJob = await loadEvaluableJob(jobDoc._id);
      if (!evalJob) continue;
      const evaluation = evaluateCandidateForJob(candidate, evalJob, defaultRelax);
      if (evaluation.eligible) {
        await JobMatch.findOneAndUpdate(
          { user_id: uid, job_id: jobDoc._id, deleted_at: null },
          {
            $set: {
              score: evaluation.score,
              matched_at: now,
              deleted_at: null,
            },
          },
          { upsert: true, returnDocument: "after" },
        );
      } else {
        await JobMatch.updateMany(
          { user_id: uid, job_id: jobDoc._id, deleted_at: null },
          { $set: { deleted_at: now } },
        );
      }
    }
  } catch (err) {
    logger.warn(
      { context: "MATCHING", err: err instanceof Error ? err.message : String(err) },
      "Best-effort candidate match recompute failed",
    );
  }
}
