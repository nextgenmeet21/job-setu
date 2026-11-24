# JOB SETU — New Cluster Collection Mapping Audit (READ-ONLY)

> **Document Status:** Comprehensive Audit Report  
> **Target Database Name:** `jobsetu`  
> **Audit Mode:** Strictly READ-ONLY  
> **MongoDB Operations:** 0 Writes / 0 Index Mutations / 0 Migrations / 0 Seed Operations  
> **Source Code Status:** Unmodified  
> **Environment Status:** `.env` Unmodified  
> **Old Cluster Status:** Untouched & Preserved  
> **Infrastructure Exclusions:** Redis Excluded  

---

## Executive Summary

This read-only audit inspects all 45 registered Mongoose models in the JOB SETU API codebase (`apps/api/src/models/`) to determine the exact MongoDB collection names they will bind to on the new MongoDB Atlas cluster.

### Key Audit Findings

1. **Explicit Collection Specification (100% Coverage):**  
   Every single one of the **45 Mongoose models** specifies an explicit `{ collection: "..." }` schema option. None of the models rely at runtime on Mongoose's default automatic pluralization.
2. **1-to-1 Logical Entity to Collection Mapping:**  
   There are exactly **45 models** mapping to **45 unique, distinct collection names**. There are zero shared collections, zero duplicate targets, and zero unmapped models.
3. **Mongoose Auto-Pluralization Drift (26 / 45 Diverge):**  
   If the explicit `{ collection: "..." }` option were ever omitted, **26 out of 45 models** would diverge and create unintended collections (e.g. `CandidateProfile` would become `candidateprofiles` instead of `candidate_profiles`; `JobRoleMaster` would become `jobrolemasters` instead of `job_roles`; `JobRoleLink` would become `jobrolelinks` instead of `job_role`).
4. **Primary Collision Risk (`job_roles` vs `job_role`):**  
   - Master Lookup Collection: `job_roles` (Model: `JobRoleMaster`)
   - Job Association / Pivot Collection: `job_role` (Model: `JobRoleLink`)  
   These two collections differ only by a trailing `s`. This introduces a high risk of developer confusion, typo errors in direct database queries, and query mistakes during aggregations.
5. **Collection Naming Inconsistencies:**  
   - **Job Pivots are Singular:** `job_certification`, `job_degree`, `job_domicile_state`, `job_role`, `job_specialisation`, `job_state` (following Laravel SQL pivot naming convention from PRD Section 11).
   - **Candidate Pivots are Plural:** `candidate_certifications`, `candidate_skills`, `candidate_preferences` (pluralized snake_case).
   - **Audit Log is Singular:** `activity_log` (singular, vs plural admin collections like `admins`, `pages`, `settings`).
   - **Rate Limit Lacks Underscore:** `ratelimits` (compound word without underscore, whereas all other multi-word collections use snake_case like `email_otps`, `saved_jobs`).
6. **Critical Target Database Configuration Risk (`jobsetu` vs `test`):**  
   Inspection of `apps/api/.env` reveals that the `MONGODB_URI` connection string does not specify a database name path before query parameters (`...mongodb.net/?compressors=zlib`). **Without explicitly specifying `/jobsetu` in the connection string or `dbName: "jobsetu"` in `mongoose.connect()`, MongoDB Atlas will default to initializing all 45 collections inside the `test` database.**

---

## 1. Master Collection Mapping Inventory (All 45 Models)

The following table lists every Mongoose model, its source file, its registered Mongoose model name, the exact collection name it binds to, Mongoose's auto-pluralization fallback, whether it matches auto-pluralization, and the number of schema-defined indexes.

