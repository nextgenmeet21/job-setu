import { sanitizeJobHtml } from "../../utils/sanitize-job-html.js";
import { Types } from "mongoose";
import {
  Degree,
  Job,
  JobDegree,
  JobMatch,
  JobPost,
  JobRoleLink,
  JobRoleMaster,
  JobSpecialisation,
  JobState,
  Organisation,
  OrganisationType,
  SavedJob,
  Setting,
  Specialisation,
  State,
  User,
} from "../../models/index.js";
import { revalidateWebCache } from "./revalidate-web.js";
import {
  evaluateCandidateForJob,
  getDefaultRelaxationMap,
  loadEvaluableCandidate,
  loadEvaluableJob,
  type EligibilityRuleCheck,
} from "./matching.service.js";

export class JobsServiceError extends Error {
  public readonly statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = "JobsServiceError";
    this.statusCode = statusCode;
  }
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function computeDaysLeft(lastDate: Date | null): number | null {
  if (!lastDate) return null;
  const now = new Date();
  const diffMs = lastDate.getTime() - now.getTime();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

function formatExperienceLabel(minMonths: number | null): string {
  if (!minMonths || minMonths <= 0) return "Freshers Eligible (0 Years)";
  if (minMonths < 12) return `${minMonths}+ Months Experience`;
  const years = (minMonths / 12).toFixed(minMonths % 12 === 0 ? 0 : 1);
  return `${years}+ Years Experience`;
}

export interface SerializedJobCard {
  id: string;
  slug: string;
  title: string;
  organization: string;
  organisation_logo: string | null;
  department: string | null;
  orgType: string;
  location: string;
  qualification: string;
  experience: string;
  employmentType: string;
  vacancies: number | null;
  lastDate: string;
  last_date: string | null;
  days_left: number | null;
  isClosingSoon: boolean;
  isVerified: boolean;
  is_featured: boolean;
  status: string;
  category: string;
  officialNotificationUrl: string;
  apply_url: string | null;
  detailUrl: string;
  is_eligible?: boolean;
  match_score?: number;
  is_saved?: boolean;
}

export class JobsService {
  /**
   * Computes real MongoDB platform counts for homepage StatsSection.
   */
  public async getPlatformStatistics() {
    const [activeJobs, organizations, activeUsers, vacanciesAgg, siteConfigRow] =
      await Promise.all([
        Job.countDocuments({ deleted_at: null, status: "published" }),
        Organisation.countDocuments({ deleted_at: null }),
        User.countDocuments({ deleted_at: null, status: "active" }),
        Job.aggregate([
          {
            $match: {
              deleted_at: null,
              status: "published",
              total_vacancies: { $gt: 0 },
            },
          },
          { $group: { _id: null, total: { $sum: "$total_vacancies" } } },
        ]),
        Setting.findOne({ key: "site_config", deleted_at: null }).lean(),
      ]);

    const totalVacancies =
      typeof vacanciesAgg[0]?.total === "number" ? vacanciesAgg[0].total : 0;

    const glance =
      siteConfigRow?.value && typeof siteConfigRow.value === "object"
        ? (siteConfigRow.value as { glance_stats?: Record<string, unknown> })
            .glance_stats
        : undefined;

    const pickStat = (override: unknown, live: number): number =>
      typeof override === "number" && Number.isFinite(override) && override >= 0
        ? Math.floor(override)
        : live;

    return {
      activeJobs: pickStat(glance?.active_jobs, activeJobs),
      organizations: pickStat(glance?.organizations, organizations),
      activeUsers: pickStat(glance?.registered_users, activeUsers),
      totalVacancies: pickStat(glance?.total_vacancies, totalVacancies),
    };
  }

  /**
   * Hydrates a batch of Job documents into normalized JobCard payloads
   * (including saved + live eligibility flags if candidateUserId is provided).
   */
  private async hydrateJobCards(
    jobDocs: Array<{
      _id: Types.ObjectId;
      title: string;
      slug: string;
      organisation_id: Types.ObjectId;
      department?: string | null;
      total_vacancies?: number | null;
      last_date?: Date | null;
      min_experience_months?: number | null;
      notification_url?: string | null;
      apply_url?: string | null;
      official_website?: string | null;
      status: string;
      is_featured?: boolean;
      published_at?: Date | null;
    }>,
    candidateUserId?: Types.ObjectId | string | null,
  ): Promise<SerializedJobCard[]> {
    if (jobDocs.length === 0) return [];

    const jobIds = jobDocs.map((j) => j._id);
    const orgIds = [...new Set(jobDocs.map((j) => j.organisation_id))];

    const [
      orgs,
      orgTypes,
      jobDegrees,
      degrees,
      jobStates,
      states,
      jobRoles,
      roles,
      savedRows,
      candidate,
      defaultRelax,
    ] = await Promise.all([
      Organisation.find({ _id: { $in: orgIds }, deleted_at: null })
        .select("_id name logo organisation_type_id")
        .lean(),
      OrganisationType.find({ deleted_at: null }).select("_id name").lean(),
      JobDegree.find({ job_id: { $in: jobIds }, deleted_at: null }).lean(),
      Degree.find({ deleted_at: null }).select("_id name").lean(),
      JobState.find({ job_id: { $in: jobIds }, deleted_at: null }).lean(),
      State.find({ deleted_at: null }).select("_id name").lean(),
      JobRoleLink.find({ job_id: { $in: jobIds }, deleted_at: null }).lean(),
      JobRoleMaster.find({ deleted_at: null }).select("_id name").lean(),
      candidateUserId
        ? SavedJob.find({
            user_id: new Types.ObjectId(candidateUserId),
            job_id: { $in: jobIds },
            deleted_at: null,
          })
            .select("job_id")
            .lean()
        : Promise.resolve([]),
      candidateUserId ? loadEvaluableCandidate(candidateUserId) : Promise.resolve(null),
      candidateUserId ? getDefaultRelaxationMap() : Promise.resolve(new Map()),
    ]);

    const orgTypeMap = new Map(orgTypes.map((t) => [t._id.toString(), t.name]));
    const orgMap = new Map(
      orgs.map((o) => [
        o._id.toString(),
        {
          name: o.name,
          logo: o.logo ?? null,
          orgTypeName:
            orgTypeMap.get(o.organisation_type_id.toString()) ?? "Government",
        },
      ]),
    );

    const degreeNameMap = new Map(degrees.map((d) => [d._id.toString(), d.name]));
    const stateNameMap = new Map(states.map((s) => [s._id.toString(), s.name]));
    const roleNameMap = new Map(roles.map((r) => [r._id.toString(), r.name]));
    const savedSet = new Set(savedRows.map((s) => s.job_id.toString()));

    const degreesByJob = new Map<string, string[]>();
    for (const jd of jobDegrees) {
      const key = jd.job_id.toString();
      const name = degreeNameMap.get(jd.degree_id.toString());
      if (name) {
        const list = degreesByJob.get(key) ?? [];
        list.push(name);
        degreesByJob.set(key, list);
      }
    }

    const statesByJob = new Map<string, string[]>();
    for (const js of jobStates) {
      const key = js.job_id.toString();
      const name = stateNameMap.get(js.state_id.toString());
      if (name) {
        const list = statesByJob.get(key) ?? [];
        list.push(name);
        statesByJob.set(key, list);
      }
    }

    const rolesByJob = new Map<string, string[]>();
    for (const jr of jobRoles) {
      const key = jr.job_id.toString();
      const name = roleNameMap.get(jr.job_role_id.toString());
      if (name) {
        const list = rolesByJob.get(key) ?? [];
        list.push(name);
        rolesByJob.set(key, list);
      }
    }

    const results: SerializedJobCard[] = [];
    for (const job of jobDocs) {
      const jid = job._id.toString();
      const org = orgMap.get(job.organisation_id.toString());
      const degreeLabels = degreesByJob.get(jid) ?? [];
      const stateLabels = statesByJob.get(jid) ?? [];
      const roleLabels = rolesByJob.get(jid) ?? [];
      const daysLeft = computeDaysLeft(job.last_date ?? null);
      const isClosingSoon = daysLeft !== null && daysLeft >= 0 && daysLeft <= 7;

      let isEligible: boolean | undefined;
      let matchScore: number | undefined;
      if (candidate) {
        const evalJob = await loadEvaluableJob(job._id);
        if (evalJob) {
          const ev = evaluateCandidateForJob(candidate, evalJob, defaultRelax);
          isEligible = ev.eligible;
          matchScore = ev.score;
        }
      }

      results.push({
        id: jid,
        slug: job.slug,
        title: job.title,
        organization: org?.name ?? "Government Organization",
        organisation_logo: org?.logo ?? null,
        department: job.department ?? null,
        orgType: org?.orgTypeName ?? "Government",
        location: stateLabels.length > 0 ? stateLabels.join(", ") : "Pan India",
        qualification:
          degreeLabels.length > 0
            ? degreeLabels.join(", ")
            : "As per official notification",
        experience: formatExperienceLabel(job.min_experience_months ?? null),
        employmentType: "Permanent / Regular",
        vacancies: job.total_vacancies ?? null,
        lastDate: job.last_date
          ? job.last_date.toISOString().slice(0, 10)
          : "Check notification",
        last_date: job.last_date ? job.last_date.toISOString().slice(0, 10) : null,
        days_left: daysLeft,
        isClosingSoon,
        isVerified: true,
        is_featured: Boolean(job.is_featured),
        status: job.status,
        category: roleLabels.length > 0 ? roleLabels[0] : "IT Roles",
        officialNotificationUrl:
          job.notification_url || job.apply_url || job.official_website || "#",
        apply_url: job.apply_url ?? null,
        detailUrl: `/jobs/${job.slug}`,
        ...(candidate ? { is_eligible: isEligible, match_score: matchScore, is_saved: savedSet.has(jid) } : {}),
      });
    }

    return results;
  }

  public async listPublicJobs(
    query: {
      page: number;
      per_page: number;
      search: string;
      organization: string;
      organisation?: string;
      organisation_type?: string;
      location: string;
      qualification: string;
      category: string;
      employmentType: string;
      last_date_from?: string;
      last_date_to?: string;
      job_status?: "open" | "expired";
      only_eligible: boolean;
      sort: "newest" | "closing_soon" | "most_vacancies";
    },
    candidateUserId?: Types.ObjectId | string | null,
  ) {
    const filter: Record<string, unknown> = {
      deleted_at: null,
      status: "published",
    };

    if (query.job_status === "expired") filter.status = "expired";
    if (query.last_date_from || query.last_date_to) {
      filter.last_date = {
        ...(query.last_date_from ? { $gte: new Date(query.last_date_from + "T00:00:00+05:30") } : {}),
        ...(query.last_date_to ? { $lte: new Date(query.last_date_to + "T23:59:59+05:30") } : {}),
      };
    }

    if (query.search) {
      const regex = new RegExp(escapeRegex(query.search), "i");
      const matchingOrgs = await Organisation.find({
        name: regex,
        deleted_at: null,
      })
        .select("_id")
        .lean();
      filter.$or = [
        { title: regex },
        { department: regex },
        { advt_no: regex },
        ...(matchingOrgs.length > 0
          ? [{ organisation_id: { $in: matchingOrgs.map((o) => o._id) } }]
          : []),
      ];
    }

    if (query.organization) {
      const orgRegex = new RegExp(escapeRegex(query.organization), "i");
      const orgSlug = query.organization.toLowerCase().trim();
      const [matchingTypes, matchingOrgs] = await Promise.all([
        OrganisationType.find({
          $or: [{ name: orgRegex }, { slug: orgSlug }],
          deleted_at: null,
        })
          .select("_id")
          .lean(),
        Organisation.find({
          $or: [{ name: orgRegex }, { slug: orgSlug }],
          deleted_at: null,
        })
          .select("_id")
          .lean(),
      ]);
      const orgsByType =
        matchingTypes.length > 0
          ? await Organisation.find({
              organisation_type_id: { $in: matchingTypes.map((t) => t._id) },
              deleted_at: null,
            })
              .select("_id")
              .lean()
          : [];
      const allOrgIds = [
        ...matchingOrgs.map((o) => o._id),
        ...orgsByType.map((o) => o._id),
      ];
      if (allOrgIds.length === 0) {
        return {
          items: [],
          meta: {
            current_page: query.page,
            per_page: query.per_page,
            total: 0,
            last_page: 1,
            categoryCounts: {},
          },
        };
      }
      filter.organisation_id = { $in: allOrgIds };
    }

    // Exact slug filters; $and keeps them compatible with the older `organization` text filter
    if (query.organisation || query.organisation_type) {
      const orgFilter: Record<string, unknown> = { deleted_at: null };
      if (query.organisation) orgFilter.slug = query.organisation.toLowerCase();
      if (query.organisation_type) {
        const type = await OrganisationType.findOne({
          slug: query.organisation_type.toLowerCase(),
          deleted_at: null,
        })
          .select("_id")
          .lean();
        orgFilter.organisation_type_id = { $in: type ? [type._id] : [] };
      }
      const orgs = await Organisation.find(orgFilter).select("_id").lean();
      filter.$and = [{ organisation_id: { $in: orgs.map((o) => o._id) } }];
    }

    if (query.location && !/pan india/i.test(query.location)) {
      const stateRegex = new RegExp(escapeRegex(query.location), "i");
      const stateSlug = query.location.toLowerCase().trim();
      const states = await State.find({
        $or: [{ name: stateRegex }, { slug: stateSlug }],
        deleted_at: null,
      })
        .select("_id")
        .lean();
      if (states.length === 0) {
        filter._id = { $in: [] };
      } else {
        const jobStateRows = await JobState.find({
          state_id: { $in: states.map((s) => s._id) },
          deleted_at: null,
        })
          .select("job_id")
          .lean();
        const ids = jobStateRows.map((r) => r.job_id);
        filter._id = { $in: ids };
      }
    }

    if (query.qualification) {
      const degRegex = new RegExp(
        escapeRegex(query.qualification.split("(")[0].trim()),
        "i",
      );
      const degSlug = query.qualification.toLowerCase().trim();
      const degrees = await Degree.find({
        $or: [{ name: degRegex }, { slug: degSlug }],
        deleted_at: null,
      })
        .select("_id")
        .lean();
      if (degrees.length === 0) {
        filter._id = { $in: [] };
      } else {
        const jdRows = await JobDegree.find({
          degree_id: { $in: degrees.map((d) => d._id) },
          deleted_at: null,
        })
          .select("job_id")
          .lean();
        const existingIn = (filter._id as { $in?: Types.ObjectId[] } | undefined)?.$in;
        const degJobIds = jdRows.map((r) => r.job_id);
        filter._id = {
          $in: existingIn
            ? degJobIds.filter((id) =>
                existingIn.some((e) => e.toString() === id.toString()),
              )
            : degJobIds,
        };
      }
    }

    if (query.category) {
      const catRegex = new RegExp(escapeRegex(query.category), "i");
      const catSlug = query.category.toLowerCase().trim();
      const roles = await JobRoleMaster.find({
        $or: [{ name: catRegex }, { slug: catSlug }],
        deleted_at: null,
      })
        .select("_id")
        .lean();
      if (roles.length === 0) {
        filter._id = { $in: [] };
      } else {
        const jrRows = await JobRoleLink.find({
          job_role_id: { $in: roles.map((r) => r._id) },
          deleted_at: null,
        })
          .select("job_id")
          .lean();
        const existingIn = (filter._id as { $in?: Types.ObjectId[] } | undefined)?.$in;
        const roleJobIds = jrRows.map((r) => r.job_id);
        filter._id = {
          $in: existingIn
            ? roleJobIds.filter((id) =>
                existingIn.some((e) => e.toString() === id.toString()),
              )
            : roleJobIds,
        };
      }
    }

    const sortSpec: Record<string, 1 | -1> =
      query.sort === "closing_soon"
        ? { last_date: 1, published_at: -1 }
        : query.sort === "most_vacancies"
          ? { total_vacancies: -1, published_at: -1 }
          : { is_featured: -1, published_at: -1, createdAt: -1 };

    // Expiry is decided by the last date (IST), not only by the stored status,
    // so an unfiltered call or a past-date job still marked "published" never shows as Open.
    const todayIst = new Date(Date.now() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const today = new Date(`${todayIst}T00:00:00.000Z`);
    if (query.job_status === "expired") {
      filter.status = { $in: ["published", "expired"] };
      filter.$and = [
        ...((filter.$and as Record<string, unknown>[]) ?? []),
        { $or: [{ status: "expired" }, { last_date: { $lt: today } }] },
      ];
    } else {
      filter.$and = [
        ...((filter.$and as Record<string, unknown>[]) ?? []),
        { $or: [{ last_date: null }, { last_date: { $gte: today } }] },
      ];
    }

    const skip = (query.page - 1) * query.per_page;
    const categoryCounts = await this.computeCategoryCounts(filter);

    if (query.only_eligible && candidateUserId) {
      const uid = new Types.ObjectId(candidateUserId);
      const matchedRows = await JobMatch.find({ user_id: uid, deleted_at: null })
        .select("job_id")
        .lean();

      if (matchedRows.length > 0) {
        const matchedSet = new Set(matchedRows.map((m) => m.job_id.toString()));
        const existingIn = (filter._id as { $in?: Types.ObjectId[] } | undefined)?.$in;
        const allowedIds = existingIn
          ? existingIn.filter((id) => matchedSet.has(id.toString()))
          : matchedRows.map((m) => m.job_id);
        filter._id = { $in: allowedIds };

        const [total, pagedDocs] = await Promise.all([
          Job.countDocuments(filter),
          Job.find(filter).sort(sortSpec).skip(skip).limit(query.per_page).lean(),
        ]);
        const items = await this.hydrateJobCards(pagedDocs, candidateUserId);

        return {
          items,
          meta: {
            current_page: query.page,
            per_page: query.per_page,
            total,
            last_page: Math.max(1, Math.ceil(total / query.per_page)),
            categoryCounts,
          },
        };
      }

      // Fallback when JobMatch hasn't been materialized yet: filter by ID first, hydrate only the page slice
      const [candidate, defaultRelax, candidateJobIds] = await Promise.all([
        loadEvaluableCandidate(uid),
        getDefaultRelaxationMap(),
        Job.find(filter).sort(sortSpec).select("_id").lean(),
      ]);

      const eligibleIds: Types.ObjectId[] = [];
      if (candidate) {
        for (const row of candidateJobIds) {
          const evalJob = await loadEvaluableJob(row._id);
          if (evalJob && evaluateCandidateForJob(candidate, evalJob, defaultRelax).eligible) {
            eligibleIds.push(row._id);
          }
        }
      }

      const total = eligibleIds.length;
      const pageIds = eligibleIds.slice(skip, skip + query.per_page);
      const rawPageDocs =
        pageIds.length > 0
          ? await Job.find({ _id: { $in: pageIds } }).lean()
          : [];
      const docOrder = new Map(rawPageDocs.map((d) => [d._id.toString(), d]));
      const orderedDocs = pageIds
        .map((id) => docOrder.get(id.toString()))
        .filter((d): d is NonNullable<typeof d> => Boolean(d));
      const items = await this.hydrateJobCards(orderedDocs, candidateUserId);

      return {
        items,
        meta: {
          current_page: query.page,
          per_page: query.per_page,
          total,
          last_page: Math.max(1, Math.ceil(total / query.per_page)),
          categoryCounts,
        },
      };
    }

    const [total, pagedDocs] = await Promise.all([
      Job.countDocuments(filter),
      Job.find(filter).sort(sortSpec).skip(skip).limit(query.per_page).lean(),
    ]);
    const pagedItems = await this.hydrateJobCards(pagedDocs, candidateUserId);

    return {
      items: pagedItems,
      meta: {
        current_page: query.page,
        per_page: query.per_page,
        total,
        last_page: Math.max(1, Math.ceil(total / query.per_page)),
        categoryCounts,
      },
    };
  }

  private async computeCategoryCounts(
    filter: Record<string, unknown>,
  ): Promise<Record<string, number>> {
    const idDocs = await Job.find(filter).select("_id").lean();
    if (idDocs.length === 0) return {};

    const jobIds = idDocs.map((d) => d._id);
    const [aggRows, roles] = await Promise.all([
      JobRoleLink.aggregate<{ _id: Types.ObjectId; count: number }>([
        { $match: { job_id: { $in: jobIds }, deleted_at: null } },
        { $group: { _id: "$job_role_id", count: { $sum: 1 } } },
      ]),
      JobRoleMaster.find({ deleted_at: null }).select("_id name").lean(),
    ]);

    const roleNameMap = new Map(roles.map((r) => [r._id.toString(), r.name]));
    const counts: Record<string, number> = {};
    for (const row of aggRows) {
      const name = roleNameMap.get(row._id.toString());
      if (name) counts[name] = row.count;
    }
    return counts;
  }

  /** Flips past-deadline published jobs to "expired" so DB status matches IST date cutoffs. */
  public async expirePastDeadlineJobs(): Promise<{ expired_count: number }> {
    const todayIst = new Date(Date.now() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const today = new Date(`${todayIst}T00:00:00.000Z`);

    const stale = await Job.find({
      deleted_at: null,
      status: "published",
      last_date: { $lt: today },
    })
      .select("_id")
      .lean();

    if (stale.length === 0) {
      return { expired_count: 0 };
    }

    const ids = stale.map((d) => d._id);
    await Promise.all([
      Job.updateMany({ _id: { $in: ids } }, { $set: { status: "expired" } }),
      JobMatch.updateMany(
        { job_id: { $in: ids }, deleted_at: null },
        { $set: { deleted_at: new Date() } },
      ),
    ]);

    await revalidateWebCache();
    return { expired_count: ids.length };
  }

  public async getHomeFeed(candidateUserId?: Types.ObjectId | string | null) {
    const now = new Date();
    const nextTenDays = new Date(now.getTime() + 10 * 24 * 60 * 60 * 1000);
    // Same rule as the job list: a job is open through its last date (IST).
    const todayIst = new Date(now.getTime() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const today = new Date(`${todayIst}T00:00:00.000Z`);
    const notExpired = { $or: [{ last_date: null }, { last_date: { $gte: today } }] };

    const [latestDocs, closingDocs, featuredDocs] = await Promise.all([
      Job.find({ deleted_at: null, status: "published", ...notExpired })
        .sort({ published_at: -1, createdAt: -1 })
        .limit(8)
        .lean(),
      Job.find({
        deleted_at: null,
        status: "published",
        last_date: { $gte: today, $lte: nextTenDays },
      })
        .sort({ last_date: 1 })
        .limit(6)
        .lean(),
      Job.find({
        deleted_at: null,
        status: "published",
        is_featured: true,
        ...notExpired,
      })
        .sort({ published_at: -1 })
        .limit(6)
        .lean(),
    ]);

    const [latest, closing_soon, featured] = await Promise.all([
      this.hydrateJobCards(latestDocs, candidateUserId),
      this.hydrateJobCards(closingDocs, candidateUserId),
      this.hydrateJobCards(featuredDocs, candidateUserId),
    ]);

    return { latest, closing_soon, featured };
  }

  public async getJobDetailBySlug(
    slug: string,
    candidateUserId?: Types.ObjectId | string | null,
  ) {
    const job = await Job.findOne({
      slug: slug.toLowerCase().trim(),
      deleted_at: null,
      status: { $in: ["published", "expired"] },
    }).lean();

    if (!job) {
      throw new JobsServiceError("Job notification not found.", 404);
    }

    const [
      org,
      orgTypes,
      jobDegrees,
      degrees,
      jobSpecs,
      specs,
      jobStates,
      states,
      jobRoles,
      roles,
      posts,
      savedDoc,
      candidate,
      evalJob,
      defaultRelax,
    ] = await Promise.all([
      Organisation.findOne({ _id: job.organisation_id, deleted_at: null }).lean(),
      OrganisationType.find({ deleted_at: null }).select("_id name slug").lean(),
      JobDegree.find({ job_id: job._id, deleted_at: null }).lean(),
      Degree.find({ deleted_at: null }).select("_id name").lean(),
      JobSpecialisation.find({ job_id: job._id, deleted_at: null }).lean(),
      Specialisation.find({ deleted_at: null }).select("_id name").lean(),
      JobState.find({ job_id: job._id, deleted_at: null }).lean(),
      State.find({ deleted_at: null }).select("_id name").lean(),
      JobRoleLink.find({ job_id: job._id, deleted_at: null }).lean(),
      JobRoleMaster.find({ deleted_at: null }).select("_id name").lean(),
      JobPost.find({ job_id: job._id, deleted_at: null }).lean(),
      candidateUserId
        ? SavedJob.findOne({
            user_id: new Types.ObjectId(candidateUserId),
            job_id: job._id,
            deleted_at: null,
          }).lean()
        : Promise.resolve(null),
      candidateUserId ? loadEvaluableCandidate(candidateUserId) : Promise.resolve(null),
      candidateUserId ? loadEvaluableJob(job._id) : Promise.resolve(null),
      candidateUserId ? getDefaultRelaxationMap() : Promise.resolve(new Map()),
    ]);

    const orgTypeMap = new Map(orgTypes.map((t) => [t._id.toString(), t.name]));
    const degMap = new Map(degrees.map((d) => [d._id.toString(), d.name]));
    const specMap = new Map(specs.map((s) => [s._id.toString(), s.name]));
    const stateMap = new Map(states.map((s) => [s._id.toString(), s.name]));
    const roleMap = new Map(roles.map((r) => [r._id.toString(), r.name]));

    let eligibility: {
      is_eligible: boolean;
      score: number;
      checks: EligibilityRuleCheck[];
    } | null = null;
    if (candidate && evalJob) {
      const ev = evaluateCandidateForJob(candidate, evalJob, defaultRelax);
      eligibility = {
        is_eligible: ev.eligible,
        score: ev.score,
        checks: ev.checks,
      };
    }

    const daysLeft = computeDaysLeft(job.last_date ?? null);

    return {
      id: job._id.toString(),
      slug: job.slug,
      title: job.title,
      organization: org?.name ?? "Government Organization",
      org_slug: org?.slug ?? null,
      org_website: org?.website ?? job.official_website ?? null,
      org_type: org
        ? orgTypeMap.get(org.organisation_type_id.toString()) ?? "Government"
        : "Government",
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
      days_left: daysLeft,
      is_expired: job.status === "expired" || (daysLeft !== null && daysLeft < 0),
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
      eligibility_html: sanitizeJobHtml(job.eligibility_html),
      selection_html: sanitizeJobHtml(job.selection_html),
      how_to_apply_html: sanitizeJobHtml(job.how_to_apply_html),
      notification_url: job.notification_url ?? null,
      apply_url: job.apply_url ?? null,
      official_website: job.official_website ?? org?.website ?? null,
      status: job.status,
      is_featured: Boolean(job.is_featured),
      published_at: job.published_at ? job.published_at.toISOString() : null,
      degrees: jobDegrees
        .map((d) => degMap.get(d.degree_id.toString()))
        .filter((v): v is string => Boolean(v)),
      specialisations: jobSpecs
        .map((s) => specMap.get(s.specialisation_id.toString()))
        .filter((v): v is string => Boolean(v)),
      locations: jobStates
        .map((s) => stateMap.get(s.state_id.toString()))
        .filter((v): v is string => Boolean(v)),
      roles: jobRoles
        .map((r) => roleMap.get(r.job_role_id.toString()))
        .filter((v): v is string => Boolean(v)),
      posts: posts.map((p) => ({
        post_name: p.post_name,
        vacancies: p.vacancies,
      })),
      is_saved: Boolean(savedDoc),
      eligibility,
    };
  }

  public async getRelatedJobs(
    slug: string,
    candidateUserId?: Types.ObjectId | string | null,
  ) {
    const job = await Job.findOne({
      slug: slug.toLowerCase().trim(),
      deleted_at: null,
    })
      .select("_id organisation_id")
      .lean();
    if (!job) {
      throw new JobsServiceError("Job notification not found.", 404);
    }

    const todayIst = new Date(Date.now() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const today = new Date(`${todayIst}T00:00:00.000Z`);

    const relatedDocs = await Job.find({
      _id: { $ne: job._id },
      deleted_at: null,
      status: "published",
      $or: [{ last_date: null }, { last_date: { $gte: today } }],
    })
      .sort({ is_featured: -1, published_at: -1 })
      .limit(4)
      .lean();

    return this.hydrateJobCards(relatedDocs, candidateUserId);
  }

  public async getMatchedOrRecommendedJobs(
    userId: Types.ObjectId | string,
    options: { sortByScore: boolean; page: number; per_page: number },
  ) {
    const candidate = await loadEvaluableCandidate(userId);
    if (!candidate) {
      throw new JobsServiceError("Candidate account not found.", 404);
    }

    // Never recommend a job whose last date (IST) has passed.
    const todayIst = new Date(Date.now() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const today = new Date(`${todayIst}T00:00:00.000Z`);

    const [publishedDocs, defaultRelax] = await Promise.all([
      Job.find({ deleted_at: null, status: "published", $or: [{ last_date: null }, { last_date: { $gte: today } }] })
        .sort({ published_at: -1, createdAt: -1 })
        .lean(),
      getDefaultRelaxationMap(),
    ]);

    const eligiblePairs: Array<{
      doc: (typeof publishedDocs)[number];
      score: number;
    }> = [];

    for (const doc of publishedDocs) {
      const evalJob = await loadEvaluableJob(doc._id);
      if (!evalJob) continue;
      const ev = evaluateCandidateForJob(candidate, evalJob, defaultRelax);
      if (ev.eligible) {
        eligiblePairs.push({ doc, score: ev.score });
      }
    }

    if (options.sortByScore) {
      eligiblePairs.sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        const aTime = a.doc.last_date?.getTime() ?? Number.MAX_SAFE_INTEGER;
        const bTime = b.doc.last_date?.getTime() ?? Number.MAX_SAFE_INTEGER;
        return aTime - bTime;
      });
    }

    const total = eligiblePairs.length;
    const skip = (options.page - 1) * options.per_page;
    const pagedDocs = eligiblePairs
      .slice(skip, skip + options.per_page)
      .map((item) => item.doc);
    const items = await this.hydrateJobCards(pagedDocs, userId);

    return {
      items,
      meta: {
        current_page: options.page,
        per_page: options.per_page,
        total,
        last_page: Math.max(1, Math.ceil(total / options.per_page)),
      },
    };
  }

  public async listSavedJobs(
    userId: Types.ObjectId | string,
    page = 1,
    per_page = 20,
  ) {
    const uid = new Types.ObjectId(userId);
    const savedRows = await SavedJob.find({ user_id: uid, deleted_at: null })
      .sort({ createdAt: -1 })
      .lean();
    const jobIds = savedRows.map((r) => r.job_id);
    if (jobIds.length === 0) {
      return {
        items: [],
        meta: { current_page: page, per_page, total: 0, last_page: 1 },
      };
    }

    const jobDocs = await Job.find({
      _id: { $in: jobIds },
      deleted_at: null,
      status: { $in: ["published", "expired"] },
    }).lean();

    const docMap = new Map(jobDocs.map((j) => [j._id.toString(), j]));
    const orderedDocs = savedRows
      .map((s) => docMap.get(s.job_id.toString()))
      .filter((d): d is NonNullable<typeof d> => Boolean(d));

    const total = orderedDocs.length;
    const skip = (page - 1) * per_page;
    const items = await this.hydrateJobCards(
      orderedDocs.slice(skip, skip + per_page),
      uid,
    );

    return {
      items,
      meta: {
        current_page: page,
        per_page,
        total,
        last_page: Math.max(1, Math.ceil(total / per_page)),
      },
    };
  }

  public async saveJob(userId: Types.ObjectId | string, jobId: string) {
    const uid = new Types.ObjectId(userId);
    const jid = new Types.ObjectId(jobId);

    const exists = await Job.exists({
      _id: jid,
      deleted_at: null,
      status: { $in: ["published", "expired"] },
    });
    if (!exists) {
      throw new JobsServiceError("Job notification not found.", 404);
    }

    const already = await SavedJob.findOne({
      user_id: uid,
      job_id: jid,
      deleted_at: null,
    }).lean();
    if (!already) {
      await SavedJob.create({ user_id: uid, job_id: jid, deleted_at: null });
    }

    return { saved: true, job_id: jobId };
  }

  public async unsaveJob(userId: Types.ObjectId | string, jobId: string) {
    const uid = new Types.ObjectId(userId);
    const jid = new Types.ObjectId(jobId);

    await SavedJob.updateMany(
      { user_id: uid, job_id: jid, deleted_at: null },
      { $set: { deleted_at: new Date() } },
    );

    return { saved: false, job_id: jobId };
  }
}

export const jobsService = new JobsService();
