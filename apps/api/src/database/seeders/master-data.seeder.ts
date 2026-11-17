import dotenv from "dotenv";
import mongoose from "mongoose";
import { fileURLToPath } from "node:url";

// 1. Explicitly register all Mongoose models before database connection and index initialization
import "../../models/index.js";

import { OrganisationType } from "../../models/organisation-type.model.js";
import { State } from "../../models/state.model.js";
import { Organisation } from "../../models/organisation.model.js";
import { QualificationLevel } from "../../models/qualification-level.model.js";
import { Degree } from "../../models/degree.model.js";
import { Specialisation } from "../../models/specialisation.model.js";
import { City } from "../../models/city.model.js";
import { Category } from "../../models/category.model.js";
import { JobRoleMaster } from "../../models/job-role-master.model.js";
import { Skill } from "../../models/skill.model.js";
import { Certification } from "../../models/certification.model.js";
import { connectDatabase } from "../../config/database.js";

dotenv.config({
  path: fileURLToPath(new URL("../../../.env", import.meta.url)),
});

// ============================================================================
// Types & Interfaces
// ============================================================================

interface OrganisationTypeRecord {
  name: string;
  slug: string;
}

interface StateRecord {
  name: string;
  slug: string;
  code: string;
}

interface GujaratOrganisationRecord {
  name: string;
  slug: string;
  type: string;
  website: string;
}

interface QualificationLevelRecord {
  name: string;
  sort_order: number;
}

interface DegreeRecord {
  name: string;
  slug: string;
  level: string;
}

interface CategoryRecord {
  name: string;
  code: string;
}

interface JobRoleRecord {
  name: string;
  slug: string;
}

interface SkillRecord {
  name: string;
  slug: string;
}

interface CertificationRecord {
  name: string;
  issuing_authority: string;
}

export interface SeedSummary {
  entity: string;
  total: number;
  created: number;
  restored: number;
  reconciled: number;
  preserved: number;
}

// ============================================================================
// Utility Helpers
// ============================================================================

/**
 * Sanitizes URLs to guarantee plain HTTP/HTTPS URLs without Markdown link formatting.
 * Examples:
 *   "[GIL](https://gil.gujarat.gov.in/)" -> "https://gil.gujarat.gov.in/"
 *   "<https://geda.gujarat.gov.in/>"     -> "https://geda.gujarat.gov.in/"
 *   "  https://revenuedepartment.gujarat.gov.in/  " -> "https://revenuedepartment.gujarat.gov.in/"
 */
export function sanitizePlainUrl(rawUrl: string): string {
  if (!rawUrl || !rawUrl.trim()) {
    return "";
  }

  let url = rawUrl.trim();

  // Extract the destination from Markdown link syntax: [Title](https://...)
  const markdownMatch = /^\[(?:[^\]]*)\]\((https?:\/\/[^\s)]+)\)$/i.exec(url);
  if (markdownMatch?.[1]) {
    url = markdownMatch[1].trim();
  }

  // Strip angle brackets: <https://...>
  const bracketMatch = /^<(https?:\/\/[^\s>]+)>$/i.exec(url);
  if (bracketMatch?.[1]) {
    url = bracketMatch[1].trim();
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(url);
  } catch {
    throw new Error(`Invalid organisation website URL: '${rawUrl}'`);
  }

  if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
    throw new Error(`Unsupported organisation website protocol: '${parsedUrl.protocol}'`);
  }

  return parsedUrl.toString();
}

/**
 * Tracks and reports counts per master data entity.
 */
class EntitySeederTracker {
  private readonly summaryData: SeedSummary;

  constructor(entityName: string, totalRecords: number) {
    this.summaryData = {
      entity: entityName,
      total: totalRecords,
      created: 0,
      restored: 0,
      reconciled: 0,
      preserved: 0,
    };
  }

  public recordCreated(identifier: string): void {
    this.summaryData.created += 1;
    console.log(`  [CREATED]    ${this.summaryData.entity}: ${identifier}`);
  }

  public recordRestored(identifier: string): void {
    this.summaryData.restored += 1;
    console.log(`  [RESTORED]   ${this.summaryData.entity}: ${identifier}`);
  }

  public recordReconciled(identifier: string, details: string[]): void {
    this.summaryData.reconciled += 1;
    console.log(`  [RECONCILED] ${this.summaryData.entity}: ${identifier} (Updated: ${details.join(", ")})`);
  }

  public recordPreserved(identifier: string): void {
    this.summaryData.preserved += 1;
    console.log(`  [PRESERVED]  ${this.summaryData.entity}: ${identifier}`);
  }

