import crypto from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import {
  Category,
  Certification,
  City,
  Degree,
  JobRoleMaster,
  OrganisationType,
  QualificationLevel,
  Skill,
  Specialisation,
  State,
} from "../models/index.js";
import { sendSuccess } from "../utils/api-response.js";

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

      res.setHeader("Cache-Control", "public, max-age=300");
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
