import crypto from "node:crypto";
import { Types, type Model } from "mongoose";
import { waitUntil } from "@vercel/functions";
import {
  ActivityLog,
  Admin,
  CandidateCertification,
  CandidateEducation,
  CandidateProfile,
  CandidateSkill,
  Category,
  CategoryRelaxation,
  Certification,
  City,
  BgJob,
  CsvImport,
  CandidateExperience,
  Degree,
  Job,
  JobAgeRelaxation,
  JobCertification,
  JobDegree,
  JobDomicileState,
  JobMatch,
  JobPost,
  JobRoleLink,
  JobRoleMaster,
  CandidatePreference,
  JobSpecialisation,
  JobState,
  Notification,
  Organisation,
  OrganisationType,
  QualificationLevel,
  Resume,
  SavedJob,
  Session,
  Skill,
  Specialisation,
  State,
  User,
} from "../../models/index.js";
import { activityLogRepository } from "../../repositories/index.js";
import { authService } from "../auth/auth.service.js";
import { AuthError } from "../auth/auth.types.js";
import { sanitizeJobHtml } from "../../utils/sanitize-job-html.js";
import { revalidateWebCache } from "../jobs/revalidate-web.js";
import { recomputeMatchesForJob } from "../jobs/matching.service.js";
import { notificationsService } from "../notifications/notifications.service.js";

const ACTIVE_MASTER_FILTER = { is_active: true, deleted_at: null };

export class AdminPanelError extends Error {
  public readonly statusCode: number;
  public readonly field?: string;

  constructor(message: string, statusCode = 400, field?: string) {
    super(message);
    this.name = "AdminPanelError";
    this.statusCode = statusCode;
    this.field = field;
  }
}

export interface AuditContext {
  adminId: Types.ObjectId | string;
  ip?: string | null;
  userAgent?: string | null;
}


const CSV_EXPORT_MAX_ROWS = 5000;

