import crypto from "node:crypto";
import { Types } from "mongoose";
import {
  CandidateProfile,
  Category,
  Certification,
  CsvImport,
  Degree,
  Job,
  JobAgeRelaxation,
  JobCertification,
  JobDegree,
  JobDomicileState,
  JobPost,
  JobRoleLink,
  JobRoleMaster,
  JobSpecialisation,
  JobState,
  Organisation,
  OrganisationType,
  Resume,
  SavedJob,
  Session,
  Specialisation,
  State,
  User,
} from "../../models/index.js";
import { activityLogRepository } from "../../repositories/index.js";
import { recomputeMatchesForJob } from "../jobs/matching.service.js";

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
  "title,organisation_slug,department,advt_no,notification_date,total_vacancies,pay_scale,start_date,last_date,fee_last_date,exam_date_text,fee_text,min_age,max_age,age_cutoff_date,min_percent,final_year_allowed,min_experience_months,degrees,specialisations,states,domicile_states,roles,certifications,eligibility_html,selection_html,how_to_apply_html,notification_url,apply_url,official_website,is_featured";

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
].join(",");

export class AdminPanelService {
  // =========================================================================
  // Dashboard Stats
  // =========================================================================
  public async getDashboardStats() {
    const now = new Date();
    const startOfToday = new Date(now);
    startOfToday.setHours(0, 0, 0, 0);
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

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
      closingThisWeek,
      featuredJobs,
      organisationsTotal,
      topSavedAgg,
      recentLogs,
    ] = await Promise.all([
      User.countDocuments({ deleted_at: null }),
      User.countDocuments({ deleted_at: null, createdAt: { $gte: startOfToday } }),
      User.countDocuments({ deleted_at: null, createdAt: { $gte: sevenDaysAgo } }),
      User.countDocuments({ deleted_at: null, createdAt: { $gte: thirtyDaysAgo } }),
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
        status: "published",
        last_date: { $gte: now, $lte: nextWeek },
      }),
      Job.countDocuments({
        deleted_at: null,
        status: "published",
        is_featured: true,
      }),
      Organisation.countDocuments({ deleted_at: null }),
      SavedJob.aggregate([
        { $match: { deleted_at: null } },
        { $group: { _id: "$job_id", saves: { $sum: 1 } } },
        { $sort: { saves: -1 } },
        { $limit: 5 },
      ]),
      activityLogRepository.findRecent({ limit: 8 }),
    ]);

    const topJobIds = topSavedAgg.map((item) => item._id);
    const topJobsDocs =
      topJobIds.length > 0
        ? await Job.find({ _id: { $in: topJobIds }, deleted_at: null })
            .select("_id title slug status last_date")
            .lean()
        : [];
    const jobLookup = new Map(topJobsDocs.map((j) => [j._id.toString(), j]));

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
        closing_this_week: closingThisWeek,
        featured: featuredJobs,
      },
      organisations_total: organisationsTotal,
      top_saved_jobs: topSavedAgg
        .map((row) => {
          const job = jobLookup.get(String(row._id));
          if (!job) return null;
          return {
            job_id: job._id.toString(),
            title: job.title,
            slug: job.slug,
            status: job.status,
            last_date: job.last_date ? job.last_date.toISOString() : null,
            saves: row.saves as number,
          };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null),
      recent_activity: recentLogs.logs.map((log) => ({
        id: log._id.toString(),
        action: log.action,
        subject_type: log.subject_type,
        description: log.description ?? null,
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
        },
      },
      { returnDocument: "after" },
    );

    await activityLogRepository.logActivity({
      admin_id: audit.adminId,
      action: "update",
      subject_type: "Organisation",
      subject_id: existing._id,
      description: `Updated organisation "${input.name}"`,
      ip_address: audit.ip ?? null,
      user_agent: audit.userAgent ?? null,
    });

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

    const deleted = await Organisation.findOneAndUpdate(
      { _id: oid, deleted_at: null },
      { $set: { deleted_at: new Date() } },
      { returnDocument: "after" },
    );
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
      eligibility_html: input.eligibility_html,
      selection_html: input.selection_html,
      how_to_apply_html: input.how_to_apply_html,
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
    return this.getHydratedJob(created._id);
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
          eligibility_html: input.eligibility_html,
          selection_html: input.selection_html,
          how_to_apply_html: input.how_to_apply_html,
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

    await activityLogRepository.logActivity({
      admin_id: audit.adminId,
      action: "update",
      subject_type: "Job",
      subject_id: jid,
      description: `Updated job "${input.title}" (${input.status})`,
      ip_address: audit.ip ?? null,
      user_agent: audit.userAgent ?? null,
    });

    void recomputeMatchesForJob(jid);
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
    return this.getHydratedJob(jid);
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
    const now = new Date();
    const deleted = await Job.findOneAndUpdate(
      { _id: jid, deleted_at: null },
      { $set: { deleted_at: now } },
      { returnDocument: "after" },
    );
    if (!deleted) {
      throw new AdminPanelError("Job not found.", 404);
    }

    await this.syncJobRelations(jid, {
      degree_ids: [],
      specialisation_ids: [],
      state_ids: [],
      domicile_state_ids: [],
      job_role_ids: [],
      certification_ids: [],
      posts: [],
      age_relaxations: [],
    });

    await activityLogRepository.logActivity({
      admin_id: audit.adminId,
      action: "delete",
      subject_type: "Job",
      subject_id: jid,
      description: `Deleted job "${deleted.title}"`,
      ip_address: audit.ip ?? null,
      user_agent: audit.userAgent ?? null,
    });

    void recomputeMatchesForJob(jid);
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

    const [orgs, degrees, specs, states, roles, certs] = await Promise.all([
      Organisation.find({ deleted_at: null }).select("_id slug name").lean(),
      Degree.find(ACTIVE_MASTER_FILTER).select("_id slug name").lean(),
      Specialisation.find(ACTIVE_MASTER_FILTER).select("_id name").lean(),
      State.find(ACTIVE_MASTER_FILTER).select("_id slug name code").lean(),
      JobRoleMaster.find(ACTIVE_MASTER_FILTER).select("_id slug name").lean(),
      Certification.find(ACTIVE_MASTER_FILTER).select("_id name").lean(),
    ]);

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
                salary_min: null,
                salary_max: null,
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
                meta_title: null,
                meta_description: null,
                status: input.publish_on_import ? "published" : "draft",
                is_featured: r.is_featured?.toLowerCase() === "true",
                degree_ids: degreeIds,
                specialisation_ids: specIds,
                state_ids: stateIds,
                domicile_state_ids: domicileIds,
                job_role_ids: roleIds,
                certification_ids: certIds,
                posts: [],
                age_relaxations: [],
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
    const failedRows: Array<{ row_number: number; title: string; errors: string[] }> = [];

    for (const item of rowResults) {
      if (!item.valid || !item.payload) {
        failedCount += 1;
        failedRows.push({
          row_number: item.row_number,
          title: item.title,
          errors: item.errors,
        });
        continue;
      }

      try {
        if (item.existingJobId) {
          await this.updateJob(item.existingJobId, item.payload, audit);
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

    const csvRecord = await CsvImport.create({
      file: input.filename,
      status: failedCount === rowResults.length ? "failed" : "completed",
      totals,
      error_report_path: null,
    });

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
  public async listCandidates(query: {
    page: number;
    per_page: number;
    search: string;
    status?: "active" | "blocked";
    onboarding_completed?: boolean;
  }) {
    const filter: Record<string, unknown> = { deleted_at: null };
    if (query.search) {
      const regex = new RegExp(escapeRegex(query.search), "i");
      filter.$or = [{ email: regex }, { name: regex }];
    }
    if (query.status) {
      filter.status = query.status;
    }
    if (query.onboarding_completed !== undefined) {
      filter.onboarding_completed_at = query.onboarding_completed ? { $ne: null } : null;
    }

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
}

export const adminPanelService = new AdminPanelService();