  public finish(): SeedSummary {
    console.log(
      `--> Completed ${this.summaryData.entity}: Total=${this.summaryData.total} | Created=${this.summaryData.created} | Restored=${this.summaryData.restored} | Reconciled=${this.summaryData.reconciled} | Preserved=${this.summaryData.preserved}\n`,
    );
    return this.summaryData;
  }
}

// ============================================================================
// 1. Organisation Types Seeder
// ============================================================================
export async function seedOrganisationTypes(): Promise<SeedSummary> {
  const records: OrganisationTypeRecord[] = [
    { name: "Central", slug: "central" },
    { name: "State", slug: "state" },
    { name: "PSU", slug: "psu" },
    { name: "Bank", slug: "bank" },
    { name: "Other", slug: "other" },
  ];

  console.log(`\n[1/11] Seeding Organisation Types (${records.length} records)...`);
  const tracker = new EntitySeederTracker("Organisation Type", records.length);

  for (const record of records) {
    const existing = await OrganisationType.findOne({ slug: record.slug });

    if (existing) {
      if (existing.deleted_at) {
        existing.deleted_at = null;
        existing.is_active = true;
        existing.name = record.name;
        await existing.save();
        tracker.recordRestored(record.name);
      } else {
        const changes: string[] = [];
        if (existing.name !== record.name) {
          existing.name = record.name;
          changes.push(`name -> '${record.name}'`);
        }
        if (!existing.is_active) {
          existing.is_active = true;
          changes.push("is_active -> true");
        }

        if (changes.length > 0) {
          await existing.save();
          tracker.recordReconciled(record.name, changes);
        } else {
          tracker.recordPreserved(record.name);
        }
      }
      continue;
    }

    await OrganisationType.create({
      name: record.name,
      slug: record.slug,
      is_active: true,
      deleted_at: null,
    });
    tracker.recordCreated(record.name);
  }

  return tracker.finish();
}

// ============================================================================
// 2. Indian States and Union Territories Seeder
// ============================================================================
export async function seedStates(): Promise<SeedSummary> {
  const records: StateRecord[] = [
    // 28 Indian States
    { name: "Andhra Pradesh", slug: "andhra-pradesh", code: "AP" },
    { name: "Arunachal Pradesh", slug: "arunachal-pradesh", code: "AR" },
    { name: "Assam", slug: "assam", code: "AS" },
    { name: "Bihar", slug: "bihar", code: "BR" },
    { name: "Chhattisgarh", slug: "chhattisgarh", code: "CG" },
    { name: "Goa", slug: "goa", code: "GA" },
    { name: "Gujarat", slug: "gujarat", code: "GJ" },
    { name: "Haryana", slug: "haryana", code: "HR" },
    { name: "Himachal Pradesh", slug: "himachal-pradesh", code: "HP" },
    { name: "Jharkhand", slug: "jharkhand", code: "JH" },
    { name: "Karnataka", slug: "karnataka", code: "KA" },
    { name: "Kerala", slug: "kerala", code: "KL" },
    { name: "Madhya Pradesh", slug: "madhya-pradesh", code: "MP" },
    { name: "Maharashtra", slug: "maharashtra", code: "MH" },
    { name: "Manipur", slug: "manipur", code: "MN" },
    { name: "Meghalaya", slug: "meghalaya", code: "ML" },
    { name: "Mizoram", slug: "mizoram", code: "MZ" },
    { name: "Nagaland", slug: "nagaland", code: "NL" },
    { name: "Odisha", slug: "odisha", code: "OD" },
    { name: "Punjab", slug: "punjab", code: "PB" },
    { name: "Rajasthan", slug: "rajasthan", code: "RJ" },
    { name: "Sikkim", slug: "sikkim", code: "SK" },
    { name: "Tamil Nadu", slug: "tamil-nadu", code: "TN" },
    { name: "Telangana", slug: "telangana", code: "TS" },
    { name: "Tripura", slug: "tripura", code: "TR" },
    { name: "Uttar Pradesh", slug: "uttar-pradesh", code: "UP" },
    { name: "Uttarakhand", slug: "uttarakhand", code: "UK" },
    { name: "West Bengal", slug: "west-bengal", code: "WB" },

    // 8 Union Territories
    {
      name: "Andaman and Nicobar Islands",
      slug: "andaman-and-nicobar-islands",
      code: "AN",
    },
    {
      name: "Chandigarh",
      slug: "chandigarh",
      code: "CH",
    },
    {
      name: "Dadra and Nagar Haveli and Daman and Diu",
      slug: "dadra-and-nagar-haveli-and-daman-and-diu",
      code: "DNHDD",
    },
    {
      name: "Delhi (NCT)",
      slug: "delhi-nct",
      code: "DL",
    },
    {
      name: "Jammu and Kashmir",
      slug: "jammu-and-kashmir",
      code: "JK",
    },
    {
      name: "Ladakh",
      slug: "ladakh",
      code: "LA",
    },
    {
      name: "Lakshadweep",
      slug: "lakshadweep",
      code: "LD",
    },
    {
      name: "Puducherry",
      slug: "puducherry",
      code: "PY",
    },
  ];

  console.log(`\n[2/11] Seeding Indian States & Union Territories (${records.length} records)...`);
  const tracker = new EntitySeederTracker("State/UT", records.length);

  for (const record of records) {
    const existing = await State.findOne({ slug: record.slug });

    if (existing) {
      if (existing.deleted_at) {
        existing.deleted_at = null;
        existing.is_active = true;
        existing.name = record.name;
        existing.code = record.code;
        await existing.save();
        tracker.recordRestored(record.name);
      } else {
        const changes: string[] = [];
        if (existing.name !== record.name) {
          existing.name = record.name;
          changes.push(`name -> '${record.name}'`);
        }
        if (existing.code !== record.code) {
          existing.code = record.code;
          changes.push(`code -> '${record.code}'`);
        }
        if (!existing.is_active) {
          existing.is_active = true;
          changes.push("is_active -> true");
        }

        if (changes.length > 0) {
          await existing.save();
          tracker.recordReconciled(record.name, changes);
        } else {
          tracker.recordPreserved(record.name);
        }
      }
      continue;
    }

    await State.create({
      name: record.name,
      slug: record.slug,
      code: record.code,
      is_active: true,
      deleted_at: null,
    });
    tracker.recordCreated(record.name);
  }

  return tracker.finish();
}