| # | Mongoose Model Name | Exported Identifier | Schema Collection Name (Actual) | Auto-Pluralization Fallback | Matches Auto? | Index Count | Model File Path |
|:---:|:---|:---|:---|:---|:---:|:---:|:---|
| 1 | `ActivityLog` | `ActivityLog` | `activity_log` | `activitylogs` | **NO** | 2 | `apps/api/src/models/activity-log.model.ts` |
| 2 | `AdPlacement` | `AdPlacement` | `ad_placements` | `adplacements` | **NO** | 1 | `apps/api/src/models/ad-placement.model.ts` |
| 3 | `Admin` | `Admin` | `admins` | `admins` | **YES** | 1 | `apps/api/src/models/admin.model.ts` |
| 4 | `Broadcast` | `Broadcast` | `broadcasts` | `broadcasts` | **YES** | 1 | `apps/api/src/models/broadcast.model.ts` |
| 5 | `CandidateCertification` | `CandidateCertification` | `candidate_certifications` | `candidatecertifications` | **NO** | 1 | `apps/api/src/models/candidate-certification.model.ts` |
| 6 | `CandidateEducation` | `CandidateEducation` | `candidate_educations` | `candidateeducations` | **NO** | 1 | `apps/api/src/models/candidate-education.model.ts` |
| 7 | `CandidateExperience` | `CandidateExperience` | `candidate_experiences` | `candidateexperiences` | **NO** | 1 | `apps/api/src/models/candidate-experience.model.ts` |
| 8 | `CandidatePreference` | `CandidatePreference` | `candidate_preferences` | `candidatepreferences` | **NO** | 1 | `apps/api/src/models/candidate-preference.model.ts` |
| 9 | `CandidateProfile` | `CandidateProfile` | `candidate_profiles` | `candidateprofiles` | **NO** | 1 | `apps/api/src/models/candidate-profile.model.ts` |
| 10 | `CandidateSkill` | `CandidateSkill` | `candidate_skills` | `candidateskills` | **NO** | 1 | `apps/api/src/models/candidate-skill.model.ts` |
| 11 | `Category` | `Category` | `categories` | `categories` | **YES** | 1 | `apps/api/src/models/category.model.ts` |
| 12 | `CategoryRelaxation` | `CategoryRelaxation` | `category_relaxations` | `categoryrelaxations` | **NO** | 1 | `apps/api/src/models/category-relaxation.model.ts` |
| 13 | `Certification` | `Certification` | `certifications` | `certifications` | **YES** | 1 | `apps/api/src/models/certification.model.ts` |
| 14 | `City` | `City` | `cities` | `cities` | **YES** | 1 | `apps/api/src/models/city.model.ts` |
| 15 | `CsvImport` | `CsvImport` | `csv_imports` | `csvimports` | **NO** | 1 | `apps/api/src/models/csv-import.model.ts` |
| 16 | `Degree` | `Degree` | `degrees` | `degrees` | **YES** | 2 | `apps/api/src/models/degree.model.ts` |
| 17 | `Device` | `Device` | `devices` | `devices` | **YES** | 2 | `apps/api/src/models/device.model.ts` |
| 18 | `EmailOtp` | `EmailOtp` | `email_otps` | `emailotps` | **NO** | 2 | `apps/api/src/models/email-otp.model.ts` |
| 19 | `Job` | `Job` | `jobs` | `jobs` | **YES** | 6 | `apps/api/src/models/job.model.ts` |
| 20 | `JobAgeRelaxation` | `JobAgeRelaxation` | `job_age_relaxations` | `jobagerelaxations` | **NO** | 1 | `apps/api/src/models/job-age-relaxation.model.ts` |
| 21 | `JobCertification` | `JobCertification` | `job_certification` | `jobcertifications` | **NO** | 1 | `apps/api/src/models/job-certification.model.ts` |
| 22 | `JobDegree` | `JobDegree` | `job_degree` | `jobdegrees` | **NO** | 1 | `apps/api/src/models/job-degree.model.ts` |
| 23 | `JobDomicileState` | `JobDomicileState` | `job_domicile_state` | `jobdomicilestates` | **NO** | 1 | `apps/api/src/models/job-domicile-state.model.ts` |
| 24 | `JobMatch` | `JobMatch` | `job_matches` | `jobmatches` | **NO** | 1 | `apps/api/src/models/job-match.model.ts` |
| 25 | `JobPost` | `JobPost` | `job_posts` | `jobposts` | **NO** | 1 | `apps/api/src/models/job-post.model.ts` |
| 26 | `JobRoleLink` | `JobRoleLink` | `job_role` | `jobrolelinks` | **NO** | 1 | `apps/api/src/models/job-role.model.ts` |
| 27 | `JobRoleMaster` | `JobRoleMaster` | `job_roles` | `jobrolemasters` | **NO** | 1 | `apps/api/src/models/job-role-master.model.ts` |
| 28 | `JobSpecialisation` | `JobSpecialisation` | `job_specialisation` | `jobspecialisations` | **NO** | 1 | `apps/api/src/models/job-specialisation.model.ts` |
| 29 | `JobState` | `JobState` | `job_state` | `jobstates` | **NO** | 1 | `apps/api/src/models/job-state.model.ts` |
| 30 | `Notification` | `Notification` | `notifications` | `notifications` | **YES** | 2 | `apps/api/src/models/notification.model.ts` |
| 31 | `NotificationSetting` | `NotificationSetting` | `notification_settings` | `notificationsettings` | **NO** | 1 | `apps/api/src/models/notification-setting.model.ts` |
| 32 | `Organisation` | `Organisation` | `organisations` | `organisations` | **YES** | 1 | `apps/api/src/models/organisation.model.ts` |
| 33 | `OrganisationType` | `OrganisationType` | `organisation_types` | `organisationtypes` | **NO** | 1 | `apps/api/src/models/organisation-type.model.ts` |
| 34 | `Page` | `Page` | `pages` | `pages` | **YES** | 1 | `apps/api/src/models/page.model.ts` |
| 35 | `QualificationLevel` | `QualificationLevel` | `qualification_levels` | `qualificationlevels` | **NO** | 1 | `apps/api/src/models/qualification-level.model.ts` |
| 36 | `RateLimit` | `RateLimit` | `ratelimits` | `ratelimits` | **YES** | 2 | `apps/api/src/models/rate-limit.model.ts` |
| 37 | `Resume` | `Resume` | `resumes` | `resumes` | **YES** | 1 | `apps/api/src/models/resume.model.ts` |
| 38 | `SavedJob` | `SavedJob` | `saved_jobs` | `savedjobs` | **NO** | 1 | `apps/api/src/models/saved-job.model.ts` |
| 39 | `Session` | `Session` | `sessions` | `sessions` | **YES** | 3 | `apps/api/src/models/session.model.ts` |
| 40 | `Setting` | `Setting` | `settings` | `settings` | **YES** | 1 | `apps/api/src/models/setting.model.ts` |
| 41 | `Skill` | `Skill` | `skills` | `skills` | **YES** | 1 | `apps/api/src/models/skill.model.ts` |
| 42 | `SocialAccount` | `SocialAccount` | `social_accounts` | `socialaccounts` | **NO** | 2 | `apps/api/src/models/social-account.model.ts` |
| 43 | `Specialisation` | `Specialisation` | `specialisations` | `specialisations` | **YES** | 1 | `apps/api/src/models/specialisation.model.ts` |
| 44 | `State` | `State` | `states` | `states` | **YES** | 2 | `apps/api/src/models/state.model.ts` |
| 45 | `User` | `User` | `users` | `users` | **YES** | 2 | `apps/api/src/models/user.model.ts` |

