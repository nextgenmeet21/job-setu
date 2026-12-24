import crypto from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import {
  Category,
  Certification,
  City,
  Degree,
  Job,
  JobRoleMaster,
  Organisation,
  OrganisationType,
  QualificationLevel,
  Skill,
  Specialisation,
  State,
} from "../models/index.js";
import { sendError, sendSuccess } from "../utils/api-response.js";

const ACTIVE_FILTER = { is_active: true, deleted_at: null };

export class LookupsController {
  /**
   * GET /api/v1/lookups
   * Returns all active master lists needed for onboarding, profile editing, and job filters.
   */
  public getLookups = async (
    _req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const [
        states,
        cities,
        categories,
        qualificationLevels,
        degrees,
        specialisations,
        jobRoles,
        skills,
        certifications,
        organisationTypes,
      ] = await Promise.all([
        State.find(ACTIVE_FILTER).select("_id name slug code").sort({ name: 1 }).lean(),
        City.find(ACTIVE_FILTER).select("_id name state_id").sort({ name: 1 }).lean(),
        Category.find(ACTIVE_FILTER).select("_id name code").sort({ name: 1 }).lean(),
        QualificationLevel.find(ACTIVE_FILTER)
          .select("_id name sort_order")
          .sort({ sort_order: 1, name: 1 })
          .lean(),
        Degree.find(ACTIVE_FILTER)
          .select("_id name slug qualification_level_id")
          .sort({ name: 1 })
          .lean(),
        Specialisation.find(ACTIVE_FILTER)
          .select("_id name degree_id")
          .sort({ name: 1 })
          .lean(),
        JobRoleMaster.find(ACTIVE_FILTER).select("_id name slug").sort({ name: 1 }).lean(),
        Skill.find(ACTIVE_FILTER).select("_id name slug").sort({ name: 1 }).lean(),
        Certification.find(ACTIVE_FILTER)
          .select("_id name issuing_authority")
          .sort({ name: 1 })
          .lean(),
        OrganisationType.find(ACTIVE_FILTER)
          .select("_id name slug")
          .sort({ name: 1 })
          .lean(),
      ]);

      const data = {
        states: states.map((s) => ({
          id: s._id.toString(),
          name: s.name,
          slug: s.slug,
          code: s.code ?? null,
        })),
        cities: cities.map((c) => ({
          id: c._id.toString(),
          name: c.name,
          state_id: c.state_id.toString(),
        })),
        categories: categories.map((c) => ({
          id: c._id.toString(),
          name: c.name,
          code: c.code,
        })),
        qualification_levels: qualificationLevels.map((q) => ({
          id: q._id.toString(),
          name: q.name,
          sort_order: q.sort_order ?? 0,
        })),
        degrees: degrees.map((d) => ({
          id: d._id.toString(),
          name: d.name,
          slug: d.slug,
          qualification_level_id: d.qualification_level_id
            ? d.qualification_level_id.toString()
            : null,
        })),
        specialisations: specialisations.map((sp) => ({
          id: sp._id.toString(),
          name: sp.name,
          degree_id: sp.degree_id ? sp.degree_id.toString() : null,
        })),
        job_roles: jobRoles.map((r) => ({
          id: r._id.toString(),
          name: r.name,
          slug: r.slug,
        })),
        skills: skills.map((sk) => ({
          id: sk._id.toString(),
          name: sk.name,
          slug: sk.slug,
        })),
        certifications: certifications.map((cert) => ({
          id: cert._id.toString(),
          name: cert.name,
          issuing_authority: cert.issuing_authority ?? null,
        })),
        organisation_types: organisationTypes.map((ot) => ({
          id: ot._id.toString(),
          name: ot.name,
          slug: ot.slug,
        })),
      };

      const version = crypto
        .createHash("sha256")
        .update(JSON.stringify(data))
        .digest("hex")
        .slice(0, 12);

      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
      sendSuccess(
        res,
        {
          data,
          meta: { version },
          message: "Master lookup data fetched successfully.",
        },
        200,
      );
    } catch (error) {
      next(error);
    }
  };
}

export const lookupsController = new LookupsController();

const PUBLIC_ORG_FILTER = { deleted_at: null, is_active: { $ne: false } };
const PUBLIC_ORG_FIELDS = "_id name slug organisation_type_id state_id logo website";

type OrgRow = {
  _id: { toString(): string };
  name: string;
  slug: string;
  organisation_type_id: { toString(): string };
  state_id?: { toString(): string } | null;
  logo?: string | null;
  website?: string | null;
};

const toPublicOrg = (o: OrgRow) => ({
  id: o._id.toString(),
  name: o.name,
  slug: o.slug,
  organisation_type_id: o.organisation_type_id.toString(),
  state_id: o.state_id ? o.state_id.toString() : null,
  logo: o.logo ?? null,
  website: o.website ?? null,
});

/** GET /api/v1/states */
export async function getStates(_req: Request, res: Response, next: NextFunction) {
  try {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
    const states = await State.find(ACTIVE_FILTER)
      .select("_id name slug code")
      .sort({ name: 1 })
      .lean();
    sendSuccess(
      res,
      {
        data: states.map((s) => ({
          id: s._id.toString(),
          name: s.name,
          slug: s.slug,
          code: s.code ?? null,
        })),
        message: "States fetched successfully.",
      },
      200,
    );
  } catch (error) {
    next(error);
  }
}

/** GET /api/v1/organisations */
export async function getOrganisations(_req: Request, res: Response, next: NextFunction) {
  try {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
    const orgs = await Organisation.find(PUBLIC_ORG_FILTER)
      .select(PUBLIC_ORG_FIELDS)
      .sort({ name: 1 })
      .lean();
    sendSuccess(
      res,
      { data: orgs.map(toPublicOrg), message: "Organisations fetched successfully." },
      200,
    );
  } catch (error) {
    next(error);
  }
}

/** GET /api/v1/organisations/:slug : profile with active and past jobs */
export async function getOrganisation(req: Request, res: Response, next: NextFunction) {
  try {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
    // A deactivated organisation keeps its page so existing links keep working
    const org = await Organisation.findOne({
      slug: String(req.params.slug).toLowerCase(),
      deleted_at: null,
    })
      .select(PUBLIC_ORG_FIELDS)
      .lean();
    if (!org) {
      sendError(res, "Organisation not found.", [], 404);
      return;
    }
    const jobs = await Job.find({
      organisation_id: org._id,
      status: { $in: ["published", "expired"] },
      deleted_at: null,
    })
      .select("_id title slug status last_date total_vacancies")
      .sort({ last_date: -1 })
      .lean();
    const [orgType, state] = await Promise.all([
      OrganisationType.findById(org.organisation_type_id).select("name").lean(),
      org.state_id ? State.findById(org.state_id).select("name").lean() : null,
    ]);
    // A past last date (IST) counts as expired even while the stored status is "published".
    const todayIst = new Date(Date.now() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);
    sendSuccess(
      res,
      {
        data: {
          ...toPublicOrg(org),
          organisation_type_name: orgType?.name ?? null,
          state_name: state?.name ?? null,
          jobs: jobs.map((j) => ({
            id: j._id.toString(),
            title: j.title,
            slug: j.slug,
            status: j.last_date && j.last_date.toISOString().slice(0, 10) < todayIst ? "expired" : j.status,
            last_date: j.last_date ? j.last_date.toISOString() : null,
            total_vacancies: j.total_vacancies ?? null,
          })),
        },
        message: "Organisation fetched successfully.",
      },
      200,
    );
  } catch (error) {
    next(error);
  }
}