// ============================================================================
// 3. Gujarat Government Organisations Seeder
// ============================================================================
export async function seedGujaratOrganisations(): Promise<SeedSummary> {
  const gujarat = await State.findOne({
    slug: "gujarat",
    is_active: true,
    deleted_at: null,
  });

  if (!gujarat) {
    throw new Error(
      "Gujarat state record ('gujarat') not found. Ensure seedStates() runs before seedGujaratOrganisations().",
    );
  }

  const records: GujaratOrganisationRecord[] = [
    {
      name: "Revenue Department",
      slug: "revenue-department",
      type: "state",
      website: "https://revenuedepartment.gujarat.gov.in/",
    },
    {
      name: "Agriculture Department",
      slug: "agriculture-department",
      type: "state",
      website: "https://agri.gujarat.gov.in/",
    },
    {
      name: "Food, Civil Supplies & Consumer Affairs Department",
      slug: "food-civil-supplies-consumer-affairs-department",
      type: "state",
      website: "https://fcsca.gujarat.gov.in/",
    },
    {
      name: "Women & Child Development Department",
      slug: "women-child-development-department",
      type: "state",
      website: "https://wcd.gujarat.gov.in/",
    },
    {
      name: "Gujarat Secondary and Higher Secondary Education Board",
      slug: "gujarat-secondary-higher-secondary-education-board",
      type: "state",
      website: "https://www.gseb.org/",
    },
    {
      name: "Gujarat Industrial Development Corporation",
      slug: "gujarat-industrial-development-corporation",
      type: "psu",
      website: "https://gidc.gujarat.gov.in/",
    },
    {
      name: "Gujarat Informatics Limited",
      slug: "gujarat-informatics-limited",
      type: "psu",
      website: "https://gil.gujarat.gov.in/",
    },
    {
      name: "Gujarat Energy Development Agency",
      slug: "gujarat-energy-development-agency",
      type: "state",
      website: "https://geda.gujarat.gov.in/",
    },
    {
      name: "Gujarat Maritime Board",
      slug: "gujarat-maritime-board",
      type: "state",
      website: "https://gmbports.org/",
    },
    {
      name: "Gujarat State Financial Corporation",
      slug: "gujarat-state-financial-corporation",
      type: "psu",
      website: "https://gsfc.gujarat.gov.in/",
    },
  ];

  console.log(`\n[3/11] Seeding Gujarat Government Organisations (${records.length} records)...`);
  const tracker = new EntitySeederTracker("Organisation", records.length);

  for (const record of records) {
    const organisationType = await OrganisationType.findOne({
      slug: record.type,
      is_active: true,
      deleted_at: null,
    });

    if (!organisationType) {
      throw new Error(`Organisation type '${record.type}' not found for organisation '${record.name}'.`);
    }

    const plainWebsite = sanitizePlainUrl(record.website);
    const existing = await Organisation.findOne({ slug: record.slug });

    if (existing) {
      if (existing.deleted_at) {
        existing.deleted_at = null;
        existing.name = record.name;
        existing.organisation_type_id = organisationType._id as mongoose.Types.ObjectId;
        existing.state_id = gujarat._id as mongoose.Types.ObjectId;
        existing.website = plainWebsite;
        await existing.save();
        tracker.recordRestored(record.name);
      } else {
        const changes: string[] = [];
        if (existing.name !== record.name) {
          existing.name = record.name;
          changes.push(`name -> '${record.name}'`);
        }
        if (String(existing.organisation_type_id) !== String(organisationType._id)) {
          existing.organisation_type_id = organisationType._id as mongoose.Types.ObjectId;
          changes.push(`organisation_type_id -> '${record.type}'`);
        }
        if (String(existing.state_id) !== String(gujarat._id)) {
          existing.state_id = gujarat._id as mongoose.Types.ObjectId;
          changes.push("state_id -> Gujarat");
        }
        if (existing.website !== plainWebsite) {
          existing.website = plainWebsite;
          changes.push(`website -> '${plainWebsite}'`);
        }

        if (changes.length > 0) {
          await existing.save();
          tracker.recordReconciled(record.name, changes);
        } else {
          tracker.recordPreserved(record.name);
        }
      }
      continue;
    }

    await Organisation.create({
      name: record.name,
      slug: record.slug,
      organisation_type_id: organisationType._id,
      state_id: gujarat._id,
      website: plainWebsite,
      logo: null,
      deleted_at: null,
    });
    tracker.recordCreated(record.name);
  }

  return tracker.finish();
}