---

## 2. Functional Domain Breakdown

### Domain 1: Candidate Identity, Authentication & Sessions (4 Collections)
| Collection Name | Model Name | Primary Purpose | Key Unique Index |
|:---|:---|:---|:---|
| `users` | `User` | Core candidate user identity | `{ email: 1 }` (unique, soft-delete aware) |
| `email_otps` | `EmailOtp` | OTP codes & dispatch quotas | `{ email: 1 }` (unique), `{ expires_at: 1 }` (TTL) |
| `sessions` | `Session` | Candidate JWT/bearer sessions | `{ token_hash: 1 }` (unique), `{ expires_at: 1 }` (TTL) |
| `social_accounts` | `SocialAccount` | Google / Apple federated IDs | `{ provider: 1, provider_user_id: 1 }` (unique) |

### Domain 2: Candidate Profile, Education & Experience (7 Collections)
| Collection Name | Model Name | Primary Purpose | Key Unique Index |
|:---|:---|:---|:---|
| `candidate_profiles` | `CandidateProfile` | Extended candidate demographics | `{ user_id: 1 }` (unique) |
| `candidate_educations` | `CandidateEducation` | Candidate educational degrees | `{ user_id: 1 }` |
| `candidate_experiences` | `CandidateExperience` | Past work history | `{ user_id: 1 }` |
| `candidate_skills` | `CandidateSkill` | Candidate skill junction | `{ user_id: 1, skill_id: 1 }` (unique) |
| `candidate_certifications` | `CandidateCertification`| Candidate certificate junction | `{ user_id: 1, certification_id: 1 }` (unique) |
| `candidate_preferences` | `CandidatePreference` | Job alert & category preferences| `{ user_id: 1 }` (unique) |
| `resumes` | `Resume` | Uploaded resume metadata | `{ user_id: 1 }` (unique) |