/** Quotes a CSV cell and neutralises spreadsheet formula injection (=, +, -, @). */
function toCsvCell(value: unknown): string {
  let text = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  return `"${text.replace(/"/g, '""')}"`;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function slugify(value: string): string {
  const base = value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
  return base || "item";
}

async function generateUniqueOrganisationSlug(
  desiredSlug: string,
  excludeId?: Types.ObjectId,
): Promise<string> {
  const base = slugify(desiredSlug);
  let candidate = base;
  let suffix = 2;
  while (true) {
    const existing = await Organisation.exists({
      slug: candidate,
      deleted_at: null,
      ...(excludeId ? { _id: { $ne: excludeId } } : {}),
    });
    if (!existing) return candidate;
    candidate = `${base}-${suffix}`;
    suffix += 1;
  }
}

async function generateUniqueJobSlug(
  desiredSlug: string,
  excludeId?: Types.ObjectId,
): Promise<string> {
  const base = slugify(desiredSlug);
  let candidate = base;
  let counter = 2;
  while (counter < 50) {
    const existing = await Job.exists({
      slug: candidate,
      deleted_at: null,
      ...(excludeId ? { _id: { $ne: excludeId } } : {}),
    });
    if (!existing) return candidate;
    candidate = `${base}-${counter}`;
    counter += 1;
  }
  return `${base}-${crypto.randomUUID().slice(0, 6)}`;
}

/**
 * Parses RFC-4180 compliant CSV text into header + row records.
 */
export function parseCsvText(csvText: string): {
  headers: string[];
  rows: Array<Record<string, string>>;
} {
  const rowsRaw: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  const normalized = csvText.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  for (let i = 0; i < normalized.length; i += 1) {
    const ch = normalized[i];
    const next = normalized[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell.trim());
      cell = "";
    } else if (ch === "\n") {
      row.push(cell.trim());
      if (row.some((c) => c !== "")) {
        rowsRaw.push(row);
      }
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }

  row.push(cell.trim());
  if (row.some((c) => c !== "")) {
    rowsRaw.push(row);
  }

  if (rowsRaw.length === 0) {
    return { headers: [], rows: [] };
  }

  const headers = rowsRaw[0].map((h) => h.toLowerCase().trim());
  const rows = rowsRaw.slice(1).map((cols) => {
    const record: Record<string, string> = {};
    headers.forEach((header, idx) => {
      record[header] = cols[idx] ?? "";
    });
    return record;
  });

  return { headers, rows };
}

export const CSV_TEMPLATE_HEADER =
  "title,organisation_slug,department,advt_no,notification_date,total_vacancies,pay_scale,start_date,last_date,fee_last_date,exam_date_text,fee_text,min_age,max_age,age_cutoff_date,min_percent,final_year_allowed,min_experience_months,degrees,specialisations,states,domicile_states,roles,certifications,eligibility_html,selection_html,how_to_apply_html,notification_url,apply_url,official_website,is_featured,salary_min,salary_max,meta_title,meta_description,post_vacancies,age_relaxations";

export const CSV_TEMPLATE_SAMPLE_ROW = [
  '"Scientist/Engineer SC (Computer Science)"',
  "isro",
  '"Department of Space"',
  '"ISRO-ICRB-2026-CS"',
  "2026-12-01",
  "45",
  '"Pay Level 10 (56100 - 177500)"',
  "2026-12-01",
  "2026-12-30",
  "2026-12-31",
  '"To be announced"',
  '"Gen/OBC: 250 | SC/ST/PwBD/Women: Nil"',
  "18",
  "28",
  "2026-12-30",
  "65",
  "false",
  "0",
  '"be-btech"',
  '"Computer Science"',
  '"gujarat|delhi"',
  '""',
  '"software-developer"',
  '""',
  '"B.E./B.Tech in Computer Science with minimum 65% aggregate."',
  '"Written Test followed by Interview"',
  '"Apply online via official recruitment portal before closing date."',
  "https://www.isro.gov.in/",
  "https://www.isro.gov.in/",
  "https://www.isro.gov.in/",
  "true",
  "",
  "",
  "",
  "",
  "",
  "",
].join(",");

// =========================================================================
// Master Data registry & helpers (skills, certifications, job roles, states,
// cities, categories, qualification levels, degrees, specialisations, org types)
// =========================================================================

type MasterModel = Model<Record<string, unknown>>;

const MASTER_REGISTRY: Record<string, MasterModel> = {
  skills: Skill as unknown as MasterModel,
  certifications: Certification as unknown as MasterModel,
  "job-roles": JobRoleMaster as unknown as MasterModel,
  states: State as unknown as MasterModel,
  cities: City as unknown as MasterModel,
  categories: Category as unknown as MasterModel,
  "qualification-levels": QualificationLevel as unknown as MasterModel,
  degrees: Degree as unknown as MasterModel,
  specialisations: Specialisation as unknown as MasterModel,
  "organisation-types": OrganisationType as unknown as MasterModel,
};

const MASTER_LABELS: Record<string, string> = {
  skills: "Skill",
  certifications: "Certification",
  "job-roles": "Job Role",
  states: "State",
  cities: "City",
  categories: "Category",
  "qualification-levels": "Qualification Level",
  degrees: "Degree",
  specialisations: "Specialisation",
  "organisation-types": "Organisation Type",
};

/**
 * Where each master record can still be referenced. Deleting is blocked while
 * any live row points at it, so jobs / candidates never end up with dangling ids.
 * (Pivot rows of deleted jobs are already cleared by deleteJob.)
 */
const MASTER_REFERENCES: Record<
  string,
  Array<{ model: MasterModel; field: string; label: string }>
> = {
  skills: [
    { model: CandidateSkill as unknown as MasterModel, field: "skill_id", label: "candidate skill(s)" },
  ],
  certifications: [
    { model: CandidateCertification as unknown as MasterModel, field: "certification_id", label: "candidate certification(s)" },
    { model: JobCertification as unknown as MasterModel, field: "certification_id", label: "job(s)" },
  ],
  "job-roles": [
    { model: CandidatePreference as unknown as MasterModel, field: "job_role_ids", label: "candidate preference(s)" },
    { model: JobRoleLink as unknown as MasterModel, field: "job_role_id", label: "job(s)" },
  ],
  states: [
    { model: CandidatePreference as unknown as MasterModel, field: "state_ids", label: "candidate preference(s)" },
    { model: City as unknown as MasterModel, field: "state_id", label: "city/cities" },
    { model: Organisation as unknown as MasterModel, field: "state_id", label: "organisation(s)" },
    { model: JobState as unknown as MasterModel, field: "state_id", label: "job(s)" },
    { model: JobDomicileState as unknown as MasterModel, field: "state_id", label: "job domicile rule(s)" },
    { model: CandidateProfile as unknown as MasterModel, field: "domicile_state_id", label: "candidate(s)" },
  ],
  cities: [
    { model: CandidateProfile as unknown as MasterModel, field: "city_id", label: "candidate(s)" },
  ],
  categories: [
    { model: CandidateProfile as unknown as MasterModel, field: "category_id", label: "candidate(s)" },
    { model: JobAgeRelaxation as unknown as MasterModel, field: "category_id", label: "job age relaxation(s)" },
  ],
  "qualification-levels": [
    { model: Degree as unknown as MasterModel, field: "qualification_level_id", label: "degree(s)" },
  ],
  degrees: [
    { model: Specialisation as unknown as MasterModel, field: "degree_id", label: "specialisation(s)" },
    { model: JobDegree as unknown as MasterModel, field: "degree_id", label: "job(s)" },
    { model: CandidateEducation as unknown as MasterModel, field: "degree_id", label: "candidate education record(s)" },
  ],
  specialisations: [
    { model: JobSpecialisation as unknown as MasterModel, field: "specialisation_id", label: "job(s)" },
    { model: CandidateEducation as unknown as MasterModel, field: "specialisation_id", label: "candidate education record(s)" },
  ],
  "organisation-types": [
    { model: CandidatePreference as unknown as MasterModel, field: "org_type_ids", label: "candidate preference(s)" },
    { model: Organisation as unknown as MasterModel, field: "organisation_type_id", label: "organisation(s)" },
  ],
};

function masterExtraFields(
  resource: string,
  input: {
    code: string | null;
    issuing_authority: string | null;
    sort_order: number | null;
    state_id: string | null;
    degree_id: string | null;
    qualification_level_id: string | null;
  },
): Record<string, unknown> {
  const extra: Record<string, unknown> = {};
  if ((resource === "categories" || resource === "states") && input.code) extra.code = input.code.toUpperCase();
  if (resource === "certifications" && input.issuing_authority)
    extra.issuing_authority = input.issuing_authority;
  if (resource === "qualification-levels" && input.sort_order !== null)
    extra.sort_order = input.sort_order;
  if (resource === "cities" && input.state_id)
    extra.state_id = new Types.ObjectId(input.state_id);
  if (resource === "degrees" && input.qualification_level_id)
    extra.qualification_level_id = new Types.ObjectId(input.qualification_level_id);
  if (resource === "specialisations" && input.degree_id)
    extra.degree_id = new Types.ObjectId(input.degree_id);
  return extra;
}

async function saveDefaultRelaxation(
  resource: string,
  categoryId: Types.ObjectId,
  years: number | null | undefined,
): Promise<void> {
  if (resource !== "categories" || years === null || years === undefined) return;
  await CategoryRelaxation.findOneAndUpdate(
    { category_id: categoryId, deleted_at: null },
    { $set: { years } },
    { upsert: true },
  );
}

async function requireMasterRefs(
  resource: string,
  input: {
    state_id: string | null;
    degree_id: string | null;
    qualification_level_id: string | null;
  },
): Promise<void> {
  const checks: Array<PromiseLike<unknown>> = [];
  if (resource === "cities" && input.state_id)
    checks.push(State.exists({ _id: input.state_id, ...ACTIVE_MASTER_FILTER }).exec());
  if (resource === "degrees" && input.qualification_level_id)
    checks.push(
      QualificationLevel.exists({
        _id: input.qualification_level_id,
        ...ACTIVE_MASTER_FILTER,
      }).exec(),
    );
  if (resource === "specialisations" && input.degree_id)
    checks.push(Degree.exists({ _id: input.degree_id, ...ACTIVE_MASTER_FILTER }).exec());
  const results = await Promise.all(checks);
  if (results.some((ok) => !ok)) {
    throw new AdminPanelError("One of the selected references is invalid.", 400);
  }
}

export interface AdminMasterItem {
  id: string;
  name: string;
  slug: string | null;
  code: string | null;
  issuing_authority: string | null;
  sort_order: number | null;
  state_id: string | null;
  state_name: string | null;
  degree_id: string | null;
  degree_name: string | null;
  qualification_level_id: string | null;
  qualification_level_name: string | null;
  relaxation_years?: number | null;
  is_active: boolean;
  created_at: string | null;
}

export class AdminPanelService {
  // =========================================================================
  // Dashboard Stats
  // =========================================================================
  private getIstWindowBounds(now = new Date()) {
    const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
    const istNow = new Date(now.getTime() + IST_OFFSET_MS);
    const year = istNow.getUTCFullYear();
    const month = istNow.getUTCMonth();
    const day = istNow.getUTCDate();

    const todayStartIst = new Date(
      Date.UTC(year, month, day, 0, 0, 0, 0) - IST_OFFSET_MS,
    );
    const sevenDaysEndIst = new Date(
      Date.UTC(year, month, day + 7, 23, 59, 59, 999) - IST_OFFSET_MS,
    );
    const thirtyDaysStartIst = new Date(
      Date.UTC(year, month, day - 29, 0, 0, 0, 0) - IST_OFFSET_MS,
    );

    const dayKeys30: string[] = [];
    for (let offset = 29; offset >= 0; offset -= 1) {
      const d = new Date(Date.UTC(year, month, day - offset));
      dayKeys30.push(d.toISOString().slice(0, 10));
    }

    return { todayStartIst, sevenDaysEndIst, thirtyDaysStartIst, dayKeys30 };
  }

  private buildAttentionJobFilter(
    attention: "closing_7d" | "expired_published" | "incomplete",
    bounds: ReturnType<AdminPanelService["getIstWindowBounds"]>,
  ): Record<string, unknown> {
    if (attention === "closing_7d") {
      return {
        status: "published",
        last_date: { $gte: bounds.todayStartIst, $lte: bounds.sevenDaysEndIst },
      };
    }
    if (attention === "expired_published") {
      return {
        status: "published",
        last_date: { $ne: null, $lt: bounds.todayStartIst },
      };
    }
    return {
      status: { $in: ["draft", "published"] },
      $or: [
        { last_date: null },
        { notification_url: null },
        { apply_url: null },
        { total_vacancies: null },
      ],
    };
  }

  public async getDashboardStats() {
    const now = new Date();
    const bounds = this.getIstWindowBounds(now);
    const sevenDaysAgo = new Date(bounds.todayStartIst.getTime() - 6 * 24 * 60 * 60 * 1000);

    const [
      totalCandidates,
      newToday,
      new7d,
      new30d,
      onboardedCount,
      totalJobs,
      publishedJobs,
      draftJobs,
      expiredJobs,
      closingIn7d,
      expiredPublishedJobs,
      incompleteJobs,
      failedImports,
      featuredJobs,
      organisationsTotal,
      masterCounts,
      topSavedAgg,
      recentLogs,
      signupsAgg,
      emailSentToday,
      pushSentToday,
      notificationFailedToday,
      failedBgJobs,
    ] = await Promise.all([
      User.countDocuments({ deleted_at: null }),
      User.countDocuments({ deleted_at: null, createdAt: { $gte: bounds.todayStartIst } }),
      User.countDocuments({ deleted_at: null, createdAt: { $gte: sevenDaysAgo } }),
      User.countDocuments({ deleted_at: null, createdAt: { $gte: bounds.thirtyDaysStartIst } }),
      User.countDocuments({
        deleted_at: null,
        onboarding_completed_at: { $ne: null },
      }),
      Job.countDocuments({ deleted_at: null }),
      Job.countDocuments({ deleted_at: null, status: "published" }),
      Job.countDocuments({ deleted_at: null, status: "draft" }),
      Job.countDocuments({ deleted_at: null, status: "expired" }),
      Job.countDocuments({
        deleted_at: null,
        ...this.buildAttentionJobFilter("closing_7d", bounds),
      }),
      Job.countDocuments({
        deleted_at: null,
        ...this.buildAttentionJobFilter("expired_published", bounds),
      }),
      Job.countDocuments({
        deleted_at: null,
        ...this.buildAttentionJobFilter("incomplete", bounds),
      }),
      CsvImport.countDocuments({ status: "failed" }),
      Job.countDocuments({
        deleted_at: null,
        status: "published",
        is_featured: true,
      }),
      Organisation.countDocuments({ deleted_at: null }),
      Promise.all([
        Skill.countDocuments(ACTIVE_MASTER_FILTER),
        Certification.countDocuments(ACTIVE_MASTER_FILTER),
        JobRoleMaster.countDocuments(ACTIVE_MASTER_FILTER),
        Degree.countDocuments(ACTIVE_MASTER_FILTER),
        Specialisation.countDocuments(ACTIVE_MASTER_FILTER),
        QualificationLevel.countDocuments(ACTIVE_MASTER_FILTER),
        Category.countDocuments(ACTIVE_MASTER_FILTER),
        State.countDocuments(ACTIVE_MASTER_FILTER),
        City.countDocuments(ACTIVE_MASTER_FILTER),
        OrganisationType.countDocuments(ACTIVE_MASTER_FILTER),
      ]),
      SavedJob.aggregate([
        { $match: { deleted_at: null } },
        { $group: { _id: "$job_id", saves: { $sum: 1 } } },
        { $sort: { saves: -1 } },
        { $limit: 5 },
      ]),
      activityLogRepository.findRecent({ limit: 8 }),
      User.aggregate([
        {
          $match: {
            deleted_at: null,
            createdAt: { $gte: bounds.thirtyDaysStartIst },
          },
        },
        {
          $group: {
            _id: {
              $dateToString: {
                format: "%Y-%m-%d",
                date: "$createdAt",
                timezone: "Asia/Kolkata",
              },
            },
            count: { $sum: 1 },
          },
        },
      ]),
      Notification.countDocuments({
        deleted_at: null,
        channel: "email",
        delivery_status: "sent",
        createdAt: { $gte: bounds.todayStartIst },
      }),
      Notification.countDocuments({
        deleted_at: null,
        channel: "push",
        delivery_status: "sent",
        createdAt: { $gte: bounds.todayStartIst },
      }),
      Notification.countDocuments({
        deleted_at: null,
        delivery_status: "failed",
        createdAt: { $gte: bounds.todayStartIst },
      }),
      BgJob.countDocuments({ status: "failed" }),
    ]);

    const masterTotal = masterCounts.reduce((sum, count) => sum + count, 0);

    const topJobIds = topSavedAgg.map((item) => item._id);
    const adminIds = [
      ...new Set(
        recentLogs.logs
          .map((log) => (log.admin_id ? log.admin_id.toString() : ""))
          .filter(Boolean),
      ),
    ];

    const [topJobsDocs, actorDocs] = await Promise.all([
      topJobIds.length > 0
        ? Job.find({ _id: { $in: topJobIds }, deleted_at: null })
            .select("_id title slug status last_date")
            .lean()
        : Promise.resolve([]),
      adminIds.length > 0
        ? Admin.find({ _id: { $in: adminIds.map((id) => new Types.ObjectId(id)) } })
            .select("_id name email")
            .lean()
        : Promise.resolve([]),
    ]);

    const jobLookup = new Map(topJobsDocs.map((j) => [j._id.toString(), j]));
    const actorLookup = new Map(
      actorDocs.map((a) => [
        a._id.toString(),
        { name: a.name, email: a.email },
      ]),
    );

    const signupMap = new Map<string, number>(
      (signupsAgg as Array<{ _id: string; count: number }>).map((row) => [
        row._id,
        row.count,
      ]),
    );
    const signups30d = bounds.dayKeys30.map((dateStr) => ({
      date: dateStr,
      count: signupMap.get(dateStr) ?? 0,
    }));

    const onboardingPercent =
      totalCandidates > 0
        ? Math.round((onboardedCount / totalCandidates) * 100)
        : 0;

    return {
      candidates: {
        total: totalCandidates,
        new_today: newToday,
        new_7d: new7d,
        new_30d: new30d,
        onboarding_completed_count: onboardedCount,
        onboarding_completion_percent: onboardingPercent,
      },
      jobs: {
        total: totalJobs,
        published: publishedJobs,
        draft: draftJobs,
        expired: expiredJobs,
        closing_this_week: closingIn7d,
        featured: featuredJobs,
      },
      organisations_total: organisationsTotal,
      master_total: masterTotal,
      needs_attention: {
        closing_in_7d: closingIn7d,
        expired_published: expiredPublishedJobs,
        drafts: draftJobs,
        failed_imports: failedImports,
        incomplete_listings: incompleteJobs,
        failed_bg_jobs: failedBgJobs,
      },
      notifications_today: {
        email_sent: emailSentToday,
        push_sent: pushSentToday,
        failed: notificationFailedToday,
      },
      signups_30d: signups30d,
      top_saved_jobs: topSavedAgg
        .map((row) => {
          const job = jobLookup.get(String(row._id));
          if (!job) return null;
          return {
            job_id: job._id.toString(),
            title: job.title,
            slug: job.slug,
            status: job.status,
            last_date: job.last_date
              ? job.last_date.toISOString().slice(0, 10)
              : null,
            saves: row.saves as number,
          };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null),
      recent_activity: recentLogs.logs.map((log) => ({
        id: log._id.toString(),
        action: log.action,
        subject_type: log.subject_type,
        description: log.description ?? null,
        actor: log.admin_id
          ? (actorLookup.get(log.admin_id.toString()) ?? null)
          : null,
        changes:
          log.changes && typeof log.changes === "object"
            ? (log.changes as Record<string, unknown>)
            : null,
        created_at: log.createdAt ? log.createdAt.toISOString() : null,
      })),
    };
  }

  // =========================================================================
  // Organisations CRUD
  // =========================================================================
  public async listOrganisations(query: {
    page: number;
    per_page: number;
    search: string;
    organisation_type_id?: string;
    state_id?: string;
  }) {
    const filter: Record<string, unknown> = { deleted_at: null };
    if (query.search) {
      const regex = new RegExp(escapeRegex(query.search), "i");
      filter.$or = [{ name: regex }, { slug: regex }];
    }
    if (query.organisation_type_id) {
      filter.organisation_type_id = new Types.ObjectId(query.organisation_type_id);
    }
    if (query.state_id) {
      filter.state_id = new Types.ObjectId(query.state_id);
    }

    const skip = (query.page - 1) * query.per_page;
    const [items, total, orgTypes, states] = await Promise.all([
      Organisation.find(filter)
        .sort({ name: 1 })
        .skip(skip)
        .limit(query.per_page)
        .lean(),
      Organisation.countDocuments(filter),
      OrganisationType.find(ACTIVE_MASTER_FILTER).select("_id name slug").lean(),
      State.find(ACTIVE_MASTER_FILTER).select("_id name code").lean(),
    ]);

    const typeMap = new Map(orgTypes.map((t) => [t._id.toString(), t.name]));
    const stateMap = new Map(states.map((s) => [s._id.toString(), s.name]));

    return {
      items: items.map((org) => ({
        id: org._id.toString(),
        name: org.name,
        slug: org.slug,
        organisation_type_id: org.organisation_type_id.toString(),
        organisation_type_name:
          typeMap.get(org.organisation_type_id.toString()) ?? "Other",
        state_id: org.state_id ? org.state_id.toString() : null,
        state_name: org.state_id
          ? stateMap.get(org.state_id.toString()) ?? null
          : "All-India",
        logo: org.logo ?? null,
        website: org.website ?? null,
        is_active: org.is_active !== false,
        created_at: org.createdAt ? org.createdAt.toISOString() : null,
      })),
      meta: {
        current_page: query.page,
        per_page: query.per_page,
        total,
        last_page: Math.max(1, Math.ceil(total / query.per_page)),
      },
    };
  }

  public async createOrganisation(
    input: {
      name: string;
      slug: string | null;
      organisation_type_id: string;
      state_id: string | null;
      logo: string | null;
      website: string | null;
      is_active?: boolean;
    },
    audit: AuditContext,
  ) {
    const [typeExists, stateExists] = await Promise.all([
      OrganisationType.exists({
        _id: input.organisation_type_id,
        ...ACTIVE_MASTER_FILTER,
      }),
      input.state_id
        ? State.exists({ _id: input.state_id, ...ACTIVE_MASTER_FILTER })
        : Promise.resolve(true),
    ]);

    if (!typeExists) {
      throw new AdminPanelError(
        "Selected organisation type is invalid.",
        400,
        "organisation_type_id",
      );
    }
    if (!stateExists) {
      throw new AdminPanelError("Selected state is invalid.", 400, "state_id");
    }

    const slug = await generateUniqueOrganisationSlug(input.slug || input.name);
    const created = await Organisation.create({
      name: input.name,
      slug,
      organisation_type_id: new Types.ObjectId(input.organisation_type_id),
      state_id: input.state_id ? new Types.ObjectId(input.state_id) : null,
      logo: input.logo,
      website: input.website,
      is_active: input.is_active ?? true,
      deleted_at: null,
    });

    await activityLogRepository.logActivity({
      admin_id: audit.adminId,
      action: "create",
      subject_type: "Organisation",
      subject_id: created._id,
      description: `Created organisation "${created.name}" (${created.slug})`,
      ip_address: audit.ip ?? null,
      user_agent: audit.userAgent ?? null,
    });

    await revalidateWebCache();

    return {
      id: created._id.toString(),
      name: created.name,
      slug: created.slug,
      organisation_type_id: created.organisation_type_id.toString(),
      state_id: created.state_id ? created.state_id.toString() : null,
      logo: created.logo ?? null,
      website: created.website ?? null,
    };
  }

  public async updateOrganisation(
    orgId: string,
    input: {
      name: string;
      slug: string | null;
      organisation_type_id: string;
      state_id: string | null;
      logo: string | null;
      website: string | null;
      is_active?: boolean;
    },
    audit: AuditContext,
  ) {
    const existing = await Organisation.findOne({
      _id: new Types.ObjectId(orgId),
      deleted_at: null,
    });
    if (!existing) {
      throw new AdminPanelError("Organisation not found.", 404);
    }

    const [typeExists, stateExists] = await Promise.all([
      OrganisationType.exists({
        _id: input.organisation_type_id,
        ...ACTIVE_MASTER_FILTER,
      }),
      input.state_id
        ? State.exists({ _id: input.state_id, ...ACTIVE_MASTER_FILTER })
        : Promise.resolve(true),
    ]);
    if (!typeExists) {
      throw new AdminPanelError(
        "Selected organisation type is invalid.",
        400,
        "organisation_type_id",
      );
    }
    if (!stateExists) {
      throw new AdminPanelError("Selected state is invalid.", 400, "state_id");
    }

    const nextSlug = input.slug
      ? await generateUniqueOrganisationSlug(input.slug, existing._id)
      : existing.slug;

    const updated = await Organisation.findOneAndUpdate(
      { _id: existing._id, deleted_at: null },
      {
        $set: {
          name: input.name,
          slug: nextSlug,
          organisation_type_id: new Types.ObjectId(input.organisation_type_id),
          state_id: input.state_id ? new Types.ObjectId(input.state_id) : null,
          logo: input.logo,
          website: input.website,
          ...(input.is_active === undefined ? {} : { is_active: input.is_active }),
        },
      },
      { returnDocument: "after" },
    );

    const changedOrgFields: string[] = [];
    if (existing.name !== input.name) changedOrgFields.push("name");
    if (existing.slug !== nextSlug) changedOrgFields.push("slug");
    if (existing.organisation_type_id?.toString() !== input.organisation_type_id)
      changedOrgFields.push("organisation_type_id");
    if ((existing.state_id?.toString() ?? null) !== (input.state_id ?? null))
      changedOrgFields.push("state_id");
    if ((existing.website ?? null) !== (input.website ?? null))
      changedOrgFields.push("website");

    await activityLogRepository.logActivity({
      admin_id: audit.adminId,
      action: "update",
      subject_type: "Organisation",
      subject_id: existing._id,
      description: `Updated organisation "${input.name}"`,
      changes: changedOrgFields.length > 0 ? { fields: changedOrgFields } : null,
      ip_address: audit.ip ?? null,
      user_agent: audit.userAgent ?? null,
    });

    await revalidateWebCache();

    return {
      id: updated!._id.toString(),
      name: updated!.name,
      slug: updated!.slug,
      organisation_type_id: updated!.organisation_type_id.toString(),
      state_id: updated!.state_id ? updated!.state_id.toString() : null,
      logo: updated!.logo ?? null,
      website: updated!.website ?? null,
    };
  }

  public async deleteOrganisation(orgId: string, audit: AuditContext) {
    const oid = new Types.ObjectId(orgId);
    const activeJobCount = await Job.countDocuments({
      organisation_id: oid,
      deleted_at: null,
    });
    if (activeJobCount > 0) {
      throw new AdminPanelError(
        `Cannot delete organisation while ${activeJobCount} active or draft job(s) reference it.`,
        409,
      );
    }

    // Hard delete: the row is removed from the database permanently.
    const deleted = await Organisation.findOneAndDelete({ _id: oid });
    if (!deleted) {
      throw new AdminPanelError("Organisation not found.", 404);
    }

    await activityLogRepository.logActivity({
      admin_id: audit.adminId,
      action: "delete",
      subject_type: "Organisation",
      subject_id: oid,
      description: `Deleted organisation "${deleted.name}"`,
      ip_address: audit.ip ?? null,
      user_agent: audit.userAgent ?? null,
    });

    await revalidateWebCache();

    return { deleted: true, id: orgId };
  }

  // =========================================================================
  // Jobs CRUD (with relational pivots & activity logs)
  // =========================================================================
  private async syncJobRelations(
    jobId: Types.ObjectId,
    relations: {
      degree_ids: string[];
      specialisation_ids: string[];
      state_ids: string[];
      domicile_state_ids: string[];
      job_role_ids: string[];
      certification_ids: string[];
      posts: Array<{
        post_name: string;
        vacancies: number;
        category_split?: Record<string, number> | null;
      }>;
      age_relaxations: Array<{ category_id: string; years: number }>;
    },
  ): Promise<void> {
    const now = new Date();
    const markDeleted = { deleted_at: now };

    await Promise.all([
      JobDegree.updateMany({ job_id: jobId, deleted_at: null }, { $set: markDeleted }),
      JobSpecialisation.updateMany(
        { job_id: jobId, deleted_at: null },
        { $set: markDeleted },
      ),
      JobState.updateMany({ job_id: jobId, deleted_at: null }, { $set: markDeleted }),
      JobDomicileState.updateMany(
        { job_id: jobId, deleted_at: null },
        { $set: markDeleted },
      ),
      JobRoleLink.updateMany(
        { job_id: jobId, deleted_at: null },
        { $set: markDeleted },
      ),
      JobCertification.updateMany(
        { job_id: jobId, deleted_at: null },
        { $set: markDeleted },
      ),
      JobPost.updateMany({ job_id: jobId, deleted_at: null }, { $set: markDeleted }),
      JobAgeRelaxation.updateMany(
        { job_id: jobId, deleted_at: null },
        { $set: markDeleted },
      ),
    ]);

    const unique = (arr: string[]) => [...new Set(arr)];
    const degreeIds = unique(relations.degree_ids);
    const specIds = unique(relations.specialisation_ids);
    const stateIds = unique(relations.state_ids);
    const domicileStateIds = unique(relations.domicile_state_ids);
    const roleIds = unique(relations.job_role_ids);
    const certIds = unique(relations.certification_ids);

    await Promise.all([
      degreeIds.length > 0
        ? JobDegree.insertMany(
            degreeIds.map((id) => ({
              job_id: jobId,
              degree_id: new Types.ObjectId(id),
              deleted_at: null,
            })),
          )
        : Promise.resolve(),
      specIds.length > 0
        ? JobSpecialisation.insertMany(
            specIds.map((id) => ({
              job_id: jobId,
              specialisation_id: new Types.ObjectId(id),
              deleted_at: null,
            })),
          )
        : Promise.resolve(),
      stateIds.length > 0
        ? JobState.insertMany(
            stateIds.map((id) => ({
              job_id: jobId,
              state_id: new Types.ObjectId(id),
              deleted_at: null,
            })),
          )
        : Promise.resolve(),
      domicileStateIds.length > 0
        ? JobDomicileState.insertMany(
            domicileStateIds.map((id) => ({
              job_id: jobId,
              state_id: new Types.ObjectId(id),
              deleted_at: null,
            })),
          )
        : Promise.resolve(),
      roleIds.length > 0
        ? JobRoleLink.insertMany(
            roleIds.map((id) => ({
              job_id: jobId,
              job_role_id: new Types.ObjectId(id),
              deleted_at: null,
            })),
          )
        : Promise.resolve(),
      certIds.length > 0
        ? JobCertification.insertMany(
            certIds.map((id) => ({
              job_id: jobId,
              certification_id: new Types.ObjectId(id),
              deleted_at: null,
            })),
          )
        : Promise.resolve(),
      relations.posts.length > 0
        ? JobPost.insertMany(
            relations.posts.map((p) => ({
              job_id: jobId,
              post_name: p.post_name,
              vacancies: p.vacancies,
              category_split: p.category_split ?? null,
              deleted_at: null,
            })),
          )
        : Promise.resolve(),
      relations.age_relaxations.length > 0
        ? JobAgeRelaxation.insertMany(
            relations.age_relaxations.map((ar) => ({
              job_id: jobId,
              category_id: new Types.ObjectId(ar.category_id),
              years: ar.years,
              deleted_at: null,
            })),
          )
        : Promise.resolve(),
    ]);
  }

  /** Admin actions recorded against one job, newest first. */
  public async getJobActivity(jobId: string, page = 1, perPage = 20) {
    const jid = new Types.ObjectId(jobId);
    if (!(await Job.exists({ _id: jid, deleted_at: null }))) {
      throw new AdminPanelError("Job not found.", 404);
    }
    const filter = { subject_type: "Job", subject_id: jid };
    const [rows, total] = await Promise.all([
      ActivityLog.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * perPage)
        .limit(perPage)
        .lean(),
      ActivityLog.countDocuments(filter),
    ]);
    const admins = await Admin.find({ _id: { $in: rows.flatMap((r) => r.admin_id ?? []) } })
      .select("_id name email")
      .lean();
    const adminNames = new Map(admins.map((a) => [a._id.toString(), a.name || a.email]));
    return {
      items: rows.map((r) => ({
        id: r._id.toString(),
        action: r.action,
        description: r.description ?? null,
        admin_name: (r.admin_id && adminNames.get(r.admin_id.toString())) || null,
        created_at: r.createdAt ? r.createdAt.toISOString() : null,
      })),
      meta: {
        current_page: page,
        per_page: perPage,
        total,
        last_page: Math.max(1, Math.ceil(total / perPage)),
      },
    };
  }

  /** One job as CSV, in the same columns and value formats as the import template. */
  public async exportJobCsv(jobId: string): Promise<{ filename: string; csv: string }> {
    const job = await this.getHydratedJob(jobId);
    type Named = { _id: Types.ObjectId; slug?: string; name: string };
    const byIds = async (model: unknown, ids: string[]): Promise<Named[]> =>
      ids.length > 0
        ? ((await (model as Model<Named>)
            .find({ _id: { $in: ids } })
            .select("_id slug name")
            .lean()) as unknown as Named[])
        : [];

    const [org, degrees, specs, states, domicileStates, roles, certs, categories] =
      await Promise.all([
        Organisation.findOne({ _id: job.organisation_id }).select("slug").lean(),
        byIds(Degree, job.degree_ids),
        byIds(Specialisation, job.specialisation_ids),
        byIds(State, job.state_ids),
        byIds(State, job.domicile_state_ids),
        byIds(JobRoleMaster, job.job_role_ids),
        byIds(Certification, job.certification_ids),
        byIds(Category, job.age_relaxations.map((a) => a.category_id)),
      ]);

    const join = (docs: Named[], field: "slug" | "name") => docs.map((d) => d[field]).join("|");
    const categoryNames = new Map(categories.map((c) => [c._id.toString(), c.name]));
    const values: Record<string, unknown> = {
      ...job,
      organisation_slug: org?.slug ?? "",
      degrees: join(degrees, "slug"),
      specialisations: join(specs, "name"),
      states: join(states, "slug"),
      domicile_states: join(domicileStates, "slug"),
      roles: join(roles, "slug"),
      certifications: join(certs, "name"),
      post_vacancies: job.posts.map((p) => `${p.post_name}:${p.vacancies}`).join("|"),
      age_relaxations: job.age_relaxations
        .map((a) => `${categoryNames.get(a.category_id) ?? a.category_id}:${a.years}`)
        .join("|"),
    };

    const row = CSV_TEMPLATE_HEADER.split(",").map((column) => toCsvCell(values[column]));
    return { filename: `${job.slug}.csv`, csv: `${CSV_TEMPLATE_HEADER}\n${row.join(",")}\n` };
  }

  public async getHydratedJob(jobId: string | Types.ObjectId) {
    const jid = jobId instanceof Types.ObjectId ? jobId : new Types.ObjectId(jobId);
    const job = await Job.findOne({ _id: jid, deleted_at: null }).lean();
    if (!job) {
      throw new AdminPanelError("Job not found.", 404);
    }

    const [
      org,
      degrees,
      specs,
      states,
      domicileStates,
      roles,
      certs,
      posts,
      ageRelaxations,
    ] = await Promise.all([
      Organisation.findOne({ _id: job.organisation_id, deleted_at: null })
        .select("_id name slug")
        .lean(),
      JobDegree.find({ job_id: jid, deleted_at: null }).lean(),
      JobSpecialisation.find({ job_id: jid, deleted_at: null }).lean(),
      JobState.find({ job_id: jid, deleted_at: null }).lean(),
      JobDomicileState.find({ job_id: jid, deleted_at: null }).lean(),
      JobRoleLink.find({ job_id: jid, deleted_at: null }).lean(),
      JobCertification.find({ job_id: jid, deleted_at: null }).lean(),
      JobPost.find({ job_id: jid, deleted_at: null }).lean(),
      JobAgeRelaxation.find({ job_id: jid, deleted_at: null }).lean(),
    ]);

    return {
      id: job._id.toString(),
      title: job.title,
      slug: job.slug,
      organisation_id: job.organisation_id.toString(),
      organisation_name: org?.name ?? "Unknown Organisation",
      department: job.department ?? null,
      advt_no: job.advt_no ?? null,
      notification_date: job.notification_date
        ? job.notification_date.toISOString().slice(0, 10)
        : null,
      total_vacancies: job.total_vacancies ?? null,
      pay_scale: job.pay_scale ?? null,
      salary_min: job.salary_min ?? null,
      salary_max: job.salary_max ?? null,
      start_date: job.start_date ? job.start_date.toISOString().slice(0, 10) : null,
      last_date: job.last_date ? job.last_date.toISOString().slice(0, 10) : null,
      fee_last_date: job.fee_last_date
        ? job.fee_last_date.toISOString().slice(0, 10)
        : null,
      exam_date_text: job.exam_date_text ?? null,
      fee_text: job.fee_text ?? null,
      min_age: job.min_age ?? null,
      max_age: job.max_age ?? null,
      age_cutoff_date: job.age_cutoff_date
        ? job.age_cutoff_date.toISOString().slice(0, 10)
        : null,
      min_percent: job.min_percent ?? null,
      final_year_allowed: job.final_year_allowed ?? false,
      min_experience_months: job.min_experience_months ?? null,
      eligibility_html: job.eligibility_html ?? null,
      selection_html: job.selection_html ?? null,
      how_to_apply_html: job.how_to_apply_html ?? null,
      notification_url: job.notification_url ?? null,
      apply_url: job.apply_url ?? null,
      official_website: job.official_website ?? null,
      meta_title: job.meta_title ?? null,
      meta_description: job.meta_description ?? null,
      status: job.status,
      is_featured: job.is_featured ?? false,
      published_at: job.published_at ? job.published_at.toISOString() : null,
      created_at: job.createdAt ? job.createdAt.toISOString() : null,
      degree_ids: degrees.map((d) => d.degree_id.toString()),
      specialisation_ids: specs.map((s) => s.specialisation_id.toString()),
      state_ids: states.map((s) => s.state_id.toString()),
      domicile_state_ids: domicileStates.map((s) => s.state_id.toString()),
      job_role_ids: roles.map((r) => r.job_role_id.toString()),
      certification_ids: certs.map((c) => c.certification_id.toString()),
      posts: posts.map((p) => ({
        post_name: p.post_name,
        vacancies: p.vacancies,
        category_split: p.category_split ?? null,
      })),
      age_relaxations: ageRelaxations.map((ar) => ({
        category_id: ar.category_id.toString(),
        years: ar.years,
      })),
    };
  }

  public async listJobs(query: {
    page: number;
    per_page: number;
    search: string;
    status?: "draft" | "published" | "expired" | "archived";
    organisation_id?: string;
    organisation_type_id?: string;
    last_date_from?: string;
    last_date_to?: string;
    attention?: "closing_7d" | "expired_published" | "incomplete";
    is_featured?: boolean;
  }) {
    const filter: Record<string, unknown> = { deleted_at: null };
    if (query.search) {
      const regex = new RegExp(escapeRegex(query.search), "i");
      filter.$or = [{ title: regex }, { advt_no: regex }, { department: regex }];
    }
    if (query.status) {
      filter.status = query.status;
    }
    if (query.organisation_id) {
      filter.organisation_id = new Types.ObjectId(query.organisation_id);
    }
    if (query.is_featured !== undefined) {
      filter.is_featured = query.is_featured;
    }
    if (query.attention) {
      Object.assign(
        filter,
        this.buildAttentionJobFilter(query.attention, this.getIstWindowBounds()),
      );
    }

    const extra: Record<string, unknown>[] = [];
    if (query.organisation_type_id) {
      const orgIds = await Organisation.find({
        organisation_type_id: new Types.ObjectId(query.organisation_type_id),
        deleted_at: null,
      }).distinct("_id");
      extra.push({ organisation_id: { $in: orgIds } });
    }
    if (query.last_date_from) {
      extra.push({ last_date: { $gte: new Date(`${query.last_date_from}T00:00:00.000Z`) } });
    }
    if (query.last_date_to) {
      extra.push({ last_date: { $lte: new Date(`${query.last_date_to}T23:59:59.999Z`) } });
    }
    if (extra.length > 0) filter.$and = extra;

    const skip = (query.page - 1) * query.per_page;
    const [jobs, total] = await Promise.all([
      Job.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(query.per_page)
        .lean(),
      Job.countDocuments(filter),
    ]);

    const orgIds = [...new Set(jobs.map((j) => j.organisation_id.toString()))];
    const orgDocs =
      orgIds.length > 0
        ? await Organisation.find({
            _id: { $in: orgIds.map((id) => new Types.ObjectId(id)) },
            deleted_at: null,
          })
            .select("_id name slug")
            .lean()
        : [];
    const orgMap = new Map(orgDocs.map((o) => [o._id.toString(), o.name]));

    return {
      items: jobs.map((j) => ({
        id: j._id.toString(),
        title: j.title,
        slug: j.slug,
        organisation_id: j.organisation_id.toString(),
        organisation_name: orgMap.get(j.organisation_id.toString()) ?? "Unknown",
        advt_no: j.advt_no ?? null,
        total_vacancies: j.total_vacancies ?? null,
        last_date: j.last_date ? j.last_date.toISOString().slice(0, 10) : null,
        status: j.status,
        is_featured: j.is_featured ?? false,
        published_at: j.published_at ? j.published_at.toISOString() : null,
        created_at: j.createdAt ? j.createdAt.toISOString() : null,
      })),
      meta: {
        current_page: query.page,
        per_page: query.per_page,
        total,
        last_page: Math.max(1, Math.ceil(total / query.per_page)),
      },
    };
  }

  public async createJob(
    input: {
      title: string;
      slug: string | null;
      organisation_id: string;
      department: string | null;
      advt_no: string | null;
      notification_date: string | null;
      total_vacancies: number | null;
      pay_scale: string | null;
      salary_min: number | null;
      salary_max: number | null;
      start_date: string | null;
      last_date: string | null;
      fee_last_date: string | null;
      exam_date_text: string | null;
      fee_text: string | null;
      min_age: number | null;
      max_age: number | null;
      age_cutoff_date: string | null;
      min_percent: number | null;
      final_year_allowed: boolean;
      min_experience_months: number | null;
      eligibility_html: string | null;
      selection_html: string | null;
      how_to_apply_html: string | null;
      notification_url: string | null;
      apply_url: string | null;
      official_website: string | null;
      meta_title: string | null;
      meta_description: string | null;
      status: "draft" | "published" | "expired" | "archived";
      is_featured: boolean;
      degree_ids: string[];
      specialisation_ids: string[];
      state_ids: string[];
      domicile_state_ids: string[];
      job_role_ids: string[];
      certification_ids: string[];
      posts: Array<{
        post_name: string;
        vacancies: number;
        category_split?: Record<string, number> | null;
      }>;
      age_relaxations: Array<{ category_id: string; years: number }>;
    },
    audit: AuditContext,
  ) {
    const orgExists = await Organisation.exists({
      _id: input.organisation_id,
      deleted_at: null,
    });
    if (!orgExists) {
      throw new AdminPanelError(
        "Selected organisation does not exist.",
        400,
        "organisation_id",
      );
    }

    const slug = await generateUniqueJobSlug(input.slug || input.title);
    const toDateOrNull = (val: string | null) => (val ? new Date(val) : null);

    const created = await Job.create({
      title: input.title,
      slug,
      organisation_id: new Types.ObjectId(input.organisation_id),
      department: input.department,
      advt_no: input.advt_no,
      notification_date: toDateOrNull(input.notification_date),
      total_vacancies: input.total_vacancies,
      pay_scale: input.pay_scale,
      salary_min: input.salary_min,
      salary_max: input.salary_max,
      start_date: toDateOrNull(input.start_date),
      last_date: toDateOrNull(input.last_date),
      fee_last_date: toDateOrNull(input.fee_last_date),
      exam_date_text: input.exam_date_text,
      fee_text: input.fee_text,
      min_age: input.min_age,
      max_age: input.max_age,
      age_cutoff_date: toDateOrNull(input.age_cutoff_date),
      min_percent: input.min_percent,
      final_year_allowed: input.final_year_allowed,
      min_experience_months: input.min_experience_months,
      eligibility_html: sanitizeJobHtml(input.eligibility_html),
      selection_html: sanitizeJobHtml(input.selection_html),
      how_to_apply_html: sanitizeJobHtml(input.how_to_apply_html),
      notification_url: input.notification_url,
      apply_url: input.apply_url,
      official_website: input.official_website,
      meta_title:
        input.meta_title ||
        `${input.title}${
          input.total_vacancies ? ` – ${input.total_vacancies} Posts` : ""
        }`,
      meta_description: input.meta_description,
      status: input.status,
      is_featured: input.is_featured,
      published_at: input.status === "published" ? new Date() : null,
      deleted_at: null,
    });

    await this.syncJobRelations(created._id, input);

    await activityLogRepository.logActivity({
      admin_id: audit.adminId,
      action: "create",
      subject_type: "Job",
      subject_id: created._id,
      description: `Created job "${created.title}" (${created.status})`,
      ip_address: audit.ip ?? null,
      user_agent: audit.userAgent ?? null,
    });

    void recomputeMatchesForJob(created._id);
    this.schedulePublishedJobFollowups(created._id, input.status === "published");
    await revalidateWebCache();
    return this.getHydratedJob(created._id);
  }

  private schedulePublishedJobFollowups(
    jobId: Types.ObjectId,
    isNewlyPublished: boolean,
  ): void {
    const jidStr = jobId.toString();
    if (BgJob.db?.readyState === 1) {
      void BgJob.create({
        type: "job_match_recompute",
        payload: { job_id: jidStr },
        status: "queued",
      }).catch(() => {});
      if (isNewlyPublished) {
        void BgJob.create({
          type: "job_alerts_dispatch",
          payload: { job_id: jidStr },
          status: "queued",
        }).catch(() => {});
      }
    }
    if (isNewlyPublished) {
      // waitUntil keeps the Vercel function alive after the response is sent.
      // The queued job above is the backup; delivery claims prevent duplicates.
      waitUntil(notificationsService.dispatchNewJobAlerts(jidStr).catch(() => {}));
    }
  }

  public async updateJob(
    jobId: string,
    input: Parameters<AdminPanelService["createJob"]>[0],
    audit: AuditContext,
  ) {
    const jid = new Types.ObjectId(jobId);
    const existing = await Job.findOne({ _id: jid, deleted_at: null });
    if (!existing) {
      throw new AdminPanelError("Job not found.", 404);
    }

    const orgExists = await Organisation.exists({
      _id: input.organisation_id,
      deleted_at: null,
    });
    if (!orgExists) {
      throw new AdminPanelError(
        "Selected organisation does not exist.",
        400,
        "organisation_id",
      );
    }

    // PRD SEO rule: slug never changes after publish
    const nextSlug =
      existing.published_at === null && input.slug
        ? await generateUniqueJobSlug(input.slug, jid)
        : existing.slug;

    const toDateOrNull = (val: string | null) => (val ? new Date(val) : null);

    await Job.updateOne(
      { _id: jid, deleted_at: null },
      {
        $set: {
          title: input.title,
          slug: nextSlug,
          organisation_id: new Types.ObjectId(input.organisation_id),
          department: input.department,
          advt_no: input.advt_no,
          notification_date: toDateOrNull(input.notification_date),
          total_vacancies: input.total_vacancies,
          pay_scale: input.pay_scale,
          salary_min: input.salary_min,
          salary_max: input.salary_max,
          start_date: toDateOrNull(input.start_date),
          last_date: toDateOrNull(input.last_date),
          fee_last_date: toDateOrNull(input.fee_last_date),
          exam_date_text: input.exam_date_text,
          fee_text: input.fee_text,
          min_age: input.min_age,
          max_age: input.max_age,
          age_cutoff_date: toDateOrNull(input.age_cutoff_date),
          min_percent: input.min_percent,
          final_year_allowed: input.final_year_allowed,
          min_experience_months: input.min_experience_months,
          eligibility_html: sanitizeJobHtml(input.eligibility_html),
          selection_html: sanitizeJobHtml(input.selection_html),
          how_to_apply_html: sanitizeJobHtml(input.how_to_apply_html),
          notification_url: input.notification_url,
          apply_url: input.apply_url,
          official_website: input.official_website,
          meta_title: input.meta_title ?? existing.meta_title,
          meta_description: input.meta_description ?? existing.meta_description,
          status: input.status,
          is_featured: input.is_featured,
          published_at:
            input.status === "published" && !existing.published_at
              ? new Date()
              : existing.published_at,
        },
      },
    );

    await this.syncJobRelations(jid, input);

    const changedJobFields: string[] = [];
    if (existing.title !== undefined && existing.title !== input.title)
      changedJobFields.push("title");
    if (existing.status !== undefined && existing.status !== input.status)
      changedJobFields.push("status");
    if (
      existing.total_vacancies !== undefined &&
      existing.total_vacancies !== input.total_vacancies
    )
      changedJobFields.push("total_vacancies");
    const prevLast = existing.last_date
      ? existing.last_date.toISOString().slice(0, 10)
      : null;
    if (existing.last_date !== undefined && prevLast !== input.last_date)
      changedJobFields.push("last_date");
    if (
      existing.notification_url !== undefined &&
      (existing.notification_url ?? null) !== input.notification_url
    )
      changedJobFields.push("notification_url");
    if (
      existing.apply_url !== undefined &&
      (existing.apply_url ?? null) !== input.apply_url
    )
      changedJobFields.push("apply_url");

    await activityLogRepository.logActivity({
      admin_id: audit.adminId,
      action: "update",
      subject_type: "Job",
      subject_id: jid,
      description: `Updated job "${input.title}" (${input.status})`,
      changes: changedJobFields.length > 0 ? { fields: changedJobFields } : null,
      ip_address: audit.ip ?? null,
      user_agent: audit.userAgent ?? null,
    });

    void recomputeMatchesForJob(jid);
    this.schedulePublishedJobFollowups(
      jid,
      existing.status !== "published" && input.status === "published",
    );
    await revalidateWebCache();
    return this.getHydratedJob(jid);
  }

  public async updateJobStatus(
    jobId: string,
    patch: {
      status?: "draft" | "published" | "expired" | "archived";
      is_featured?: boolean;
    },
    audit: AuditContext,
  ) {
    const jid = new Types.ObjectId(jobId);
    const existing = await Job.findOne({ _id: jid, deleted_at: null });
    if (!existing) {
      throw new AdminPanelError("Job not found.", 404);
    }

    const $set: Record<string, unknown> = {};
    if (patch.status !== undefined) {
      $set.status = patch.status;
      if (patch.status === "published" && !existing.published_at) {
        $set.published_at = new Date();
      }
    }
    if (patch.is_featured !== undefined) {
      $set.is_featured = patch.is_featured;
    }

    await Job.updateOne({ _id: jid, deleted_at: null }, { $set });

    await activityLogRepository.logActivity({
      admin_id: audit.adminId,
      action: "update",
      subject_type: "Job",
      subject_id: jid,
      description: `Changed status/featured on "${existing.title}"`,
      changes: patch,
      ip_address: audit.ip ?? null,
      user_agent: audit.userAgent ?? null,
    });

    void recomputeMatchesForJob(jid);
    this.schedulePublishedJobFollowups(
      jid,
      existing.status !== "published" && patch.status === "published",
    );
    await revalidateWebCache();
    return this.getHydratedJob(jid);
  }

  public async bulkJobAction(
    ids: string[],
    action: "publish" | "unpublish" | "archive" | "delete",
    audit: AuditContext,
  ) {
    const status = { publish: "published", unpublish: "draft", archive: "archived" } as const;
    let done = 0;
    const failed: Array<{ id: string; message: string }> = [];
    // One at a time, so every job gets its own activity log and match refresh
    for (const id of new Set(ids)) {
      try {
        if (action === "delete") await this.deleteJob(id, audit);
        else await this.updateJobStatus(id, { status: status[action] }, audit);
        done += 1;
      } catch (error) {
        if (!(error instanceof AdminPanelError)) throw error;
        failed.push({ id, message: error.message });
      }
    }
    return { done, failed };
  }

  public async duplicateJob(jobId: string, audit: AuditContext) {
    const original = await this.getHydratedJob(jobId);
    const copyTitle = `${original.title} (Copy)`.slice(0, 240);
    return this.createJob(
      {
        title: copyTitle,
        slug: null,
        organisation_id: original.organisation_id,
        department: original.department,
        advt_no: original.advt_no ? `${original.advt_no}-COPY` : null,
        notification_date: original.notification_date,
        total_vacancies: original.total_vacancies,
        pay_scale: original.pay_scale,
        salary_min: original.salary_min,
        salary_max: original.salary_max,
        start_date: original.start_date,
        last_date: original.last_date,
        fee_last_date: original.fee_last_date,
        exam_date_text: original.exam_date_text,
        fee_text: original.fee_text,
        min_age: original.min_age,
        max_age: original.max_age,
        age_cutoff_date: original.age_cutoff_date,
        min_percent: original.min_percent,
        final_year_allowed: original.final_year_allowed,
        min_experience_months: original.min_experience_months,
        eligibility_html: original.eligibility_html,
        selection_html: original.selection_html,
        how_to_apply_html: original.how_to_apply_html,
        notification_url: original.notification_url,
        apply_url: original.apply_url,
        official_website: original.official_website,
        meta_title: original.meta_title,
        meta_description: original.meta_description,
        status: "draft",
        is_featured: false,
        degree_ids: original.degree_ids,
        specialisation_ids: original.specialisation_ids,
        state_ids: original.state_ids,
        domicile_state_ids: original.domicile_state_ids,
        job_role_ids: original.job_role_ids,
        certification_ids: original.certification_ids,
        posts: original.posts.map((p) => ({
          post_name: p.post_name,
          vacancies: p.vacancies,
          category_split: p.category_split as Record<string, number> | null,
        })),
        age_relaxations: original.age_relaxations,
      },
      audit,
    );
  }

  public async deleteJob(jobId: string, audit: AuditContext) {
    const jid = new Types.ObjectId(jobId);
    // Hard delete: remove the job and everything hanging off it permanently.
    const deleted = await Job.findOneAndDelete({ _id: jid });
    if (!deleted) {
      throw new AdminPanelError("Job not found.", 404);
    }

    await Promise.all([
      JobDegree.deleteMany({ job_id: jid }),
      JobSpecialisation.deleteMany({ job_id: jid }),
      JobState.deleteMany({ job_id: jid }),
      JobDomicileState.deleteMany({ job_id: jid }),
      JobRoleLink.deleteMany({ job_id: jid }),
      JobCertification.deleteMany({ job_id: jid }),
      JobPost.deleteMany({ job_id: jid }),
      JobAgeRelaxation.deleteMany({ job_id: jid }),
      JobMatch.deleteMany({ job_id: jid }),
      SavedJob.deleteMany({ job_id: jid }),
    ]);

    await revalidateWebCache();

    await activityLogRepository.logActivity({
      admin_id: audit.adminId,
      action: "delete",
      subject_type: "Job",
      subject_id: jid,
      description: `Deleted job "${deleted.title}"`,
      ip_address: audit.ip ?? null,
      user_agent: audit.userAgent ?? null,
    });

    return { deleted: true, id: jobId };
  }

  // =========================================================================
  // CSV Bulk Import (Preview + Upsert on advt_no + organisation_id)
  // =========================================================================
  public async processCsvImport(
    input: {
      csv_text: string;
      filename: string;
      preview: boolean;
      publish_on_import: boolean;
    },
    audit: AuditContext,
    importId?: string,
  ) {
    const { headers, rows } = parseCsvText(input.csv_text);
    if (rows.length === 0) {
      throw new AdminPanelError("CSV file contains no data rows.", 400, "csv_text");
    }
    if (!headers.includes("title") || !headers.includes("organisation_slug")) {
      throw new AdminPanelError(
        'CSV header must include at least "title" and "organisation_slug".',
        400,
        "csv_text",
      );
    }

    const [orgs, degrees, specs, states, roles, certs, categories] = await Promise.all([
      Organisation.find({ deleted_at: null }).select("_id slug name").lean(),
      Degree.find(ACTIVE_MASTER_FILTER).select("_id slug name").lean(),
      Specialisation.find(ACTIVE_MASTER_FILTER).select("_id name").lean(),
      State.find(ACTIVE_MASTER_FILTER).select("_id slug name code").lean(),
      JobRoleMaster.find(ACTIVE_MASTER_FILTER).select("_id slug name").lean(),
      Certification.find(ACTIVE_MASTER_FILTER).select("_id name").lean(),
      Category.find(ACTIVE_MASTER_FILTER).select("_id name code").lean(),
    ]);
    const categoryByKey = new Map<string, string>();
    categories.forEach((c) => {
      categoryByKey.set(c.name.toLowerCase(), c._id.toString());
      if (c.code) categoryByKey.set(c.code.toLowerCase(), c._id.toString());
    });

    const orgBySlug = new Map(orgs.map((o) => [o.slug.toLowerCase(), o]));
    const degreeByKey = new Map<string, string>();
    degrees.forEach((d) => {
      degreeByKey.set(d.slug.toLowerCase(), d._id.toString());
      degreeByKey.set(d.name.toLowerCase(), d._id.toString());
    });
    const specByName = new Map(specs.map((s) => [s.name.toLowerCase(), s._id.toString()]));
    const stateByKey = new Map<string, string>();
    states.forEach((s) => {
      stateByKey.set(s.slug.toLowerCase(), s._id.toString());
      stateByKey.set(s.name.toLowerCase(), s._id.toString());
      if (s.code) stateByKey.set(s.code.toLowerCase(), s._id.toString());
    });
    const roleByKey = new Map<string, string>();
    roles.forEach((r) => {
      roleByKey.set(r.slug.toLowerCase(), r._id.toString());
      roleByKey.set(r.name.toLowerCase(), r._id.toString());
    });
    const certByName = new Map(certs.map((c) => [c.name.toLowerCase(), c._id.toString()]));

    const splitPipe = (val: string | undefined) =>
      (val || "")
        .split("|")
        .map((item) => item.trim())
        .filter(Boolean);

    const parseOptionalInt = (val: string | undefined, label: string, rowErrs: string[]) => {
      if (!val) return null;
      const num = Number.parseInt(val, 10);
      if (Number.isNaN(num)) {
        rowErrs.push(`${label} must be an integer.`);
        return null;
      }
      return num;
    };

    const parseOptionalNum = (val: string | undefined, label: string, rowErrs: string[]) => {
      if (!val) return null;
      const num = Number(val);
      if (Number.isNaN(num)) {
        rowErrs.push(`${label} must be a number.`);
        return null;
      }
      return num;
    };

    const parseOptionalDateStr = (val: string | undefined, label: string, rowErrs: string[]) => {
      if (!val) return null;
      if (Number.isNaN(Date.parse(val))) {
        rowErrs.push(`${label} is not a valid date.`);
        return null;
      }
      return val;
    };

    const rowResults: Array<{
      row_number: number;
      title: string;
      organisation_slug: string;
      advt_no: string | null;
      valid: boolean;
      errors: string[];
      action_preview: "create" | "update" | "invalid";
      payload?: Parameters<AdminPanelService["createJob"]>[0];
      existingJobId?: string;
    }> = [];

    for (let idx = 0; idx < rows.length; idx += 1) {
      const r = rows[idx];
      const rowNum = idx + 2;
      const rowErrors: string[] = [];

      const title = r.title || "";
      const orgSlug = (r.organisation_slug || "").toLowerCase();
      const org = orgBySlug.get(orgSlug);
      if (!title || title.length < 3) {
        rowErrors.push("Title is required (min 3 characters).");
      }
      if (!org) {
        rowErrors.push(`Organisation slug "${orgSlug}" not found.`);
      }

      const mapList = (
        raw: string | undefined,
        lookup: Map<string, string>,
        label: string,
      ) => {
        const ids: string[] = [];
        for (const token of splitPipe(raw)) {
          const found = lookup.get(token.toLowerCase());
          if (!found) rowErrors.push(`Unknown ${label}: "${token}".`);
          else ids.push(found);
        }
        return ids;
      };

      const degreeIds = mapList(r.degrees, degreeByKey, "degree");
      const specIds = mapList(r.specialisations, specByName, "specialisation");
      const stateIds = mapList(r.states, stateByKey, "state");
      const domicileIds = mapList(r.domicile_states, stateByKey, "domicile state");
      const roleIds = mapList(r.roles, roleByKey, "job role");
      const certIds = mapList(r.certifications, certByName, "certification");

      const totalVacancies = parseOptionalInt(r.total_vacancies, "total_vacancies", rowErrors);
      const minAge = parseOptionalInt(r.min_age, "min_age", rowErrors);
      const maxAge = parseOptionalInt(r.max_age, "max_age", rowErrors);
      const minExp = parseOptionalInt(r.min_experience_months, "min_experience_months", rowErrors);
      const minPercent = parseOptionalNum(r.min_percent, "min_percent", rowErrors);
      const notifDate = parseOptionalDateStr(r.notification_date, "notification_date", rowErrors);
      const startDate = parseOptionalDateStr(r.start_date, "start_date", rowErrors);
      const lastDate = parseOptionalDateStr(r.last_date, "last_date", rowErrors);
      const feeLastDate = parseOptionalDateStr(r.fee_last_date, "fee_last_date", rowErrors);
      const ageCutoffDate = parseOptionalDateStr(r.age_cutoff_date, "age_cutoff_date", rowErrors);

      const salaryMin = parseOptionalInt(r.salary_min, "salary_min", rowErrors);
      const salaryMax = parseOptionalInt(r.salary_max, "salary_max", rowErrors);

      // "Name:number|Name:number"
      const parsePairs = (raw: string | undefined, label: string) =>
        splitPipe(raw).flatMap((token) => {
          const at = token.lastIndexOf(":");
          const name = token.slice(0, at).trim();
          const value = Number(token.slice(at + 1).trim() || Number.NaN);
          if (at < 1 || !name || !Number.isInteger(value) || value < 0) {
            rowErrors.push(`${label} must look like "Name:number", got "${token}".`);
            return [];
          }
          return [{ name, value }];
        });
      const posts = parsePairs(r.post_vacancies, "post_vacancies").map((p) => ({
        post_name: p.name,
        vacancies: p.value,
        category_split: null,
      }));
      const ageRelaxations = parsePairs(r.age_relaxations, "age_relaxations").flatMap((p) => {
        const categoryId = categoryByKey.get(p.name.toLowerCase());
        if (!categoryId) {
          rowErrors.push(`Unknown category: "${p.name}".`);
          return [];
        }
        return [{ category_id: categoryId, years: p.value }];
      });

      const advtNo = r.advt_no ? r.advt_no.trim() : null;
      let existingMatchId: string | undefined;
      if (org && advtNo) {
        const match = await Job.findOne({
          organisation_id: org._id,
          advt_no: advtNo,
          deleted_at: null,
        })
          .select("_id")
          .lean();
        if (match) existingMatchId = match._id.toString();
      }

      const valid = rowErrors.length === 0;
      rowResults.push({
        row_number: rowNum,
        title: title || "(Untitled)",
        organisation_slug: orgSlug || "-",
        advt_no: advtNo,
        valid,
        errors: rowErrors,
        action_preview: !valid ? "invalid" : existingMatchId ? "update" : "create",
        existingJobId: existingMatchId,
        payload:
          valid && org
            ? {
                title,
                slug: null,
                organisation_id: org._id.toString(),
                department: r.department || null,
                advt_no: advtNo,
                notification_date: notifDate,
                total_vacancies: totalVacancies,
                pay_scale: r.pay_scale || null,
                salary_min: salaryMin,
                salary_max: salaryMax,
                start_date: startDate,
                last_date: lastDate,
                fee_last_date: feeLastDate,
                exam_date_text: r.exam_date_text || null,
                fee_text: r.fee_text || null,
                min_age: minAge,
                max_age: maxAge,
                age_cutoff_date: ageCutoffDate,
                min_percent: minPercent,
                final_year_allowed: r.final_year_allowed?.toLowerCase() === "true",
                min_experience_months: minExp,
                eligibility_html: r.eligibility_html || null,
                selection_html: r.selection_html || null,
                how_to_apply_html: r.how_to_apply_html || null,
                notification_url: r.notification_url || null,
                apply_url: r.apply_url || null,
                official_website: r.official_website || null,
                meta_title: r.meta_title || null,
                meta_description: r.meta_description || null,
                status: input.publish_on_import ? "published" : "draft",
                is_featured: r.is_featured?.toLowerCase() === "true",
                degree_ids: degreeIds,
                specialisation_ids: specIds,
                state_ids: stateIds,
                domicile_state_ids: domicileIds,
                job_role_ids: roleIds,
                certification_ids: certIds,
                posts,
                age_relaxations: ageRelaxations,
              }
            : undefined,
      });
    }

    if (input.preview) {
      return {
        preview: true,
        totals: {
          total_rows: rowResults.length,
          valid_rows: rowResults.filter((r) => r.valid).length,
          invalid_rows: rowResults.filter((r) => !r.valid).length,
        },
        rows: rowResults.map((item) => ({
          row_number: item.row_number,
          title: item.title,
          organisation_slug: item.organisation_slug,
          advt_no: item.advt_no,
          valid: item.valid,
          errors: item.errors,
          action_preview: item.action_preview,
        })),
      };
    }

    let createdCount = 0;
    let updatedCount = 0;
    let failedCount = 0;
    const failedRows: Array<{
      row_number: number;
      title: string;
      errors: string[];
      data: Record<string, string>;
    }> = [];

    for (const item of rowResults) {
      if (!item.valid || !item.payload) {
        failedCount += 1;
        failedRows.push({
          row_number: item.row_number,
          title: item.title,
          errors: item.errors,
          data: rows[item.row_number - 2],
        });
        continue;
      }

      try {
        if (item.existingJobId) {
          // A blank or absent column keeps the value already saved on the job
          const current = await this.getHydratedJob(item.existingJobId);
          const row = rows[item.row_number - 2];
          const columnFor: Record<string, string> = {
            organisation_id: "organisation_slug",
            degree_ids: "degrees",
            specialisation_ids: "specialisations",
            state_ids: "states",
            domicile_state_ids: "domicile_states",
            job_role_ids: "roles",
            certification_ids: "certifications",
            posts: "post_vacancies",
            status: "",
          };
          const merged = Object.fromEntries(
            Object.entries(item.payload).map(([key, value]) => {
              const column = columnFor[key] ?? key;
              const provided =
                key === "status" ? input.publish_on_import : Boolean(row[column]);
              return [key, provided ? value : current[key as keyof typeof current]];
            }),
          ) as typeof item.payload;
          await this.updateJob(item.existingJobId, merged, audit);
          updatedCount += 1;
        } else {
          await this.createJob(item.payload, audit);
          createdCount += 1;
        }
      } catch (err) {
        failedCount += 1;
        failedRows.push({
          row_number: item.row_number,
          title: item.title,
          errors: [err instanceof Error ? err.message : "Failed to import row."],
          data: rows[item.row_number - 2],
        });
      }
    }

    const totals = {
      total_rows: rowResults.length,
      created: createdCount,
      updated: updatedCount,
      failed: failedCount,
      failed_rows: failedRows,
    };

    const result = {
      status: failedCount === rowResults.length ? ("failed" as const) : ("completed" as const),
      totals,
    };
    let csvRecord;
    if (importId) {
      await CsvImport.updateOne({ _id: importId }, { $set: result });
      csvRecord = { _id: new Types.ObjectId(importId), status: result.status };
    } else {
      csvRecord = await CsvImport.create({ file: input.filename, error_report_path: null, ...result });
    }

    await activityLogRepository.logActivity({
      admin_id: audit.adminId,
      action: "create",
      subject_type: "CsvImport",
      subject_id: csvRecord._id,
      description: `Imported CSV "${input.filename}": ${createdCount} created, ${updatedCount} updated, ${failedCount} failed`,
      ip_address: audit.ip ?? null,
      user_agent: audit.userAgent ?? null,
    });

    return {
      preview: false,
      import_id: csvRecord._id.toString(),
      status: csvRecord.status,
      totals,
    };
  }

  /** Checks the file now, then leaves the row-by-row work to the background worker. */
  public async queueCsvImport(
    input: Parameters<AdminPanelService["processCsvImport"]>[0],
    audit: AuditContext,
  ) {
    await this.processCsvImport({ ...input, preview: true }, audit);
    const record = await CsvImport.create({ file: input.filename, status: "queued" });
    const importId = record._id.toString();
    await BgJob.create({
      type: "csv_import",
      payload: { input: { ...input, preview: false }, audit, import_id: importId },
    });
    return { preview: false as const, import_id: importId, status: "queued", totals: null };
  }

  public async runQueuedCsvImport(job: {
    input: Parameters<AdminPanelService["processCsvImport"]>[0];
    audit: AuditContext;
    import_id: string;
  }) {
    await CsvImport.updateOne({ _id: job.import_id }, { $set: { status: "processing" } });
    try {
      await this.processCsvImport(job.input, job.audit, job.import_id);
    } catch (error) {
      await CsvImport.updateOne({ _id: job.import_id }, { $set: { status: "failed" } });
      throw error;
    }
  }

  public async getCsvImport(importId: string) {
    const d = Types.ObjectId.isValid(importId)
      ? await CsvImport.findById(importId).lean()
      : null;
    if (!d) throw new AdminPanelError("CSV import not found.", 404);
    return {
      id: d._id.toString(),
      file: d.file,
      status: d.status,
      totals: d.totals ?? null,
      created_at: d.createdAt ? d.createdAt.toISOString() : null,
    };
  }

  /** Failed rows with their original columns, ready to correct and upload again. */
  public async getCsvImportErrorReport(importId: string): Promise<string> {
    const { totals } = await this.getCsvImport(importId);
    const failed = ((totals as { failed_rows?: unknown } | null)?.failed_rows ?? []) as Array<{
      errors: string[];
      data?: Record<string, string>;
    }>;
    const columns = CSV_TEMPLATE_HEADER.split(",");
    const cell = (value: string) => {
      const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const lines = failed.map((row) =>
      [...columns.map((c) => row.data?.[c] ?? ""), row.errors.join("; ")].map(cell).join(","),
    );
    return [[...columns, "errors"].join(","), ...lines].join("\r\n");
  }

  public async listCsvImports() {
    const docs = await CsvImport.find().sort({ createdAt: -1 }).limit(20).lean();
    return docs.map((d) => ({
      id: d._id.toString(),
      file: d.file,
      status: d.status,
      totals: d.totals ?? null,
      created_at: d.createdAt ? d.createdAt.toISOString() : null,
    }));
  }

  // =========================================================================
  // Candidates Directory (View, Block/Unblock, Signed Resume URL)
  // =========================================================================
  public async listMasterItems(
    resource: string,
    query: { page: number; per_page: number; search: string; include_inactive?: boolean },
  ): Promise<{ items: AdminMasterItem[]; meta: { current_page: number; per_page: number; total: number; last_page: number } }> {
    const Model = MASTER_REGISTRY[resource];
    if (!Model) throw new AdminPanelError("Unknown master resource.", 404);

    const filter: Record<string, unknown> = { deleted_at: null };
    if (!query.include_inactive) filter.is_active = true;
    if (query.search) {
      const regex = new RegExp(escapeRegex(query.search), "i");
      filter.$or = [{ name: regex }, { slug: regex }, { code: regex }];
    }

    const skip = (query.page - 1) * query.per_page;
    const [docs, total] = await Promise.all([
      Model.find(filter).sort({ name: 1 }).skip(skip).limit(query.per_page).lean(),
      Model.countDocuments(filter),
    ]);

    // Hydrate parent names for dependent resources
    const [stateDocs, degreeDocs, qlDocs] = await Promise.all([
      resource === "cities"
        ? State.find({ deleted_at: null }).select("_id name").lean()
        : Promise.resolve([]),
      resource === "specialisations"
        ? Degree.find({ deleted_at: null }).select("_id name").lean()
        : Promise.resolve([]),
      resource === "degrees"
        ? QualificationLevel.find({ deleted_at: null }).select("_id name").lean()
        : Promise.resolve([]),
    ]);
    const stateMap = new Map(stateDocs.map((s) => [s._id.toString(), s.name]));
    const degreeMap = new Map(degreeDocs.map((d) => [d._id.toString(), d.name]));
    const qlMap = new Map(qlDocs.map((q) => [q._id.toString(), q.name]));

    const relaxations =
      resource === "categories"
        ? await CategoryRelaxation.find({ deleted_at: null }).lean()
        : [];
    const relaxationMap = new Map(relaxations.map((r) => [r.category_id.toString(), r.years]));

    const raw = docs as unknown as Array<Record<string, unknown> & { _id: Types.ObjectId }>;
    return {
      items: raw.map((doc) => {
        const stateId = doc.state_id ? doc.state_id.toString() : null;
        const degreeId = doc.degree_id ? doc.degree_id.toString() : null;
        const qlId = doc.qualification_level_id
          ? doc.qualification_level_id.toString()
          : null;
        return {
          id: doc._id.toString(),
          name: String(doc.name ?? ""),
          slug: doc.slug ? String(doc.slug) : null,
          code: doc.code ? String(doc.code) : null,
          issuing_authority: doc.issuing_authority ? String(doc.issuing_authority) : null,
          sort_order: typeof doc.sort_order === "number" ? doc.sort_order : null,
          state_id: stateId,
          state_name: stateId ? stateMap.get(stateId) ?? null : null,
          degree_id: degreeId,
          degree_name: degreeId ? degreeMap.get(degreeId) ?? null : null,
          qualification_level_id: qlId,
          qualification_level_name: qlId ? qlMap.get(qlId) ?? null : null,
          relaxation_years: relaxationMap.get(doc._id.toString()) ?? null,
          is_active: doc.is_active !== false,
          created_at:
            doc.createdAt instanceof Date ? doc.createdAt.toISOString() : null,
        };
      }),
      meta: {
        current_page: query.page,
        per_page: query.per_page,
        total,
        last_page: Math.max(1, Math.ceil(total / query.per_page)),
      },
    };
  }

  public async createMasterItem(
    resource: string,
    input: {
      name: string;
      code: string | null;
      issuing_authority: string | null;
      sort_order: number | null;
      state_id: string | null;
      degree_id: string | null;
      qualification_level_id: string | null;
      is_active?: boolean;
      relaxation_years?: number | null;
    },
    audit: AuditContext,
  ): Promise<AdminMasterItem> {
    const Model = MASTER_REGISTRY[resource];
    if (!Model) throw new AdminPanelError("Unknown master resource.", 404);
    await requireMasterRefs(resource, input);

    const extra = masterExtraFields(resource, input);
    const hasSlug = new Set([
      "skills",
      "job-roles",
      "states",
      "degrees",
      "organisation-types",
    ]).has(resource);
    const baseSlug = slugify(input.name);
    let slug = baseSlug;
    let suffix = 2;
    while (hasSlug && (await Model.exists({ slug, deleted_at: null }))) {
      slug = `${baseSlug}-${suffix}`;
      suffix += 1;
    }

    try {
      const created = await Model.create({
        name: input.name,
        ...(hasSlug ? { slug } : {}),
        ...extra,
        is_active: input.is_active ?? true,
        deleted_at: null,
      });
      const doc = created as unknown as { _id: Types.ObjectId; name: string; slug?: string };
      await saveDefaultRelaxation(resource, doc._id, input.relaxation_years);

      await activityLogRepository.logActivity({
        admin_id: audit.adminId,
        action: "create",
        subject_type: MASTER_LABELS[resource] ?? "MasterData",
        subject_id: doc._id,
        description: `Created ${MASTER_LABELS[resource] ?? resource} "${doc.name}"`,
        ip_address: audit.ip ?? null,
        user_agent: audit.userAgent ?? null,
      });

      await revalidateWebCache();

      return {
        id: doc._id.toString(),
        name: doc.name,
        slug: doc.slug ?? null,
        code: input.code,
        issuing_authority: input.issuing_authority,
        sort_order: input.sort_order,
        state_id: input.state_id,
        state_name: null,
        degree_id: input.degree_id,
        degree_name: null,
        qualification_level_id: input.qualification_level_id,
        qualification_level_name: null,
        is_active: input.is_active ?? true,
        created_at: null,
      };
    } catch (err) {
      if (
        err instanceof Error &&
        (err as { code?: number }).code === 11000
      ) {
        throw new AdminPanelError(
          `A ${MASTER_LABELS[resource] ?? "record"} with this name already exists.`,
          409,
        );
      }
      throw err;
    }
  }

  public async updateMasterItem(
    resource: string,
    itemId: string,
    input: {
      name: string;
      code: string | null;
      issuing_authority: string | null;
      sort_order: number | null;
      state_id: string | null;
      degree_id: string | null;
      qualification_level_id: string | null;
      is_active?: boolean;
      relaxation_years?: number | null;
    },
    audit: AuditContext,
  ): Promise<void> {
    const Model = MASTER_REGISTRY[resource];
    if (!Model) throw new AdminPanelError("Unknown master resource.", 404);
    await requireMasterRefs(resource, input);

    const extra = masterExtraFields(resource, input);
    const set: Record<string, unknown> = {
      name: input.name,
      ...extra,
      is_active: input.is_active ?? true,
    };
    if (resource === "categories") set.code = (input.code ?? "").toUpperCase();
    if (resource === "states") set.code = input.code ? input.code.toUpperCase() : null;

    try {
      const updated = (await Model.findOneAndUpdate(
        { _id: new Types.ObjectId(itemId), deleted_at: null },
        { $set: set },
        { returnDocument: "after" },
      ).lean()) as unknown as { _id: Types.ObjectId; name: string } | null;
      if (!updated) throw new AdminPanelError("Record not found.", 404);
      await saveDefaultRelaxation(resource, updated._id, input.relaxation_years);

      await activityLogRepository.logActivity({
        admin_id: audit.adminId,
        action: "update",
        subject_type: MASTER_LABELS[resource] ?? "MasterData",
        subject_id: updated._id,
        description: `Updated ${MASTER_LABELS[resource] ?? resource} "${updated.name}"`,
        ip_address: audit.ip ?? null,
        user_agent: audit.userAgent ?? null,
      });

      await revalidateWebCache();
    } catch (err) {
      if (err instanceof Error && (err as { code?: number }).code === 11000) {
        throw new AdminPanelError(
          `A ${MASTER_LABELS[resource] ?? "record"} with this name already exists.`,
          409,
        );
      }
      throw err;
    }
  }

  public async deleteMasterItem(
    resource: string,
    itemId: string,
    audit: AuditContext,
  ): Promise<void> {
    const Model = MASTER_REGISTRY[resource];
    if (!Model) throw new AdminPanelError("Unknown master resource.", 404);

    const itemOid = new Types.ObjectId(itemId);
    const usage = await Promise.all(
      (MASTER_REFERENCES[resource] ?? []).map(async (ref) => ({
        label: ref.label,
        count: await ref.model.countDocuments({
          [ref.field]: itemOid,
          deleted_at: null,
        }),
      })),
    );
    const inUse = usage.filter((u) => u.count > 0);
    if (inUse.length > 0) {
      throw new AdminPanelError(
        `Cannot delete this ${MASTER_LABELS[resource] ?? "record"}: it is used by ${inUse
          .map((u) => `${u.count} ${u.label}`)
          .join(", ")}. Mark it Inactive instead, or remove those first.`,
        409,
      );
    }

    // Hard delete: the record is removed from the database permanently.
    const deleted = (await Model.findOneAndDelete({
      _id: itemOid,
    }).lean()) as unknown as { _id: Types.ObjectId; name: string } | null;
    if (!deleted) throw new AdminPanelError("Record not found.", 404);
    if (resource === "categories") {
      await CategoryRelaxation.deleteMany({ category_id: itemOid });
    }

    await activityLogRepository.logActivity({
      admin_id: audit.adminId,
      action: "delete",
      subject_type: MASTER_LABELS[resource] ?? "MasterData",
      subject_id: deleted._id,
      description: `Deleted ${MASTER_LABELS[resource] ?? resource} "${deleted.name}"`,
      ip_address: audit.ip ?? null,
      user_agent: audit.userAgent ?? null,
    });

    await revalidateWebCache();
  }

  public async listCandidates(query: {
    page: number;
    per_page: number;
    search: string;
    status?: "active" | "blocked";
    onboarding_completed?: boolean;
    state_id?: string;
    degree_id?: string;
    signup_from?: string;
    signup_to?: string;
  }) {
    const filter = await this.buildCandidateFilter(query);

    const skip = (query.page - 1) * query.per_page;
    const [users, total] = await Promise.all([
      User.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(query.per_page)
        .lean(),
      User.countDocuments(filter),
    ]);

    const userIds = users.map((u) => u._id);
    const [profiles, resumes, states, categories] = await Promise.all([
      userIds.length > 0
        ? CandidateProfile.find({ user_id: { $in: userIds }, deleted_at: null }).lean()
        : Promise.resolve([]),
      userIds.length > 0
        ? Resume.find({ user_id: { $in: userIds }, deleted_at: null })
            .select("user_id original_name size")
            .lean()
        : Promise.resolve([]),
      State.find(ACTIVE_MASTER_FILTER).select("_id name").lean(),
      Category.find(ACTIVE_MASTER_FILTER).select("_id name").lean(),
    ]);

    const [matches, saved] = await Promise.all([
      userIds.length > 0
        ? JobMatch.find({ user_id: { $in: userIds }, deleted_at: null }).select("user_id").lean()
        : Promise.resolve([]),
      userIds.length > 0
        ? SavedJob.find({ user_id: { $in: userIds }, deleted_at: null }).select("user_id").lean()
        : Promise.resolve([]),
    ]);
    const countByUser = (rows: Array<{ user_id: Types.ObjectId }>) =>
      rows.reduce(
        (map, row) => map.set(row.user_id.toString(), (map.get(row.user_id.toString()) ?? 0) + 1),
        new Map<string, number>(),
      );
    const matchCounts = countByUser(matches);
    const savedCounts = countByUser(saved);

    const profileMap = new Map(profiles.map((p) => [p.user_id.toString(), p]));
    const resumeMap = new Map(resumes.map((r) => [r.user_id.toString(), r]));
    const stateMap = new Map(states.map((s) => [s._id.toString(), s.name]));
    const categoryMap = new Map(categories.map((c) => [c._id.toString(), c.name]));

    return {
      items: users.map((u) => {
        const uid = u._id.toString();
        const prof = profileMap.get(uid);
        const res = resumeMap.get(uid);
        return {
          id: uid,
          name: u.name ?? null,
          email: u.email,
          status: u.status,
          onboarding_completed: u.onboarding_completed_at !== null,
          onboarding_step: u.onboarding_step ?? 0,
          completion_percent: prof?.completion_percent ?? 0,
          domicile_state: prof?.domicile_state_id
            ? stateMap.get(prof.domicile_state_id.toString()) ?? null
            : null,
          category: prof?.category_id
            ? categoryMap.get(prof.category_id.toString()) ?? null
            : null,
          matched_count: matchCounts.get(uid) ?? 0,
          saved_count: savedCounts.get(uid) ?? 0,
          has_resume: Boolean(res),
          resume_name: res?.original_name ?? null,
          last_login_at: u.last_login_at ? u.last_login_at.toISOString() : null,
          created_at: u.createdAt ? u.createdAt.toISOString() : null,
        };
      }),
      meta: {
        current_page: query.page,
        per_page: query.per_page,
        total,
        last_page: Math.max(1, Math.ceil(total / query.per_page)),
      },
    };
  }

  private async buildCandidateFilter(query: {
    search?: string;
    status?: "active" | "blocked";
    onboarding_completed?: boolean;
    state_id?: string;
    degree_id?: string;
    signup_from?: string;
    signup_to?: string;
  }) {
    const filter: Record<string, unknown> = { deleted_at: null };
    if (query.search) {
      const regex = new RegExp(escapeRegex(query.search), "i");
      filter.$or = [{ email: regex }, { name: regex }];
    }
    if (query.status) filter.status = query.status;
    if (query.onboarding_completed !== undefined) {
      filter.onboarding_completed_at = query.onboarding_completed ? { $ne: null } : null;
    }
    // Signup dates are calendar days in IST
    if (query.signup_from || query.signup_to) {
      filter.createdAt = {
        ...(query.signup_from ? { $gte: new Date(`${query.signup_from}T00:00:00.000+05:30`) } : {}),
        ...(query.signup_to ? { $lte: new Date(`${query.signup_to}T23:59:59.999+05:30`) } : {}),
      };
    }
    const idSets: Record<string, unknown>[] = [];
    if (query.state_id) {
      const ids = await CandidateProfile.find({
        domicile_state_id: new Types.ObjectId(query.state_id),
        deleted_at: null,
      }).distinct("user_id");
      idSets.push({ _id: { $in: ids } });
    }
    if (query.degree_id) {
      const ids = await CandidateEducation.find({
        degree_id: new Types.ObjectId(query.degree_id),
        deleted_at: null,
      }).distinct("user_id");
      idSets.push({ _id: { $in: ids } });
    }
    if (idSets.length > 0) filter.$and = idSets;
    return filter;
  }

  /** Full read-only profile with matched and saved jobs. */
  public async getCandidateDetail(userId: string) {
    const user = Types.ObjectId.isValid(userId)
      ? await User.findOne({ _id: userId, deleted_at: null }).lean()
      : null;
    if (!user) throw new AdminPanelError("Candidate not found.", 404);
    const own = { user_id: user._id, deleted_at: null };

    const [profile, educations, experiences, skills, certifications, preference, matches, saved] =
      await Promise.all([
        CandidateProfile.findOne(own).lean(),
        CandidateEducation.find(own).sort({ passing_year: -1 }).lean(),
        CandidateExperience.find(own).sort({ from: -1 }).lean(),
        CandidateSkill.find(own).lean(),
        CandidateCertification.find(own).lean(),
        CandidatePreference.findOne(own).lean(),
        JobMatch.find(own).sort({ score: -1 }).limit(50).lean(),
        SavedJob.find(own).sort({ createdAt: -1 }).limit(50).lean(),
      ]);

    const nameMap = async (
      model: { find: (q: object) => { select: (f: string) => { lean: () => Promise<unknown> } } },
      ids: unknown[],
    ) => {
      const wanted = ids.filter(Boolean);
      const docs = wanted.length
        ? ((await model.find({ _id: { $in: wanted } }).select("name").lean()) as Array<{
            _id: Types.ObjectId;
            name: string;
          }>)
        : [];
      const map = new Map(docs.map((d) => [d._id.toString(), d.name]));
      return (id: unknown) => (id ? (map.get(String(id)) ?? null) : null);
    };

    const [state, city, category, degree, specialisation, skill, certification, orgType, role] =
      await Promise.all([
        nameMap(State as never, [profile?.domicile_state_id, ...(preference?.state_ids ?? [])]),
        nameMap(City as never, [profile?.city_id]),
        nameMap(Category as never, [profile?.category_id]),
        nameMap(Degree as never, educations.map((e) => e.degree_id)),
        nameMap(Specialisation as never, educations.map((e) => e.specialisation_id)),
        nameMap(Skill as never, skills.map((s) => s.skill_id)),
        nameMap(Certification as never, certifications.map((c) => c.certification_id)),
        nameMap(OrganisationType as never, preference?.org_type_ids ?? []),
        nameMap(JobRoleMaster as never, preference?.job_role_ids ?? []),
      ]);

    const jobs = await Job.find({
      _id: { $in: [...matches, ...saved].map((row) => row.job_id) },
      deleted_at: null,
    })
      .select("title status last_date")
      .lean();
    const jobMap = new Map(jobs.map((j) => [j._id.toString(), j]));
    const jobRows = (rows: Array<{ job_id: Types.ObjectId; score?: number | null }>) =>
      rows.flatMap((row) => {
        const job = jobMap.get(row.job_id.toString());
        return job
          ? [{
              id: row.job_id.toString(),
              title: job.title,
              status: job.status,
              last_date: job.last_date ? job.last_date.toISOString().slice(0, 10) : null,
              score: row.score ?? null,
            }]
          : [];
      });

    const day = (value: Date | null | undefined) => (value ? value.toISOString().slice(0, 10) : null);
    const names = (ids: unknown[], lookup: (id: unknown) => string | null) =>
      ids.map(lookup).filter((n): n is string => Boolean(n));

    return {
      id: user._id.toString(),
      name: user.name ?? null,
      email: user.email,
      basic: {
        dob: day(profile?.dob),
        gender: profile?.gender ?? null,
        mobile: profile?.mobile ?? null,
        domicile_state: state(profile?.domicile_state_id),
        city: city(profile?.city_id),
        category: category(profile?.category_id),
        is_pwbd: profile?.is_pwbd ?? false,
        is_ex_serviceman: profile?.is_ex_serviceman ?? false,
        completion_percent: profile?.completion_percent ?? 0,
      },
      educations: educations.map((e) => ({
        level: e.level,
        degree: degree(e.degree_id),
        specialisation: specialisation(e.specialisation_id),
        institution: e.institution,
        passing_year: e.passing_year,
        score: e.score ?? null,
        score_type: e.score_type ?? null,
        status: e.status,
      })),
      experiences: experiences.map((e) => ({
        organisation: e.organisation,
        title: e.title,
        from: day(e.from),
        to: day(e.to),
        is_current: e.is_current,
      })),
      skills: skills.map((s) => skill(s.skill_id) ?? s.custom_name).filter(Boolean) as string[],
      certifications: names(certifications.map((c) => c.certification_id), certification),
      preferences: {
        open_to_all_india: profile?.open_to_all_india ?? false,
        states: names(preference?.state_ids ?? [], state),
        organisation_types: names(preference?.org_type_ids ?? [], orgType),
        job_roles: names(preference?.job_role_ids ?? [], role),
      },
      matched_jobs: jobRows(matches),
      saved_jobs: jobRows(saved),
    };
  }

  public async createCandidate(
    input: {
      name: string;
      email: string;
      phone?: string | null;
      domicile_state_id?: string | null;
      category_id?: string | null;
      gender?: "male" | "female" | "other" | null;
      status?: "active" | "blocked";
    },
    audit: AuditContext,
  ) {
    const email = input.email.trim().toLowerCase();
    const existing = await User.exists({ email, deleted_at: null });
    if (existing) {
      throw new AdminPanelError("A candidate with this email already exists.", 409, "email");
    }

    const stateOid = input.domicile_state_id
      ? new Types.ObjectId(input.domicile_state_id)
      : null;
    const categoryOid = input.category_id
      ? new Types.ObjectId(input.category_id)
      : null;

    const createdUser = await User.create({
      name: input.name.trim(),
      email,
      status: input.status ?? "active",
      email_verified_at: new Date(),
      onboarding_step: 1,
      onboarding_completed_at: null,
      deleted_at: null,
    });

    const completionFields = [
      Boolean(input.name.trim()),
      Boolean(input.phone?.trim()),
      Boolean(stateOid),
      Boolean(categoryOid),
    ].filter(Boolean).length;

    await CandidateProfile.create({
      user_id: createdUser._id,
      mobile: input.phone?.trim() || null,
      domicile_state_id: stateOid,
      category_id: categoryOid,
      gender: input.gender ?? null,
      completion_percent: Math.round((completionFields / 4) * 35),
      deleted_at: null,
    });

    await activityLogRepository.logActivity({
      admin_id: audit.adminId,
      action: "create",
      subject_type: "Candidate",
      subject_id: createdUser._id,
      description: `Created candidate "${createdUser.email}"`,
      ip_address: audit.ip ?? null,
      user_agent: audit.userAgent ?? null,
    });

    await revalidateWebCache();

    return {
      id: createdUser._id.toString(),
      name: createdUser.name ?? null,
      email: createdUser.email,
      status: createdUser.status,
    };
  }

  public async updateCandidate(
    userId: string,
    input: {
      name: string;
      email: string;
      phone?: string | null;
      domicile_state_id?: string | null;
      category_id?: string | null;
      gender?: "male" | "female" | "other" | null;
      status: "active" | "blocked";
    },
    audit: AuditContext,
  ) {
    const uid = new Types.ObjectId(userId);
    const existing = await User.findOne({ _id: uid, deleted_at: null });
    if (!existing) {
      throw new AdminPanelError("Candidate not found.", 404);
    }

    const email = input.email.trim().toLowerCase();
    const conflict = await User.exists({ email, _id: { $ne: uid }, deleted_at: null });
    if (conflict) {
      throw new AdminPanelError("Another candidate already uses this email.", 409, "email");
    }

    const updatedUser = await User.findOneAndUpdate(
      { _id: uid, deleted_at: null },
      {
        $set: {
          name: input.name.trim(),
          email,
          status: input.status,
        },
      },
      { returnDocument: "after" },
    );

    if (input.status === "blocked") {
      await Session.updateMany(
        { user_id: uid, revoked_at: null },
        { $set: { revoked_at: new Date() } },
      );
    }

    const stateOid = input.domicile_state_id
      ? new Types.ObjectId(input.domicile_state_id)
      : null;
    const categoryOid = input.category_id
      ? new Types.ObjectId(input.category_id)
      : null;

    await CandidateProfile.findOneAndUpdate(
      { user_id: uid, deleted_at: null },
      {
        $set: {
          mobile: input.phone?.trim() || null,
          domicile_state_id: stateOid,
          category_id: categoryOid,
          gender: input.gender ?? null,
          deleted_at: null,
        },
      },
      { upsert: true, returnDocument: "after" },
    );

    await activityLogRepository.logActivity({
      admin_id: audit.adminId,
      action: "update",
      subject_type: "Candidate",
      subject_id: uid,
      description: `Updated candidate "${updatedUser!.email}"`,
      ip_address: audit.ip ?? null,
      user_agent: audit.userAgent ?? null,
    });

    await revalidateWebCache();

    return {
      id: uid.toString(),
      name: updatedUser!.name ?? null,
      email: updatedUser!.email,
      status: updatedUser!.status,
    };
  }

  public async updateCandidateStatus(
    userId: string,
    status: "active" | "blocked",
    audit: AuditContext,
  ) {
    const uid = new Types.ObjectId(userId);
    const updated = await User.findOneAndUpdate(
      { _id: uid, deleted_at: null },
      { $set: { status } },
      { returnDocument: "after" },
    );
    if (!updated) {
      throw new AdminPanelError("Candidate not found.", 404);
    }

    if (status === "blocked") {
      await Session.updateMany(
        { user_id: uid, revoked_at: null },
        { $set: { revoked_at: new Date() } },
      );
    }

    await activityLogRepository.logActivity({
      admin_id: audit.adminId,
      action: "update",
      subject_type: "Candidate",
      subject_id: uid,
      description: `${status === "blocked" ? "Blocked" : "Unblocked"} candidate "${updated.email}"`,
      ip_address: audit.ip ?? null,
      user_agent: audit.userAgent ?? null,
    });

    return {
      id: uid.toString(),
      email: updated.email,
      status: updated.status,
    };
  }

  /**
   * Soft-deletes a candidate on behalf of an admin. Reuses the self-service
   * account deletion flow (30-day grace window, session revoke, resume cleanup).
   */
  public async deleteCandidate(userId: string, audit: AuditContext) {
    const uid = new Types.ObjectId(userId);
    const existing = await User.findOne({ _id: uid, deleted_at: null })
      .select("email")
      .lean();
    if (!existing) {
      throw new AdminPanelError("Candidate not found.", 404);
    }

    let result;
    try {
      result = await authService.deleteAccount(uid);
    } catch (error) {
      if (error instanceof AuthError) {
        throw new AdminPanelError("Candidate not found.", 404);
      }
      throw error;
    }

    await activityLogRepository.logActivity({
      admin_id: audit.adminId,
      action: "delete",
      subject_type: "Candidate",
      subject_id: uid,
      description: `Deleted candidate "${existing.email}"`,
      ip_address: audit.ip ?? null,
      user_agent: audit.userAgent ?? null,
    });

    await revalidateWebCache();

    return {
      id: uid.toString(),
      deleted: true,
      deletion_scheduled_at: result.deletion_scheduled_at,
    };
  }

  /** CSV export of candidates (same filters as the list, capped at 5000 rows). */
  public async exportCandidatesCsv(query: {
    search?: string;
    status?: "active" | "blocked";
    onboarding_completed?: boolean;
    state_id?: string;
    degree_id?: string;
    signup_from?: string;
    signup_to?: string;
  }): Promise<string> {
    const filter = await this.buildCandidateFilter(query);

    const users = await User.find(filter)
      .sort({ createdAt: -1 })
      .limit(CSV_EXPORT_MAX_ROWS)
      .lean();
    const userIds = users.map((u) => u._id);

    const [profiles, states, categories] = await Promise.all([
      userIds.length > 0
        ? CandidateProfile.find({ user_id: { $in: userIds }, deleted_at: null }).lean()
        : Promise.resolve([]),
      State.find({ deleted_at: null }).select("_id name").lean(),
      Category.find({ deleted_at: null }).select("_id name").lean(),
    ]);
    const profileMap = new Map(profiles.map((p) => [p.user_id.toString(), p]));
    const stateMap = new Map(states.map((s) => [s._id.toString(), s.name]));
    const categoryMap = new Map(categories.map((c) => [c._id.toString(), c.name]));

    const header = [
      "Name",
      "Email",
      "Status",
      "Onboarding completed",
      "Profile completion %",
      "Domicile state",
      "Category",
      "Signed up",
      "Last login",
    ];
    const rows = users.map((u) => {
      const prof = profileMap.get(u._id.toString());
      return [
        u.name ?? "",
        u.email,
        u.status,
        u.onboarding_completed_at ? "Yes" : "No",
        prof?.completion_percent ?? 0,
        prof?.domicile_state_id ? stateMap.get(prof.domicile_state_id.toString()) ?? "" : "",
        prof?.category_id ? categoryMap.get(prof.category_id.toString()) ?? "" : "",
        u.createdAt ? u.createdAt.toISOString() : "",
        u.last_login_at ? u.last_login_at.toISOString() : "",
      ]
        .map(toCsvCell)
        .join(",");
    });

    return [header.map(toCsvCell).join(","), ...rows].join("\r\n");
  }
}

export const adminPanelService = new AdminPanelService();