// ============================================================================
// 4. Qualification Levels Seeder
// ============================================================================
export async function seedQualificationLevels(): Promise<SeedSummary> {
  const records: QualificationLevelRecord[] = [
    { name: "10th", sort_order: 1 },
    { name: "12th", sort_order: 2 },
    { name: "Diploma", sort_order: 3 },
    { name: "Graduation", sort_order: 4 },
    { name: "Post-graduation", sort_order: 5 },
    { name: "PhD", sort_order: 6 },
  ];

  console.log(`\n[4/11] Seeding Qualification Levels (${records.length} records)...`);
  const tracker = new EntitySeederTracker("Qualification Level", records.length);

  for (const record of records) {
    const existing = await QualificationLevel.findOne({ name: record.name });

    if (existing) {
      if (existing.deleted_at) {
        existing.deleted_at = null;
        existing.is_active = true;
        existing.sort_order = record.sort_order;
        await existing.save();
        tracker.recordRestored(record.name);
      } else {
        const changes: string[] = [];
        if (existing.sort_order !== record.sort_order) {
          existing.sort_order = record.sort_order;
          changes.push(`sort_order -> ${record.sort_order}`);
        }
        if (!existing.is_active) {
          existing.is_active = true;
          changes.push("is_active -> true");
        }

        if (changes.length > 0) {
          await existing.save();
          tracker.recordReconciled(record.name, changes);
        } else {
          tracker.recordPreserved(record.name);
        }
      }
      continue;
    }

    await QualificationLevel.create({
      name: record.name,
      sort_order: record.sort_order,
      is_active: true,
      deleted_at: null,
    });
    tracker.recordCreated(record.name);
  }

  return tracker.finish();
}