### Domain 3: Jobs, Vacancies & Matches (4 Collections)
| Collection Name | Model Name | Primary Purpose | Key Unique Index |
|:---|:---|:---|:---|
| `jobs` | `Job` | Government job notifications | `{ slug: 1 }` (unique), Text search index |
| `job_posts` | `JobPost` | Post breakdown & category vacancies| `{ job_id: 1, post_name: 1 }` (unique) |
| `job_matches` | `JobMatch` | Precomputed user-job match score| `{ user_id: 1, job_id: 1 }` (unique) |
| `saved_jobs` | `SavedJob` | Bookmarked job postings | `{ user_id: 1, job_id: 1 }` (unique) |

### Domain 4: Relational Job Pivot Collections (6 Collections)
*Note: In compliance with PRD Section 11, these use singular snake_case.*
| Collection Name | Model Name | Primary Purpose | Compound Unique Index |
|:---|:---|:---|:---|
| `job_degree` | `JobDegree` | Links `Job` to `Degree` | `{ job_id: 1, degree_id: 1 }` |
| `job_specialisation` | `JobSpecialisation` | Links `Job` to `Specialisation` | `{ job_id: 1, specialisation_id: 1 }` |
| `job_state` | `JobState` | Job posting geographic location | `{ job_id: 1, state_id: 1 }` |
| `job_domicile_state` | `JobDomicileState` | Eligibility domicile requirement| `{ job_id: 1, state_id: 1 }` |
| `job_role` | `JobRoleLink` | Links `Job` to `JobRoleMaster` | `{ job_id: 1, job_role_id: 1 }` |
| `job_certification` | `JobCertification` | Links `Job` to `Certification` | `{ job_id: 1, certification_id: 1 }` |

### Domain 5: Master Lookups & Taxonomies (13 Collections)
| Collection Name | Model Name | Primary Purpose | Key Unique Index |
|:---|:---|:---|:---|
| `states` | `State` | Indian states & union territories| `{ slug: 1 }`, `{ name: 1 }` |
| `cities` | `City` | Cities within states | `{ state_id: 1, name: 1 }` |
| `organisation_types` | `OrganisationType` | PSU, Central, State, Autonomous | `{ slug: 1 }` |
| `organisations` | `Organisation` | Hiring government bodies | `{ slug: 1 }` |
| `qualification_levels`| `QualificationLevel` | 10th, 12th, Diploma, Graduate | `{ name: 1 }` |
| `degrees` | `Degree` | B.Tech, MCA, BCA, B.Sc, etc. | `{ slug: 1 }`, `{ name: 1 }` |
| `specialisations` | `Specialisation` | CS, IT, ECE, Mechanical, etc. | `{ name: 1, degree_id: 1 }` |
| `job_roles` | `JobRoleMaster` | Standard IT job roles | `{ slug: 1 }` |
| `skills` | `Skill` | Technical and soft skills | `{ slug: 1 }` |
| `certifications` | `Certification` | Recognized IT certifications | `{ name: 1 }` |
| `categories` | `Category` | General, OBC, SC, ST, EWS, PwBD | `{ code: 1 }` |
| `category_relaxations`| `CategoryRelaxation`| Standard age relaxation by category| `{ category_id: 1 }` |
| `job_age_relaxations` | `JobAgeRelaxation` | Per-job age relaxation override | `{ job_id: 1, category_id: 1 }` |

### Domain 6: Notifications & Devices (3 Collections)
| Collection Name | Model Name | Primary Purpose | Key Unique Index |
|:---|:---|:---|:---|
| `devices` | `Device` | Registered mobile/push devices | `{ fcm_token: 1 }` |
| `notifications` | `Notification` | In-app user notifications | `{ user_id: 1, createdAt: -1 }` |
| `notification_settings`| `NotificationSetting`| Push and email preferences | `{ user_id: 1, type: 1 }` |

### Domain 7: Administration, Content & Infrastructure (8 Collections)
| Collection Name | Model Name | Primary Purpose | Key Unique Index |
|:---|:---|:---|:---|
| `admins` | `Admin` | Admin panel operators | `{ email: 1 }` |
| `activity_log` | `ActivityLog` | Audit log of administrative actions| `{ admin_id: 1, createdAt: -1 }` |
| `broadcasts` | `Broadcast` | Platform-wide announcements | `{ status: 1, createdAt: -1 }` |
| `csv_imports` | `CsvImport` | Batch job notification imports | `{ status: 1, createdAt: -1 }` |
| `pages` | `Page` | CMS static pages (Privacy, Terms)| `{ slug: 1 }` |
| `settings` | `Setting` | Global key-value config | `{ key: 1 }` |
| `ad_placements` | `AdPlacement` | Ad unit configuration | `{ platform: 1, placement: 1 }` |
| `ratelimits` | `RateLimit` | API rate limiting & reservations | `{ key: 1 }`, `{ expires_at: 1 }` (TTL) |

---

## 3. Analysis of Mongoose Automatic Pluralization & Drift Risks

Mongoose includes a built-in pluralization utility (`mongoose.pluralize()`). When a model is registered without an explicit collection name:
`mongoose.model("ModelName", schema)`
Mongoose computes the collection name by converting `ModelName` to lowercase and applying english plural rules.

### Audit Findings
- **19 Models match Mongoose's pluralizer:**
  All single-word PascalCase models happen to match: `Admin` → `admins`, `Category` → `categories`, `City` → `cities`, `Degree` → `degrees`, `Job` → `jobs`, `User` → `users`, `Session` → `sessions`, etc. Additionally, `RateLimit` auto-pluralizes to `ratelimits`.
- **26 Models diverge from Mongoose's pluralizer:**
  Mongoose's pluralizer **does not inject underscores** for multi-word PascalCase model names.
  - `CandidateProfile` → auto-pluralizes to `candidateprofiles` (diverges from `candidate_profiles`).
  - `EmailOtp` → auto-pluralizes to `emailotps` (diverges from `email_otps`).
  - `JobPost` → auto-pluralizes to `jobposts` (diverges from `job_posts`).
  - `JobRoleMaster` → auto-pluralizes to `jobrolemasters` (diverges from `job_roles`).
  - `JobRoleLink` → auto-pluralizes to `jobrolelinks` (diverges from `job_role`).
  - Pivot models (`JobDegree`, `JobState`, etc.) → auto-pluralize to plural forms (`jobdegrees`, `jobstates`), whereas PRD specifies singular pivot names (`job_degree`, `job_state`).
  - `ActivityLog` → auto-pluralizes to `activitylogs` (diverges from `activity_log`).

> **Architectural Guardrail:** Because all 45 models currently specify `{ collection: "..." }` in their schema definitions, Mongoose's auto-pluralizer is bypassed. However, if any future developer creates a model without `{ collection: "..." }`, it will silently generate an un-underscored collection and cause database fragmentation.

---

## 4. Naming Inconsistencies & Collision Risks