// ============================================================================
// 5. Degrees Seeder
// ============================================================================
export async function seedDegrees(): Promise<SeedSummary> {
  const records: DegreeRecord[] = [
    { name: "B.E./B.Tech", slug: "be-btech", level: "Graduation" },
    { name: "BCA", slug: "bca", level: "Graduation" },
    { name: "MCA", slug: "mca", level: "Post-graduation" },
    { name: "M.Sc IT", slug: "msc-it", level: "Post-graduation" },
  ];

  console.log(`\n[5/11] Seeding Degrees (${records.length} records)...`);
  const tracker = new EntitySeederTracker("Degree", records.length);

  for (const record of records) {
    const qualificationLevel = await QualificationLevel.findOne({
      name: record.level,
      is_active: true,
      deleted_at: null,
    });

    if (!qualificationLevel) {
      throw new Error(
        `Qualification level '${record.level}' not found for degree '${record.name}'. Ensure seedQualificationLevels() runs first.`,
      );
    }

    const existingBySlug = await Degree.findOne({ slug: record.slug });
    const existingByName = await Degree.findOne({ name: record.name });

    if (
      existingBySlug &&
      existingByName &&
      String(existingBySlug._id) !== String(existingByName._id)
    ) {
      throw new Error(
        `Degree data conflict for '${record.name}': slug '${record.slug}' and name match different database records. Resolve the duplicate manually before seeding.`,
      );
    }

    const existing = existingBySlug ?? existingByName;

    if (existing) {
      if (existing.deleted_at) {
        existing.deleted_at = null;
        existing.is_active = true;
        existing.name = record.name;
        existing.slug = record.slug;
        existing.qualification_level_id = qualificationLevel._id as mongoose.Types.ObjectId;
        await existing.save();
        tracker.recordRestored(record.name);
      } else {
        const changes: string[] = [];
        if (existing.name !== record.name) {
          existing.name = record.name;
          changes.push(`name -> '${record.name}'`);
        }
        if (existing.slug !== record.slug) {
          existing.slug = record.slug;
          changes.push(`slug -> '${record.slug}'`);
        }
        if (String(existing.qualification_level_id) !== String(qualificationLevel._id)) {
          existing.qualification_level_id = qualificationLevel._id as mongoose.Types.ObjectId;
          changes.push(`qualification_level_id -> '${record.level}'`);
        }
        if (!existing.is_active) {
          existing.is_active = true;
          changes.push("is_active -> true");
        }

        if (changes.length > 0) {
          await existing.save();
          tracker.recordReconciled(record.name, changes);
        } else {
          tracker.recordPreserved(record.name);
        }
      }
      continue;
    }

    await Degree.create({
      name: record.name,
      slug: record.slug,
      qualification_level_id: qualificationLevel._id,
      is_active: true,
      deleted_at: null,
    });
    tracker.recordCreated(record.name);
  }

  return tracker.finish();
}

// ============================================================================
// 6. Specialisations Seeder
// ============================================================================
export async function seedSpecialisations(): Promise<SeedSummary> {
  const records = ["CSE", "IT", "ECE"];

  console.log(`\n[6/11] Seeding Specialisations (${records.length} records)...`);
  const tracker = new EntitySeederTracker("Specialisation", records.length);

  for (const name of records) {
    const existing = await Specialisation.findOne({
      name,
      degree_id: null,
    });

    if (existing) {
      if (existing.deleted_at) {
        existing.deleted_at = null;
        existing.is_active = true;
        await existing.save();
        tracker.recordRestored(name);
      } else {
        const changes: string[] = [];
        if (!existing.is_active) {
          existing.is_active = true;
          changes.push("is_active -> true");
        }

        if (changes.length > 0) {
          await existing.save();
          tracker.recordReconciled(name, changes);
        } else {
          tracker.recordPreserved(name);
        }
      }
      continue;
    }

    await Specialisation.create({
      name,
      degree_id: null,
      is_active: true,
      deleted_at: null,
    });
    tracker.recordCreated(name);
  }

  return tracker.finish();
}

// ============================================================================
// 7. Gujarat Cities Seeder
// ============================================================================
export async function seedGujaratCities(): Promise<SeedSummary> {
  const gujarat = await State.findOne({
    slug: "gujarat",
    is_active: true,
    deleted_at: null,
  });

  if (!gujarat) {
    throw new Error(
      "Gujarat state record ('gujarat') not found. Ensure seedStates() runs before seedGujaratCities().",
    );
  }

  const records = [
    "Ahmedabad",
    "Surat",
    "Vadodara",
    "Rajkot",
    "Gandhinagar",
    "Bhavnagar",
    "Jamnagar",
    "Junagadh",
    "Anand",
    "Nadiad",
    "Morbi",
    "Mehsana",
    "Bharuch",
    "Vapi",
    "Navsari",
    "Porbandar",
    "Surendranagar",
    "Gandhidham",
    "Veraval",
    "Godhra",
  ];

  console.log(`\n[7/11] Seeding Gujarat Cities (${records.length} records)...`);
  const tracker = new EntitySeederTracker("City", records.length);

  for (const name of records) {
    const existing = await City.findOne({
      name,
      state_id: gujarat._id,
    });

    if (existing) {
      if (existing.deleted_at) {
        existing.deleted_at = null;
        existing.is_active = true;
        await existing.save();
        tracker.recordRestored(name);
      } else {
        const changes: string[] = [];
        if (!existing.is_active) {
          existing.is_active = true;
          changes.push("is_active -> true");
        }

        if (changes.length > 0) {
          await existing.save();
          tracker.recordReconciled(name, changes);
        } else {
          tracker.recordPreserved(name);
        }
      }
      continue;
    }

    await City.create({
      name,
      state_id: gujarat._id,
      is_active: true,
      deleted_at: null,
    });
    tracker.recordCreated(name);
  }

  return tracker.finish();
}