### Risk 1: `job_roles` (Master Lookup) vs `job_role` (Job Pivot)
- **Master Collection:** `job_roles` (holds master taxonomy like "Frontend Developer", "DevOps Engineer").
- **Pivot Collection:** `job_role` (holds many-to-many associations between a `job_id` and a `job_role_id`).
- **Hazard:** These two collections differ by only a single trailing character (`s`).
- **Risk Scenario:**
  - A developer writing an aggregation pipeline or lookup might write `$lookup: { from: "job_roles", ... }` when they intended to query the pivot table `job_role`.
  - Manual database queries in MongoDB Compass or Atlas Data Explorer can easily lead to querying or modifying the wrong collection.
- **PRD Origin:** PRD Section 11 explicitly specifies `job_roles` as a master table and `job_role` as a job pivot table.

### Risk 2: `ratelimits` vs Snake_Case Convention
- In the current schema, 44 collections follow snake_case naming (`email_otps`, `saved_jobs`, `candidate_profiles`, `ad_placements`, etc.).
- The collection for `RateLimit` is explicitly configured as `ratelimits` (no underscore).
- **Hazard:** Any script or query expecting standard snake_case (`rate_limits`) would target a non-existent collection or create a duplicate collection.

### Risk 3: Pivot Table Pluralization Duality
- **Job Pivots are Singular:** `job_degree`, `job_specialisation`, `job_state`, `job_domicile_state`, `job_role`, `job_certification`.
- **Candidate Pivots are Plural:** `candidate_skills`, `candidate_certifications`, `candidate_preferences`.
- **Junction Tables are Plural:** `saved_jobs`, `job_matches`, `category_relaxations`, `job_age_relaxations`.
- **Root Cause:** In Laravel Eloquent (the original PRD template), standard pivot tables between two singular entities use singular names (e.g. `job_role`), while custom junction tables are often named as plural resources.

### Risk 4: `activity_log` Singular vs Admin Plural Collections
- All admin module collections are pluralized: `admins`, `broadcasts`, `csv_imports`, `pages`, `settings`, `ad_placements`.
- Only `activity_log` is singular (following Spatie Laravel activitylog convention from PRD Section 11).

### Risk 5: Missing Database Name in `MONGODB_URI` (`test` Database Fallback)
- In `apps/api/.env`, the connection URI is configured as:
  `mongodb+srv://<user>:<password>@job-setu.0kkkky5.mongodb.net/?compressors=zlib`
- Notice that the path does **not** specify `/jobsetu` before `?compressors=zlib`.
- **Critical Risk:** When connecting without a database name in the connection string, the MongoDB Node.js driver defaults to the database named **`test`**.
- If any script or the API runs against this connection string as-is, all 45 collections will be created under `test` instead of the required `jobsetu` database.

---

## 5. Recommended Canonical Naming Conventions

### Canonical Standard: Lowercase Snake_Case Plural (`snake_case_plural`)
For MongoDB collections, the industry standard is lowercase snake_case plural.

The table below contrasts the **Current Working Name (PRD-Strict)** with the **Recommended Canonical Name**:

| Model Name | Current Working Collection Name (PRD-Strict) | Recommended Canonical Name | Notes / Justification |
|:---|:---|:---|:---|
| `JobRoleMaster` | `job_roles` | `job_roles` | Master taxonomy of IT roles |
| `JobRoleLink` | `job_role` | `job_role_links` (or `job_roles_pivot`) | **Eliminates single-letter collision with `job_roles`** |
| `JobCertification` | `job_certification` | `job_certifications` | Normalizes pivot to plural |
| `JobDegree` | `job_degree` | `job_degrees` | Normalizes pivot to plural |
| `JobDomicileState` | `job_domicile_state` | `job_domicile_states` | Normalizes pivot to plural |
| `JobSpecialisation` | `job_specialisation` | `job_specialisations` | Normalizes pivot to plural |
| `JobState` | `job_state` | `job_states` | Normalizes pivot to plural |
| `ActivityLog` | `activity_log` | `activity_logs` | Normalizes admin log to plural |
| `RateLimit` | `ratelimits` | `rate_limits` | Adds missing underscore |
| *All 36 other models* | *Already match snake_case plural* | *Same as current* | Fully standard |