// ============================================================================
// 8. Candidate Categories Seeder
// ============================================================================
export async function seedCategories(): Promise<SeedSummary> {
  const records: CategoryRecord[] = [
    { name: "General", code: "GENERAL" },
    { name: "OBC-NCL", code: "OBC_NCL" },
    { name: "SC", code: "SC" },
    { name: "ST", code: "ST" },
    { name: "EWS", code: "EWS" },
  ];

  console.log(`\n[8/11] Seeding Candidate Categories (${records.length} records)...`);
  const tracker = new EntitySeederTracker("Category", records.length);

  for (const record of records) {
    const existing = await Category.findOne({ code: record.code });

    if (existing) {
      if (existing.deleted_at) {
        existing.deleted_at = null;
        existing.is_active = true;
        existing.name = record.name;
        await existing.save();
        tracker.recordRestored(record.name);
      } else {
        const changes: string[] = [];
        if (existing.name !== record.name) {
          existing.name = record.name;
          changes.push(`name -> '${record.name}'`);
        }
        if (!existing.is_active) {
          existing.is_active = true;
          changes.push("is_active -> true");
        }

        if (changes.length > 0) {
          await existing.save();
          tracker.recordReconciled(record.name, changes);
        } else {
          tracker.recordPreserved(record.name);
        }
      }
      continue;
    }

    await Category.create({
      name: record.name,
      code: record.code,
      is_active: true,
      deleted_at: null,
    });
    tracker.recordCreated(record.name);
  }

  return tracker.finish();
}

// ============================================================================
// 9. Job Roles Seeder
// ============================================================================
export async function seedJobRoles(): Promise<SeedSummary> {
  const records: JobRoleRecord[] = [
    { name: "Software Developer", slug: "software-developer" },
    { name: "Network Admin", slug: "network-admin" },
  ];

  console.log(`\n[9/11] Seeding Job Roles (${records.length} records)...`);
  const tracker = new EntitySeederTracker("Job Role", records.length);

  for (const record of records) {
    const existing = await JobRoleMaster.findOne({ slug: record.slug });

    if (existing) {
      if (existing.deleted_at) {
        existing.deleted_at = null;
        existing.is_active = true;
        existing.name = record.name;
        await existing.save();
        tracker.recordRestored(record.name);
      } else {
        const changes: string[] = [];
        if (existing.name !== record.name) {
          existing.name = record.name;
          changes.push(`name -> '${record.name}'`);
        }
        if (!existing.is_active) {
          existing.is_active = true;
          changes.push("is_active -> true");
        }

        if (changes.length > 0) {
          await existing.save();
          tracker.recordReconciled(record.name, changes);
        } else {
          tracker.recordPreserved(record.name);
        }
      }
      continue;
    }

    await JobRoleMaster.create({
      name: record.name,
      slug: record.slug,
      is_active: true,
      deleted_at: null,
    });
    tracker.recordCreated(record.name);
  }

  return tracker.finish();
}

// ============================================================================
// 10. IT Skills Seeder
// ============================================================================
export async function seedSkills(): Promise<SeedSummary> {
  const records: SkillRecord[] = [
    { name: "C", slug: "c" },
    { name: "C++", slug: "cpp" },
    { name: "Java", slug: "java" },
    { name: "Python", slug: "python" },
    { name: "JavaScript", slug: "javascript" },
    { name: "TypeScript", slug: "typescript" },
    { name: "PHP", slug: "php" },
    { name: "HTML", slug: "html" },
    { name: "CSS", slug: "css" },
    { name: "React.js", slug: "react-js" },
    { name: "Next.js", slug: "next-js" },
    { name: "Node.js", slug: "node-js" },
    { name: "Express.js", slug: "express-js" },
    { name: "MySQL", slug: "mysql" },
    { name: "PostgreSQL", slug: "postgresql" },
    { name: "MongoDB", slug: "mongodb" },
    { name: "SQL", slug: "sql" },
    { name: "TCP/IP", slug: "tcp-ip" },
    { name: "DNS", slug: "dns" },
    { name: "Linux", slug: "linux" },
    { name: "Network Administration", slug: "network-administration" },
    { name: "AWS", slug: "aws" },
    { name: "Azure", slug: "azure" },
    { name: "Docker", slug: "docker" },
    { name: "Git", slug: "git" },
    { name: "GitHub", slug: "github" },
    { name: "Cybersecurity", slug: "cybersecurity" },
    { name: "Data Structures", slug: "data-structures" },
    { name: "Algorithms", slug: "algorithms" },
  ];

  console.log(`\n[10/11] Seeding IT Skills (${records.length} records)...`);
  const tracker = new EntitySeederTracker("Skill", records.length);

  for (const record of records) {
    const existingBySlug = await Skill.findOne({ slug: record.slug });
    const existingByName = await Skill.findOne({ name: record.name });

    if (
      existingBySlug &&
      existingByName &&
      String(existingBySlug._id) !== String(existingByName._id)
    ) {
      throw new Error(
        `Skill data conflict for '${record.name}': slug '${record.slug}' and name match different database records. Resolve the duplicate manually before seeding.`,
      );
    }

    const existing = existingBySlug ?? existingByName;

    if (existing) {
      if (existing.deleted_at) {
        existing.deleted_at = null;
        existing.is_active = true;
        existing.name = record.name;
        await existing.save();
        tracker.recordRestored(record.name);
      } else {
        const changes: string[] = [];
        if (existing.name !== record.name) {
          existing.name = record.name;
          changes.push(`name -> '${record.name}'`);
        }
        if (!existing.is_active) {
          existing.is_active = true;
          changes.push("is_active -> true");
        }

        if (changes.length > 0) {
          await existing.save();
          tracker.recordReconciled(record.name, changes);
        } else {
          tracker.recordPreserved(record.name);
        }
      }
      continue;
    }

    await Skill.create({
      name: record.name,
      slug: record.slug,
      is_active: true,
      deleted_at: null,
    });
    tracker.recordCreated(record.name);
  }

  return tracker.finish();
}

// ============================================================================
// 11. IT Certifications Seeder
// ============================================================================
export async function seedCertifications(): Promise<SeedSummary> {
  const records: CertificationRecord[] = [
    { name: "CCNA", issuing_authority: "Cisco" },
    { name: "AWS Certified Cloud Practitioner", issuing_authority: "Amazon Web Services" },
    { name: "O Level", issuing_authority: "NIELIT" },
    { name: "CCC", issuing_authority: "NIELIT" },
    { name: "Microsoft Azure Fundamentals", issuing_authority: "Microsoft" },
    { name: "CompTIA Security+", issuing_authority: "CompTIA" },
    { name: "Google IT Support Professional Certificate", issuing_authority: "Google" },
    { name: "Red Hat Certified System Administrator (RHCSA)", issuing_authority: "Red Hat" },
    { name: "Oracle Java Certification", issuing_authority: "Oracle" },
    { name: "ITIL 4 Foundation", issuing_authority: "PeopleCert" },
  ];

  console.log(`\n[11/11] Seeding IT Certifications (${records.length} records)...`);
  const tracker = new EntitySeederTracker("Certification", records.length);

  for (const record of records) {
    const existing = await Certification.findOne({ name: record.name });

    if (existing) {
      if (existing.deleted_at) {
        existing.deleted_at = null;
        existing.is_active = true;
        existing.issuing_authority = record.issuing_authority;
        await existing.save();
        tracker.recordRestored(record.name);
      } else {
        const changes: string[] = [];
        if (existing.issuing_authority !== record.issuing_authority) {
          existing.issuing_authority = record.issuing_authority;
          changes.push(`issuing_authority -> '${record.issuing_authority}'`);
        }
        if (!existing.is_active) {
          existing.is_active = true;
          changes.push("is_active -> true");
        }

        if (changes.length > 0) {
          await existing.save();
          tracker.recordReconciled(record.name, changes);
        } else {
          tracker.recordPreserved(record.name);
        }
      }
      continue;
    }

    await Certification.create({
      name: record.name,
      issuing_authority: record.issuing_authority,
      is_active: true,
      deleted_at: null,
    });
    tracker.recordCreated(record.name);
  }

  return tracker.finish();
}

// ============================================================================
// Main Seeder Orchestrator
// ============================================================================

/**
 * Prints a clean formatted summary table of all seed operations.
 */