### PRD Compliance vs Pure Architecture Recommendation
- **Current Recommendation (Safe & PRD-Strict):** Maintain the current 45 collection names as defined. They strictly adhere to PRD Section 11 and require zero code modifications, ensuring zero risk of breaking existing tests or repositories.
- **Future Normalization Option:** If renaming is desired during a major refactor, rename `job_role` → `job_role_links` and `ratelimits` → `rate_limits`.

---

## 6. One-to-One Logical Entity Mapping Verification

A formal programmatic verification of `mongoose.models` was conducted:

$$\text{Total Mongoose Models} = 45$$
$$\text{Total Unique Collections} = 45$$
$$\text{Mapping Cardinality} = 1:1$$

```
Every model maps to exactly one distinct collection.
Duplicate collections detected: 0
Orphaned models detected: 0
Shared collection collisions: 0
```

Each logical domain entity corresponds to exactly one dedicated collection.

---

## 7. Repository References & Model Imports Verification

### Repository Layer Audit (`apps/api/src/repositories/`)
- `user.repository.ts` → Imports `User` → Targets `users` collection.
- `session.repository.ts` → Imports `Session` → Targets `sessions` collection.
- `email-otp.repository.ts` → Imports `EmailOtp` → Targets `email_otps` collection.
- `candidate-profile.repository.ts` → Imports `CandidateProfile` → Targets `candidate_profiles` collection.
- `social-account.repository.ts` → Imports `SocialAccount` → Targets `social_accounts` collection.

### Middleware & Tooling Audit
- `rate-limit.middleware.ts` → Imports `RateLimit` → Targets `ratelimits` collection.
- `master-data.seeder.ts` → Explicitly imports master models (`OrganisationType`, `State`, `Organisation`, `QualificationLevel`, `Degree`, `Specialisation`, `City`, `Category`, `JobRoleMaster`, `Skill`, `Certification`).
- `manage-indexes.ts` → Dynamically loads `apps/api/src/models/index.ts` and inspects `mongoose.modelNames()`, ensuring all 45 collections and their indexes are managed uniformly.

### Raw Collection Query Audit
- **Grep check:** Zero occurrences of raw string collection calls (e.g. `db.collection("users")` or `mongoose.connection.collection("...")`) were found in application logic.
- All database interactions are strictly routed through compiled Mongoose Model abstractions, ensuring full schema protection and index compliance.

---

## 8. Safe Database Initialization Order

When creating collections, applying indexes, or seeding master data on the new `jobsetu` cluster, collections must be initialized in a safe, dependency-ordered topological sequence:

```mermaid
flowchart TD
    subgraph Level 0: Master Lookups & Infrastructure
        L0_1[states, cities, organisation_types, qualification_levels]
        L0_2[categories, skills, certifications, job_roles]
        L0_3[admins, settings, pages, ad_placements, broadcasts, csv_imports, ratelimits]
    end

    subgraph Level 1: Primary Core Entities
        L1_1[users]
        L1_2[email_otps]
        L1_3[organisations]
        L1_4[category_relaxations, activity_log, degrees]
    end

    subgraph Level 2: Secondary Entities & Profiles
        L2_1[candidate_profiles, candidate_educations, candidate_experiences]
        L2_2[candidate_skills, candidate_certifications, candidate_preferences]
        L2_3[resumes, sessions, social_accounts, devices, notifications, notification_settings]
        L2_4[specialisations, jobs]
    end

    subgraph Level 3: Job Pivots & Junctions
        L3_1[job_posts, job_matches, saved_jobs, job_age_relaxations]
        L3_2[job_degree, job_specialisation, job_state, job_domicile_state, job_role, job_certification]
    end

    Level 0 --> Level 1
    Level 1 --> Level 2
    Level 2 --> Level 3
```

### Topological Execution Sequence

#### Tier 1 — Master Lookups & Standalone Infrastructure (14 Collections)
Initialize first because they have zero foreign dependencies:
1. `states`
2. `organisation_types`
3. `qualification_levels`
4. `categories`
5. `skills`
6. `certifications`
7. `job_roles` (`JobRoleMaster`)
8. `settings`
9. `pages`
10. `ad_placements`
11. `csv_imports`
12. `broadcasts`
13. `admins`
14. `ratelimits`

#### Tier 2 — Primary Root Entities (7 Collections)
Initialize second; depend only on Tier 1 lookups:
15. `users` (Core candidate entity)
16. `email_otps` (Auth verification)
17. `organisations` (Depends on `organisation_types`, `states`)
18. `cities` (Depends on `states`)
19. `degrees` (Depends on `qualification_levels`)
20. `category_relaxations` (Depends on `categories`)
21. `activity_log` (Depends on `admins`)

#### Tier 3 — Secondary Entities, User Sub-documents & Job Records (14 Collections)
Initialize third; depend on `users`, `organisations`, or primary lookups:
22. `candidate_profiles` (Depends on `users`, `states`, `cities`, `categories`)
23. `candidate_educations` (Depends on `users`, `degrees`)
24. `candidate_experiences` (Depends on `users`)
25. `candidate_skills` (Depends on `users`, `skills`)
26. `candidate_certifications` (Depends on `users`, `certifications`)
27. `candidate_preferences` (Depends on `users`, `states`, `organisation_types`, `job_roles`)
28. `resumes` (Depends on `users`)
29. `sessions` (Depends on `users`)
30. `social_accounts` (Depends on `users`)
31. `devices` (Depends on `users`)
32. `notifications` (Depends on `users`)
33. `notification_settings` (Depends on `users`)
34. `specialisations` (Depends on `degrees`)
35. `jobs` (Depends on `organisations`)

#### Tier 4 — Job Post Breakdown, Relational Pivots & User-Job Junctions (10 Collections)
Initialize last; depend on `jobs` and related entities:
36. `job_posts` (Depends on `jobs`)
37. `job_degree` (Pivot: `jobs` + `degrees`)
38. `job_specialisation` (Pivot: `jobs` + `specialisations`)
39. `job_state` (Pivot: `jobs` + `states`)
40. `job_domicile_state` (Pivot: `jobs` + `states`)
41. `job_role` (Pivot: `jobs` + `job_roles`)
42. `job_certification` (Pivot: `jobs` + `certifications`)
43. `job_age_relaxations` (Depends on `jobs` + `categories`)
44. `job_matches` (Depends on `users` + `jobs`)
45. `saved_jobs` (Depends on `users` + `jobs`)

---

## 9. Required Actions & Pre-Flight Checklist

Before performing any database initialization or index operations on the new cluster, the following configuration items must be verified:

- [ ] **Specify Target Database in `MONGODB_URI`:**  
  Update `apps/api/.env` from:  
  `mongodb+srv://<user>:<password>@job-setu.0kkkky5.mongodb.net/?compressors=zlib`  
  to:  
  `mongodb+srv://<user>:<password>@job-setu.0kkkky5.mongodb.net/jobsetu?compressors=zlib`  
  *(Ensures collections are initialized in `jobsetu` and prevents default creation in `test`)*.
- [ ] **Verify Safe Connection Target:**  
  Run index inspection in dry-run mode to verify connected database name:  
  `pnpm --filter @job-setu/api exec tsx src/database/scripts/manage-indexes.ts --inspect`  
  Ensure target database output displays `jobsetu`.
- [ ] **Do Not Modify Existing Models:**  
  Keep all 45 `{ collection: "..." }` declarations intact. All existing repository queries, tests, and seeders depend on these exact collection names.
- [ ] **Maintain Strict Security:**  
  Never expose Atlas credentials in logs, documentation, or public error responses.

---

## 10. Audit Verification Statement

This audit was conducted strictly in **READ-ONLY** mode:
- **0** database writes were executed.
- **0** indexes were created or dropped.
- **0** seeder or migration scripts were triggered.
- **0** source code files were modified.
- **0** environment configuration files (`.env`) were modified.
- **0** Git stage, commit, or push operations were performed.
- The previous database cluster remains completely untouched.