function printExecutionSummary(summaries: SeedSummary[]): void {
  const line = "=".repeat(88);
  const divider = "-".repeat(88);

  console.log(`\n${line}`);
  console.log("                           MASTER DATA SEEDING SUMMARY");
  console.log(line);
  console.log(
    ` ${"Entity".padEnd(30)} ${"Total".padStart(8)} ${"Created".padStart(10)} ${"Restored".padStart(10)} ${"Reconciled".padStart(12)} ${"Preserved".padStart(11)}`,
  );
  console.log(divider);

  let totalRecords = 0;
  let totalCreated = 0;
  let totalRestored = 0;
  let totalReconciled = 0;
  let totalPreserved = 0;

  for (const s of summaries) {
    totalRecords += s.total;
    totalCreated += s.created;
    totalRestored += s.restored;
    totalReconciled += s.reconciled;
    totalPreserved += s.preserved;

    console.log(
      ` ${s.entity.padEnd(30)} ${String(s.total).padStart(8)} ${String(s.created).padStart(10)} ${String(s.restored).padStart(10)} ${String(s.reconciled).padStart(12)} ${String(s.preserved).padStart(11)}`,
    );
  }

  console.log(divider);
  console.log(
    ` ${"TOTAL".padEnd(30)} ${String(totalRecords).padStart(8)} ${String(totalCreated).padStart(10)} ${String(totalRestored).padStart(10)} ${String(totalReconciled).padStart(12)} ${String(totalPreserved).padStart(11)}`,
  );
  console.log(`${line}\n`);
}

/**
 * Runs the full master data seeder following strict dependency order and idempotency constraints.
 */
export async function runMasterDataSeeder(): Promise<SeedSummary[]> {
  const startTime = Date.now();
  console.log("================================================================================");
  console.log("                 STARTING JOB SETU MASTER DATA SEEDER");
  console.log("================================================================================");

  const summaries: SeedSummary[] = [];

  try {
    // Step 1: Register and verify all 45 Mongoose models (already loaded via top-level imports)
    const registeredModelCount = mongoose.modelNames().length;
    if (registeredModelCount !== 45) {
      throw new Error(`Expected exactly 45 registered Mongoose models, found ${registeredModelCount}.`);
    }
    console.log(`[Step 1] Verified all ${registeredModelCount} registered Mongoose models.`);

    // Step 2: Connect to MongoDB and initialize schema-defined indexes
    console.log("[Step 2] Connecting to MongoDB and verifying schema-defined indexes...");
    await connectDatabase();

    // Step 3: Seed Organisation Types
    summaries.push(await seedOrganisationTypes());

    // Step 4: Seed Indian States and Union Territories (MUST precede organisations and cities)
    summaries.push(await seedStates());

    // Step 5: Seed Gujarat Government Organisations (Depends on OrgTypes and State: Gujarat)
    summaries.push(await seedGujaratOrganisations());

    // Step 6: Seed Qualification Levels
    summaries.push(await seedQualificationLevels());

    // Step 7: Seed Degrees (Depends on Qualification Levels)
    summaries.push(await seedDegrees());

    // Step 8: Seed Specialisations
    summaries.push(await seedSpecialisations());

    // Step 9: Seed Gujarat Cities (Depends on State: Gujarat)
    summaries.push(await seedGujaratCities());

    // Step 10: Seed Candidate Categories
    summaries.push(await seedCategories());

    // Step 11: Seed Job Roles
    summaries.push(await seedJobRoles());

    // Step 12: Seed IT Skills
    summaries.push(await seedSkills());

    // Step 13: Seed IT Certifications
    summaries.push(await seedCertifications());

    const durationSeconds = ((Date.now() - startTime) / 1000).toFixed(2);
    console.log(`\nAll seeder stages completed successfully in ${durationSeconds}s.`);
    printExecutionSummary(summaries);

    return summaries;
  } catch (error: unknown) {
    console.error(
      "\n[FATAL ERROR] Master data seeding stopped. Any earlier completed writes remain in MongoDB; no automatic rollback is performed. The seeder is designed to be safely rerun after the issue is resolved.",
      error,
    );
    throw error;
  } finally {
    if (mongoose.connection.readyState !== 0) {
      console.log("Closing MongoDB database connection...");
      await mongoose.disconnect();
      console.log("MongoDB database connection closed safely.");
    }
  }
}

// ============================================================================
// Direct Execution Handler
// ============================================================================

const isMainScript =
  process.argv[1] &&
  (process.argv[1].endsWith("master-data.seeder.ts") ||
    process.argv[1].endsWith("master-data.seeder.js"));

if (isMainScript) {
  runMasterDataSeeder().catch((error: unknown) => {
    console.error("Master data seeder execution failed:", error);
    process.exitCode = 1;
  });
}
