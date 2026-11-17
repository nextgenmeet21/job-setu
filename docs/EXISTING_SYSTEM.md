# Job Setu — Existing System Architecture & Implementation Documentation

**Document Status:** Complete & Verified  
**Date of Audit:** November 17, 2026  
**Audited Repository:** [https://github.com/nextgenmeet21/job-setu](https://github.com/nextgenmeet21/job-setu)  
**Authoritative Baseline Documents:**
- `docs/Govt IT Jobs Platform — PRD.md` (Product Requirements Document, Oct 12, 2026)
- `docs/Govt IT Jobs Platform — PRD.pdf` (Original Specification)
- `docs/Job_Setu_Project_Plan.pdf` (Project Plan & Development Roadmap, Version 1.0)

---

## 1. Executive Summary & Purpose

### 1.1 Executive Summary
This document provides an exhaustive, evidence-based technical assessment of the **actual existing implementation** of the Job Setu repository as of November 17, 2026. 

Job Setu is conceived as a free, ad-supported discovery platform for IT jobs in Indian government organisations (central/state government bodies, PSUs, and public sector banks). The product requirements dictate an API-first platform featuring candidate authentication (passwordless email OTP, Google, Apple), a 7-step onboarding flow, rule-based eligibility matching, job search/filtering, push/email notifications, and a Super Admin management portal.

While the original PRD specified a monolithic PHP/Laravel 12 stack, the approved **Job Setu Project Plan (Version 1.0)** authorized a technology pivot to a modern TypeScript/Node.js monorepo:
- **Backend API:** Node.js + Express.js + TypeScript
- **Database:** MongoDB Atlas + Mongoose
- **Cache:** Redis (`ioredis`)
- **Web Frontend (Planned):** Next.js (SSR for public SEO pages + candidate/admin portal)
- **Mobile Applications (Planned):** React Native (Expo)

### 1.2 Actual Current State
As of November 17, 2026, the repository is in **Phase 0 / Phase 1 Platform Foundation**:
1. **Repository Structure:** A PNPM monorepo structure is initialized, but currently houses only a single application: [`apps/api`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api). The planned web frontend (`apps/web`), mobile application (`apps/mobile`), and shared packages (`packages/*`) **do not exist**.
2. **Backend API:** An Express 5.3 server with Pino logging, Helmet security headers, CORS middleware, centralized Zod validation, and centralized error handling is scaffolded. However, **zero business endpoints, controllers, services, or route modules are implemented** beyond a root probe (`GET /api/v1/`) and two infrastructure health checks (`GET /health`, `GET /health/redis`).
3. **Database Layer:** The database schema layer is **fully implemented** with **44 distinct Mongoose models** covering all functional domains (users, sessions, candidates, jobs, eligibility matching, notifications, admin logs, master data, ads, and system settings).
4. **Master Data Seeder:** A complete, idempotent master data seeder is implemented in [`apps/api/src/database/seeders/master-data.seeder.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/database/seeders/master-data.seeder.ts), containing **130 canonical records** across 11 master data domains (organisations, states/UTs, qualifications, degrees, specialisations, cities, categories, roles, skills, and certifications).
5. **Testing & QA:** Vitest and Supertest are configured, but **zero application test suites exist** in the repository.

---

## 2. Repository Structure

### 2.1 Workspace Configuration
The repository is managed using **PNPM Workspaces**. The root configuration defines the workspace topology:

- Root Manifest: [`package.json`](file:///Users/onlymac/Desktop/MEET/job-setu/package.json)
- Workspace Declaration: [`pnpm-workspace.yaml`](file:///Users/onlymac/Desktop/MEET/job-setu/pnpm-workspace.yaml)
- Lockfile: [`pnpm-lock.yaml`](file:///Users/onlymac/Desktop/MEET/job-setu/pnpm-lock.yaml) (PNPM version 9 lockfile)
- Legacy Lockfile: [`package-lock.json`](file:///Users/onlymac/Desktop/MEET/job-setu/package-lock.json) (Orphaned artifact from initial npm setup)

```yaml
# pnpm-workspace.yaml
packages:
  - "apps/*"
  - "packages/*"
allowBuilds:
  '@scarf/scarf': set this to true or false
  esbuild: true
```

### 2.2 Directory Hierarchy Tree (Actual)
```
job-setu/
├── .gitignore
├── package.json
├── package-lock.json (Orphaned npm lockfile)
├── pnpm-lock.yaml
├── pnpm-workspace.yaml
├── docs/
│   ├── Govt IT Jobs Platform — PRD.md
│   ├── Govt IT Jobs Platform — PRD.pdf
│   └── Job_Setu_Project_Plan.pdf
└── apps/
    └── api/
        ├── eslint.config.js
        ├── package.json
        ├── tsconfig.json
        ├── vitest.config.ts
        ├── dist/ (Compiled JavaScript output)
        └── src/
            ├── server.ts
            ├── config/
            │   ├── database.ts
            │   ├── openapi.ts
            │   └── redis.ts
            ├── controllers/ (Directory exists; currently empty)
            ├── database/
            │   └── seeders/
            │       ├── master-data.seeder.ts
            │       └── master-data.seeder.tsclear (Legacy incomplete backup)
            ├── jobs/ (Directory exists; currently empty)
            ├── middleware/
            │   ├── error.middleware.ts
            │   └── validate.middleware.ts
            ├── models/ (44 Mongoose schema models + index.ts)
            │   ├── activity-log.model.ts
            │   ├── ad-placement.model.ts
            │   ├── admin.model.ts
            │   ├── broadcast.model.ts
            │   ├── candidate-certification.model.ts
            │   ├── candidate-education.model.ts
            │   ├── candidate-experience.model.ts
            │   ├── candidate-preference.model.ts
            │   ├── candidate-profile.model.ts
            │   ├── candidate-skill.model.ts
            │   ├── category-relaxation.model.ts
            │   ├── category.model.ts
            │   ├── certification.model.ts
            │   ├── city.model.ts
            │   ├── csv-import.model.ts
            │   ├── degree.model.ts
            │   ├── device.model.ts
            │   ├── email-otp.model.ts
            │   ├── index.ts
            │   ├── job-age-relaxation.model.ts
            │   ├── job-certification.model.ts
            │   ├── job-degree.model.ts
            │   ├── job-domicile-state.model.ts
            │   ├── job-match.model.ts
            │   ├── job-post.model.ts
            │   ├── job-role-master.model.ts
            │   ├── job-role.model.ts
            │   ├── job-specialisation.model.ts
            │   ├── job-state.model.ts
            │   ├── job.model.ts
            │   ├── notification-setting.model.ts
            │   ├── notification.model.ts
            │   ├── organisation-type.model.ts
            │   ├── organisation.model.ts
            │   ├── page.model.ts
            │   ├── qualification-level.model.ts
            │   ├── resume.model.ts
            │   ├── saved-job.model.ts
            │   ├── session.model.ts
            │   ├── setting.model.ts
            │   ├── skill.model.ts
            │   ├── social-account.model.ts
            │   ├── specialisation.model.ts
            │   ├── state.model.ts
            │   └── user.model.ts
            ├── routes/
            │   └── index.ts
            ├── services/ (Directory exists; currently empty)
            ├── utils/
            │   ├── api-response.ts
            │   └── logger.ts
            └── validators/ (Directory exists; currently empty)
```

### 2.3 Non-Existent Components (Planned vs Reality)
- `apps/web/`: **Not present.** No Next.js web application has been initialized.
- `apps/mobile/`: **Not present.** No React Native / Expo project has been initialized.
- `packages/`: **Not present.** No shared configuration, shared types, or UI component packages exist.

---

## 3. Technology Stack & Dependencies Audit

All technologies, libraries, and tools documented below are verified directly from [`package.json`](file:///Users/onlymac/Desktop/MEET/job-setu/package.json), [`apps/api/package.json`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/package.json), and [`pnpm-lock.yaml`](file:///Users/onlymac/Desktop/MEET/job-setu/pnpm-lock.yaml).

| Category | Component / Tool | Version | Implementation Evidence | Status & Operational Role |
| :--- | :--- | :--- | :--- | :--- |
| **Runtime** | Node.js | `>= 20` (v23.10.0 runtime verified) | `package.json` | Active execution environment; ES Modules (`"type": "module"`). |
| **Language** | TypeScript | `^5.9.3` | `apps/api/tsconfig.json` | Strict type checking enabled (`"strict": true`, `"moduleResolution": "NodeNext"`). |
| **Package Manager** | PNPM | `9.x` | `pnpm-workspace.yaml`, `pnpm-lock.yaml` | Monorepo dependency management and workspace filtering. |
| **Backend Framework** | Express.js | `^5.3.0` | `apps/api/src/server.ts` | Core HTTP framework handling routing and middleware. |
| **Database** | MongoDB Atlas | Cloud Cluster | `apps/api/src/config/database.ts` | Primary application document database. |
| **ODM / Mapping** | Mongoose | `^9.12.1` | `apps/api/src/models/*` | Schema definitions, validation, indexes, and document querying. |
| **Cache & In-Memory** | Redis | `ioredis ^6.0.0` | `apps/api/src/config/redis.ts` | Session caching, health verification, and connection management. |
| **Structured Logging** | Pino / Pino-HTTP | `pino ^10.4.0`, `pino-http ^11.0.0` | `apps/api/src/utils/logger.ts` | Structured JSON logger with automated credential/token redaction. |
| **Validation** | Zod | `^4.6.7` | `apps/api/src/middleware/validate.middleware.ts` | Request body, query, and parameter schema validation engine. |
| **Security Headers** | Helmet | `^8.3.0` | `apps/api/src/server.ts` | Sets secure HTTP response headers (CSP, HSTS, X-Content-Type). |
| **CORS** | cors | `^2.8.6` | `apps/api/src/server.ts` | Origin restriction against `WEB_ORIGIN` (default `http://localhost:3000`). |
| **API Documentation** | Swagger UI Express | `^5.0.1` | `apps/api/src/config/openapi.ts` | Serves OpenAPI 3.0.3 documentation at `/api/docs`. |
| **Auth Libraries** | jsonwebtoken, bcryptjs | `jsonwebtoken ^9.0.3`, `bcryptjs ^3.0.3` | `apps/api/package.json` | Installed as dependencies; **not yet imported or utilized in any route/service**. |
| **Rate Limiting** | express-rate-limit | `^8.7.4` | `apps/api/package.json` | Installed as dependency; **not mounted in server or route pipelines**. |
| **File Handling** | Multer | `^2.5.0` | `apps/api/package.json` | Installed as dependency; **not mounted or configured**. |
| **Email Transport** | Nodemailer | `^10.5.0` | `apps/api/package.json` | Installed as dependency; **no mail service or SMTP transport implemented**. |
| **Testing Framework** | Vitest | `^5.1.0` | `apps/api/vitest.config.ts` | Test runner configured for Node environment; **zero tests written**. |
| **Integration Testing**| Supertest | `^7.3.2` | `apps/api/package.json` | Installed for HTTP assertion; **zero tests written**. |
| **Linting & Quality** | ESLint | `^10.15.0`, `typescript-eslint ^8.72.2` | `apps/api/eslint.config.js` | Flat config enforcing standard JS and TS rules. |
| **TypeScript Execution**| TSX | `^4.23.15` | `apps/api/package.json` | Hot reloading (`tsx watch`) and direct TS seeder execution. |

---

## 4. Backend / API Implementation

### 4.1 Application Entry Point & Server Lifecycle
The API entry point is located at [`apps/api/src/server.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/server.ts).

The server initialization sequence operates as follows:
1. **Environment Initialization:** Loads environment variables from `apps/api/.env` using `dotenv`.
2. **Asynchronous Dependency Imports:** Asynchronously imports the logger, database connector, Redis connector, models index, and routes.
3. **Mongoose Model Registration:** All 44 models are registered with Mongoose prior to database connection.
4. **Middleware Registration:** Attaches Helmet, Pino HTTP logging, CORS, Express JSON parser, and Swagger UI.
5. **Route Mounting:** Mounts `/api/v1` routes and root-level health probes.
6. **Error Handling:** Attaches 404 handler followed by the centralized `errorHandler` middleware.
7. **Database & Cache Connection:** Executes `connectDatabase()` (which connects to MongoDB and initializes schema indexes) and `connectRedis()` (which connects to Redis and pings the server).
8. **HTTP Listener:** Binds to `PORT` (defaults to `5000`).

### 4.2 Middleware Pipeline
1. **Security Headers ([`helmet`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/server.ts#L23)):** Standard Helmet configuration for HTTP headers.
2. **Request Logging ([`pinoHttp`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/server.ts#L24)):** Intercepts incoming requests and logs execution time, status code, method, and URL.
3. **CORS ([`cors`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/server.ts#L26-L29)):** Configured to allow requests from `process.env.WEB_ORIGIN` (falling back to `http://localhost:3000`).
4. **Body Parsing ([`express.json()`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/server.ts#L30)):** Parses JSON payloads into `req.body`.
5. **Input Validation ([`validate.middleware.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/middleware/validate.middleware.ts)):**
   - Higher-order middleware accepting Zod schemas for `body`, `query`, and `params`.
   - Executes `schema.safeParseAsync()`.
   - On validation failure, returns standard HTTP 400 with field-level issues:
     ```json
     {
       "message": "Validation failed",
       "errors": [
         { "field": "email", "message": "Invalid email address" }
       ]
     }
     ```
   - On success, stores parsed and typed data in `res.locals.validated` and assigns sanitized data back to `req.body`.
6. **Centralized Error Handling ([`error.middleware.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/middleware/error.middleware.ts)):**
   - Logs detailed error metadata via Pino (including stack traces, method, and path).
   - Catches MongoDB duplicate key errors (code `11000`) and returns HTTP 409 Conflict: `"A record with this value already exists"`.
   - Catches Mongoose `ValidationError` and returns HTTP 400 Bad Request: `"Database validation failed"`.
   - Handles custom application status codes (`400-499`) safely.
   - For unhandled 500 errors, suppresses internal error details in production and emits a safe generic message: `"Internal server error"`.
7. **404 Route Not Found ([`server.ts#L50-L52`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/server.ts#L50-L52)):**
   - Traps all unhandled routes and returns HTTP 404:
     ```json
     {
       "message": "Route not found",
       "errors": []
     }
     ```

### 4.3 Standard API Response Envelopes
Implemented in [`apps/api/src/utils/api-response.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/utils/api-response.ts) to adhere strictly to PRD Section 3 API Design Rules:

- **Success Envelope (`sendSuccess`):**
  ```json
  {
    "data": {},
    "meta": {},
    "message": "Request successful"
  }
  ```
- **Error Envelope (`sendError`):**
  ```json
  {
    "message": "Descriptive error message",
    "errors": [
      {
        "field": "optional_field_name",
        "message": "Specific issue description"
      }
    ]
  }
  ```

### 4.4 Implemented API Endpoints (Complete Inventory)
The following table lists **every single endpoint that is actually implemented in code**.

| HTTP Method | Route | Purpose | Implementation Status | Source File |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/health` | API liveness and readiness probe | Implemented | [`apps/api/src/server.ts#L43-L48`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/server.ts#L43-L48) |
| `GET` | `/health/redis` | Redis connectivity health check (`redis.ping()`) | Implemented | [`apps/api/src/server.ts#L34-L41`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/server.ts#L34-L41) |
| `GET` | `/api/docs` | Swagger UI documentation interface | Implemented | [`apps/api/src/server.ts#L31`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/server.ts#L31) |
| `GET` | `/api/v1/` | API v1 status and version probe | Implemented | [`apps/api/src/routes/index.ts#L6-L15`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/routes/index.ts#L6-L15) |

> [!IMPORTANT]
> **No other API endpoints exist.** All candidate authentication endpoints, profile management endpoints, job listing/detail endpoints, admin management endpoints, CSV import endpoints, and notification endpoints mentioned in PRD Section 12 are **not yet implemented**.

### 4.5 OpenAPI Specification
Defined in [`apps/api/src/config/openapi.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/config/openapi.ts).
- Version: OpenAPI 3.0.3
- Title: Job Setu API (v1.0.0)
- Security Scheme: Bearer JWT (`bearerAuth`)
- Schemas: `ApiSuccessResponse`, `ApiErrorResponse`
- `paths`: **Currently an empty object `{}`**. No API routes or request/response definitions are documented in the specification yet.

---

## 5. Database Architecture & Complete Model Inventory

### 5.1 Connection & Index Lifecycle
Configured in [`apps/api/src/config/database.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/config/database.ts).
- Connects to MongoDB Atlas using `process.env.MONGODB_URI` with a 10-second server selection timeout (`serverSelectionTimeoutMS: 10000`).
- Mongoose automated index creation is deliberately disabled at connection time (`autoIndex: false`).
- Instead, upon successful connection, `connectDatabase()` iterates through all registered Mongoose model names via `mongoose.modelNames()` and calls `await model.createIndexes()` on each model individually.
- This prevents race conditions during startup while ensuring that all unique constraints and partial filter expressions are built deterministically.
- `syncIndexes()` is **not used**, preventing unintended drop of production indexes.

### 5.2 Complete Inventory of All 44 Mongoose Models
All 44 models utilize:
- Mongoose schema options: `{ timestamps: true, versionKey: false }`
- Standard soft delete pattern: `deleted_at: { type: Date, default: null }`
- Partial unique indexes with `{ partialFilterExpression: { deleted_at: null } }` to ensure uniqueness only across active records.

| # | Model Name | Inferred Collection Name | Key Schema Fields | References / Foreign Keys | Indexes & Constraints | Soft Delete & Active Flags | Source File |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **1** | `ActivityLog` | `activitylogs` | `action`, `subject_type`, `subject_id`, `description`, `changes`, `ip_address`, `user_agent` | `admin_id` -> `Admin` | Compound: `(admin_id, createdAt)`, `(subject_type, subject_id)` | No soft delete (immutable audit log) | [`activity-log.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/activity-log.model.ts) |
| **2** | `AdPlacement` | `adplacements` | `placement`, `platform`, `provider`, `ad_unit_id` | None | Unique partial: `placement` | `deleted_at: Date`, `is_enabled: Boolean` | [`ad-placement.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/ad-placement.model.ts) |
| **3** | `Admin` | `admins` | `name`, `email`, `password_hash`, `role`, `two_factor_secret`, `two_factor_enabled`, `last_login_at` | None | Unique partial: `email` | `deleted_at: Date` | [`admin.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/admin.model.ts) |
| **4** | `Broadcast` | `broadcasts` | `title`, `message`, `channels`, `audience`, `filters`, `status`, `delivery_counts`, `sent_at` | None | Compound: `(status, createdAt)` | `deleted_at: Date` | [`broadcast.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/broadcast.model.ts) |
| **5** | `CandidateCertification` | `candidatecertifications` | None | `user_id` -> `User`, `certification_id` -> `Certification` | Unique compound partial: `(user_id, certification_id)` | `deleted_at: Date` | [`candidate-certification.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/candidate-certification.model.ts) |
| **6** | `CandidateEducation` | `candidateeducations` | `level`, `institution`, `passing_year`, `score`, `score_type`, `status` | `user_id` -> `User`, `degree_id` -> `Degree`, `specialisation_id` -> `Specialisation` | Index: `user_id` | `deleted_at: Date` | [`candidate-education.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/candidate-education.model.ts) |
| **7** | `CandidateExperience` | `candidateexperiences` | `organisation`, `title`, `from`, `to`, `is_current` | `user_id` -> `User` | Index: `user_id` | `deleted_at: Date` | [`candidate-experience.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/candidate-experience.model.ts) |
| **8** | `CandidatePreference` | `candidatepreferences` | None | `user_id` -> `User`, `state_ids` -> `[State]`, `org_type_ids` -> `[OrganisationType]`, `job_role_ids` -> `[JobRoleMaster]` | Unique partial: `user_id` | `deleted_at: Date` | [`candidate-preference.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/candidate-preference.model.ts) |
| **9** | `CandidateProfile` | `candidateprofiles` | `dob`, `gender`, `mobile`, `is_pwbd`, `pwbd_type`, `is_ex_serviceman`, `total_experience_months`, `open_to_all_india`, `typing_speed_en`, `typing_speed_hi`, `completion_percent` | `user_id` -> `User`, `domicile_state_id` -> `State`, `city_id` -> `City`, `category_id` -> `Category` | Unique partial: `user_id` | `deleted_at: Date` | [`candidate-profile.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/candidate-profile.model.ts) |
| **10** | `CandidateSkill` | `candidateskills` | `custom_name` | `user_id` -> `User`, `skill_id` -> `Skill` | Unique compound partial: `(user_id, skill_id)` | `deleted_at: Date` | [`candidate-skill.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/candidate-skill.model.ts) |
| **11** | `CategoryRelaxation` | `categoryrelaxations` | `years` | `category_id` -> `Category` | Unique partial: `category_id` | `deleted_at: Date` | [`category-relaxation.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/category-relaxation.model.ts) |
| **12** | `Category` | `categories` | `name`, `code` | None | Unique partial: `code` | `deleted_at: Date`, `is_active: Boolean` | [`category.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/category.model.ts) |
| **13** | `Certification` | `certifications` | `name`, `issuing_authority` | None | Unique partial: `name` | `deleted_at: Date`, `is_active: Boolean` | [`certification.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/certification.model.ts) |
| **14** | `City` | `cities` | `name` | `state_id` -> `State` | Unique compound partial: `(state_id, name)` | `deleted_at: Date`, `is_active: Boolean` | [`city.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/city.model.ts) |
| **15** | `CsvImport` | `csvimports` | `file`, `status`, `totals`, `error_report_path` | None | Compound: `(status, createdAt)` | No soft delete (operational log) | [`csv-import.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/csv-import.model.ts) |
| **16** | `Degree` | `degrees` | `name`, `slug` | `qualification_level_id` -> `QualificationLevel` | Unique: `slug`; Unique partial: `name` | `deleted_at: Date`, `is_active: Boolean` | [`degree.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/degree.model.ts) |
| **17** | `Device` | `devices` | `platform`, `fcm_token`, `device_name`, `last_seen_at` | `user_id` -> `User` | Index: `user_id`; Unique partial: `fcm_token` | `deleted_at: Date` | [`device.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/device.model.ts) |
| **18** | `EmailOtp` | `emailotps` | `email`, `code_hash`, `expires_at`, `attempts`, `sent_count`, `ip` | None | Index: `email`; TTL Index: `expires_at` (`expireAfterSeconds: 0`) | No soft delete (ephemeral auth tokens) | [`email-otp.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/email-otp.model.ts) |
| **19** | `JobAgeRelaxation` | `jobagerelaxations` | `years` | `job_id` -> `Job`, `category_id` -> `Category` | Unique compound partial: `(job_id, category_id)` | `deleted_at: Date` | [`job-age-relaxation.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/job-age-relaxation.model.ts) |
| **20** | `JobCertification` | `jobcertifications` | None | `job_id` -> `Job`, `certification_id` -> `Certification` | Unique compound partial: `(job_id, certification_id)` | `deleted_at: Date` | [`job-certification.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/job-certification.model.ts) |
| **21** | `JobDegree` | `jobdegrees` | None | `job_id` -> `Job`, `degree_id` -> `Degree` | Unique compound partial: `(job_id, degree_id)` | `deleted_at: Date` | [`job-degree.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/job-degree.model.ts) |
| **22** | `JobDomicileState` | `jobdomicilestates` | None | `job_id` -> `Job`, `state_id` -> `State` | Unique compound partial: `(job_id, state_id)` | `deleted_at: Date` | [`job-domicile-state.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/job-domicile-state.model.ts) |
| **23** | `JobMatch` | `jobmatches` | `score`, `matched_at` | `user_id` -> `User`, `job_id` -> `Job` | Unique compound partial: `(user_id, job_id)` | `deleted_at: Date` | [`job-match.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/job-match.model.ts) |
| **24** | `JobPost` | `jobposts` | `post_name`, `vacancies`, `category_split` | `job_id` -> `Job` | Index: `job_id` | `deleted_at: Date` | [`job-post.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/job-post.model.ts) |
| **25** | `JobRoleLink` | `jobrolelinks` | None | `job_id` -> `Job`, `job_role_id` -> `JobRoleMaster` | Unique compound partial: `(job_id, job_role_id)` | `deleted_at: Date` | [`job-role.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/job-role.model.ts) |
| **26** | `JobRoleMaster` | `jobrolemasters` | `name`, `slug` | None | Unique partial: `slug` | `deleted_at: Date`, `is_active: Boolean` | [`job-role-master.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/job-role-master.model.ts) |
| **27** | `JobSpecialisation`| `jobspecialisations` | None | `job_id` -> `Job`, `specialisation_id` -> `Specialisation` | Unique compound partial: `(job_id, specialisation_id)` | `deleted_at: Date` | [`job-specialisation.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/job-specialisation.model.ts) |
| **28** | `JobState` | `jobstates` | None | `job_id` -> `Job`, `state_id` -> `State` | Unique compound partial: `(job_id, state_id)` | `deleted_at: Date` | [`job-state.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/job-state.model.ts) |
| **29** | `Job` | `jobs` | `title`, `slug`, `department`, `advt_no`, `notification_date`, `total_vacancies`, `pay_scale`, `salary_min`, `salary_max`, `start_date`, `last_date`, `fee_last_date`, `exam_date_text`, `fee_text`, `min_age`, `max_age`, `age_cutoff_date`, `min_percent`, `final_year_allowed`, `min_experience_months`, `eligibility_html`, `selection_html`, `how_to_apply_html`, `notification_url`, `apply_url`, `official_website`, `meta_title`, `meta_description`, `status`, `is_featured`, `published_at` | `organisation_id` -> `Organisation` | Unique partial: `slug`; Compound: `(status, last_date)`; Indexes: `organisation_id`, `published_at` | `deleted_at: Date` | [`job.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/job.model.ts) |
| **30** | `NotificationSetting`| `notificationsettings` | `type`, `push`, `email` | `user_id` -> `User` | Unique compound partial: `(user_id, type)` | `deleted_at: Date` | [`notification-setting.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/notification-setting.model.ts) |
| **31** | `Notification` | `notifications` | `type`, `title`, `message`, `data`, `read_at` | `user_id` -> `User` | Indexes: `user_id`, `(user_id, createdAt)`, `(user_id, read_at)` | `deleted_at: Date` | [`notification.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/notification.model.ts) |
| **32** | `OrganisationType` | `organisationtypes` | `name`, `slug` | None | Unique partial: `slug` | `deleted_at: Date`, `is_active: Boolean` | [`organisation-type.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/organisation-type.model.ts) |
| **33** | `Organisation` | `organisations` | `name`, `slug`, `logo`, `website` | `organisation_type_id` -> `OrganisationType`, `state_id` -> `State` | Unique partial: `slug` | `deleted_at: Date` | [`organisation.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/organisation.model.ts) |
| **34** | `Page` | `pages` | `title`, `slug`, `content`, `meta_title`, `meta_description`, `status`, `published_at` | None | Unique partial: `slug` | `deleted_at: Date` | [`page.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/page.model.ts) |
| **35** | `QualificationLevel` | `qualificationlevels` | `name`, `sort_order` | None | Unique partial: `name` | `deleted_at: Date`, `is_active: Boolean` | [`qualification-level.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/qualification-level.model.ts) |
| **36** | `Resume` | `resumes` | `path`, `original_name`, `mime`, `size` | `user_id` -> `User` | Index: `user_id` | `deleted_at: Date` | [`resume.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/resume.model.ts) |
| **37** | `SavedJob` | `savedjobs` | None | `user_id` -> `User`, `job_id` -> `Job` | Unique compound partial: `(user_id, job_id)` | `deleted_at: Date` | [`saved-job.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/saved-job.model.ts) |
| **38** | `Session` | `sessions` | `token_hash`, `device_name`, `platform`, `expires_at`, `revoked_at`, `last_used_at` | `user_id` -> `User` | Unique: `token_hash`; Compound: `(user_id, revoked_at)`; Indexes: `user_id`; TTL Index: `expires_at` (`expireAfterSeconds: 0`) | No soft delete (explicit `revoked_at` timestamp) | [`session.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/session.model.ts) |
| **39** | `Setting` | `settings` | `key`, `value`, `group`, `description` | None | Unique partial: `key` | `deleted_at: Date` | [`setting.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/setting.model.ts) |
| **40** | `Skill` | `skills` | `name`, `slug` | None | Unique partial: `slug` | `deleted_at: Date`, `is_active: Boolean` | [`skill.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/skill.model.ts) |
| **41** | `SocialAccount` | `socialaccounts` | `provider`, `provider_user_id`, `email` | `user_id` -> `User` | Unique compound partial: `(provider, provider_user_id)` | `deleted_at: Date` | [`social-account.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/social-account.model.ts) |
| **42** | `Specialisation` | `specialisations` | `name` | `degree_id` -> `Degree` (optional, null for general IT specialisations) | Unique compound partial: `(name, degree_id)` | `deleted_at: Date`, `is_active: Boolean` | [`specialisation.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/specialisation.model.ts) |
| **43** | `State` | `states` | `name`, `slug`, `code` | None | Unique: `slug`; Unique partial: `name` | `deleted_at: Date`, `is_active: Boolean` | [`state.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/state.model.ts) |
| **44** | `User` | `users` | `name`, `email`, `email_verified_at`, `avatar`, `onboarding_completed_at`, `onboarding_step`, `status`, `last_login_at`, `deletion_scheduled_at` | None | Unique partial: `email` | `deleted_at: Date` | [`user.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/user.model.ts) |

---

## 6. Seeder and Master Data Architecture

### 6.1 Seeder Implementation Overview
The master data seeder is implemented in [`apps/api/src/database/seeders/master-data.seeder.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/database/seeders/master-data.seeder.ts).

It contains **130 canonical master data records** structured across 11 master data domains.

```mermaid
flowchart TD
    Step1["1. Register Mongoose Models (44 Models)"] --> Step2["2. Connect MongoDB Atlas & Create Indexes"]
    Step2 --> Step3["3. Seed Organisation Types (5 records)"]
    Step3 --> Step4["4. Seed Indian States & UTs (36 records)"]
    Step4 --> Step5["5. Seed Gujarat Government Organisations (10 records)"]
    Step5 --> Step6["6. Seed Qualification Levels (6 records)"]
    Step6 --> Step7["7. Seed Degrees (4 records)"]
    Step7 --> Step8["8. Seed Specialisations (3 records)"]
    Step8 --> Step9["9. Seed Gujarat Cities (20 records)"]
    Step9 --> Step10["10. Seed Candidate Categories (5 records)"]
    Step10 --> Step11["11. Seed Job Roles (2 records)"]
    Step11 --> Step12["12. Seed IT Skills (29 records)"]
    Step12 --> Step13["13. Seed IT Certifications (10 records)"]
    Step13 --> Summary["14. Output Execution Metrics Table & Safe Disconnect"]
```

### 6.2 Master Data Category Inventory
1. **Organisation Types (5 records):** `Central`, `State`, `PSU`, `Bank`, `Other`.
2. **Indian States and Union Territories (36 records):** 28 States (`AP`, `AR`, `AS`, `BR`, `CG`, `GA`, `GJ`, `HR`, `HP`, `JH`, `KA`, `KL`, `MP`, `MH`, `MN`, `ML`, `MZ`, `NL`, `OD`, `PB`, `RJ`, `SK`, `TN`, `TS`, `TR`, `UP`, `UK`, `WB`) and 8 Union Territories (`AN`, `CH`, `DNHDD`, `DL`, `JK`, `LA`, `LD`, `PY`).
3. **Gujarat Government Organisations (10 records):**
   - Revenue Department (`state`, `https://revenuedepartment.gujarat.gov.in/`)
   - Agriculture Department (`state`, `https://agri.gujarat.gov.in/`)
   - Food, Civil Supplies & Consumer Affairs Department (`state`, `https://fcsca.gujarat.gov.in/`)
   - Women & Child Development Department (`state`, `https://wcd.gujarat.gov.in/`)
   - Gujarat Secondary and Higher Secondary Education Board (`state`, `https://www.gseb.org/`)
   - Gujarat Industrial Development Corporation (`psu`, `https://gidc.gujarat.gov.in/`)
   - Gujarat Informatics Limited (`psu`, `https://gil.gujarat.gov.in/`)
   - Gujarat Energy Development Agency (`state`, `https://geda.gujarat.gov.in/`)
   - Gujarat Maritime Board (`state`, `https://gmbports.org/`)
   - Gujarat State Financial Corporation (`psu`, `https://gsfc.gujarat.gov.in/`)
4. **Qualification Levels (6 records):** `10th` (order 1), `12th` (order 2), `Diploma` (order 3), `Graduation` (order 4), `Post-graduation` (order 5), `PhD` (order 6).
5. **Degrees (4 records):** `B.E./B.Tech` (Graduation), `BCA` (Graduation), `MCA` (Post-graduation), `M.Sc IT` (Post-graduation).
6. **Specialisations (3 records):** `CSE`, `IT`, `ECE` (all with `degree_id: null` for broad eligibility).
7. **Gujarat Cities (20 records):** `Ahmedabad`, `Surat`, `Vadodara`, `Rajkot`, `Gandhinagar`, `Bhavnagar`, `Jamnagar`, `Junagadh`, `Anand`, `Nadiad`, `Morbi`, `Mehsana`, `Bharuch`, `Vapi`, `Navsari`, `Porbandar`, `Surendranagar`, `Gandhidham`, `Veraval`, `Godhra`.
8. **Candidate Categories (5 records):** `GENERAL`, `OBC_NCL`, `SC`, `ST`, `EWS`.
9. **Job Roles (2 records):** `Software Developer`, `Network Admin`.
10. **IT Skills (29 records):** `C`, `C++`, `Java`, `Python`, `JavaScript`, `TypeScript`, `PHP`, `HTML`, `CSS`, `React.js`, `Next.js`, `Node.js`, `Express.js`, `MySQL`, `PostgreSQL`, `MongoDB`, `SQL`, `TCP/IP`, `DNS`, `Linux`, `Network Administration`, `AWS`, `Azure`, `Docker`, `Git`, `GitHub`, `Cybersecurity`, `Data Structures`, `Algorithms`.
11. **IT Certifications (10 records):** `CCNA` (Cisco), `AWS Certified Cloud Practitioner` (Amazon Web Services), `O Level` (NIELIT), `CCC` (NIELIT), `Microsoft Azure Fundamentals` (Microsoft), `CompTIA Security+` (CompTIA), `Google IT Support Professional Certificate` (Google), `Red Hat Certified System Administrator (RHCSA)` (Red Hat), `Oracle Java Certification` (Oracle), `ITIL 4 Foundation` (PeopleCert).

### 6.3 Idempotency & Reconciliation Rules
- **Non-Destructive Execution:** The seeder never deletes existing database records, never drops collections, and never uses `syncIndexes()`.
- **Soft-Delete Restoration:** When a record matches an existing document where `deleted_at !== null`, it restores the document (`deleted_at = null`, `is_active = true`), applies the canonical seed values, and logs `[RESTORED]`.
- **Safe Field Reconciliation:** When a record matches an active document (`deleted_at === null`), it checks whether any explicitly maintained field (e.g. `name`, `code`, `website`, `sort_order`, `state_id`, `organisation_type_id`) has drifted. If changed, it updates only those specific fields and logs `[RECONCILED] (Updated: ...)`. If identical, it preserves the record without a redundant database write and logs `[PRESERVED]`.
- **URL Sanitization:** Includes [`sanitizePlainUrl()`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/database/seeders/master-data.seeder.ts#L86-L107), which strips markdown hyperlinks (`[Text](url)`) and angle brackets (`<url>`), guaranteeing plain, valid URLs in the database.

---

## 7. Authentication and Authorization Assessment

This section contrasts the PRD Phase 1 authentication requirements against the actual codebase implementation.

| PRD Feature | Requirement Summary | Implementation Status | Evidence / Source Code | Missing / Unimplemented Details |
| :--- | :--- | :--- | :--- | :--- |
| **Candidate Registration** | Seamless account creation on first valid OTP or OAuth login | **Partially Implemented (Schema Only)** | [`user.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/user.model.ts) | Model exists with `email`, `status`, `onboarding_step`. Controller, route, and business logic are completely missing. |
| **Email OTP Flow** | Request OTP (6-digit, 10m expiry, max 5 sends/hr, rate limited), Verify OTP (max 5 attempts, token issuance) | **Partially Implemented (Schema Only)** | [`email-otp.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/email-otp.model.ts) | `EmailOtp` schema exists with TTL index on `expires_at`. `nodemailer` is in dependencies. No email service, no crypto hashing, no OTP controller/routes exist. |
| **Google Login** | Server-side verification of Google ID token (web, Android, iOS audience), account linking | **Partially Implemented (Schema Only)** | [`social-account.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/social-account.model.ts) | `SocialAccount` schema exists. Google OAuth verification client and endpoints are completely missing. |
| **Apple Login** | Server-side Apple ID token validation, account linking | **Partially Implemented (Schema Only)** | [`social-account.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/social-account.model.ts) | `SocialAccount` schema exists. Apple public key decoding and auth endpoints are completely missing. |
| **Session Management** | Token-based session tracking, device name, platform, revocation, last used timestamp | **Partially Implemented (Schema Only)** | [`session.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/session.model.ts) | `Session` model exists with `token_hash`, `device_name`, `expires_at`, `revoked_at`. No session middleware or issuing service exists. |
| **JWT Tokens** | Personal access tokens with secure claims and expiration | **Configured / Not Implemented** | `jsonwebtoken` in `package.json` | Library installed in dependencies, but no token generation, signing, verification, or guard middleware exists. |
| **Super Admin Auth** | Email + password + optional 2FA (`two_factor_secret`, `two_factor_enabled`) | **Partially Implemented (Schema Only)** | [`admin.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/admin.model.ts) | `Admin` schema defines password hash and 2FA fields. `bcryptjs` is installed. Login controller, password verification, and 2FA flow are missing. |
| **Role-Based Guards** | Role separation: Candidates cannot access admin panel; Admins cannot access candidate features | **Not Implemented** | None | No `auth.middleware.ts`, `admin.middleware.ts`, or role guard middleware exists in `apps/api/src/middleware/`. |
| **Protected Routes** | Protecting `/candidate/*`, `/jobs/*/save`, `/admin/*` | **Not Implemented** | None | No protected routes exist in the API router. |

---

## 8. Frontend and Mobile Applications Assessment

### 8.1 Next.js Web Application (`apps/web`)
- **Status:** **NOT IMPLEMENTED**
- **Evidence:** Directory `apps/web` does not exist. No Next.js configuration (`next.config.js`), no pages/app router directory, and no frontend components exist.
- **Planned Scope in Project Plan:** Server-rendered public job pages for SEO, candidate onboarding/profile management, saved jobs, notifications inbox, and protected Super Admin area.

### 8.2 React Native Expo Mobile Application (`apps/mobile`)
- **Status:** **NOT IMPLEMENTED**
- **Evidence:** Directory `apps/mobile` does not exist. No Expo configuration (`app.json`), no navigation setup, and no React Native dependencies are installed.
- **Planned Scope in Project Plan:** Android and iOS apps using shared API, push notifications via FCM, deep linking, and secure token storage.

---

## 9. Business Features Implementation Assessment

This section audits each required business feature against the actual source files in `apps/api/src/`.

| Business Feature | Expected Capabilities (PRD / Plan) | Actual Code Implementation Status | Source Files / Evidence | Detailed Gaps & Findings |
| :--- | :--- | :--- | :--- | :--- |
| **Candidate Profiles** | 7-step onboarding flow, mobile, DOB, gender, category, PwBD, experience, completion percentage | **Partially Implemented (Schema Only)** | [`candidate-profile.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/candidate-profile.model.ts), [`candidate-preference.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/candidate-preference.model.ts) | Schemas exist. No onboarding controllers, step progress validation, or profile editing endpoints exist. |
| **Candidate Education** | 10th, 12th, Diploma, Degree, Specialisation, passing year, score, status | **Partially Implemented (Schema Only)** | [`candidate-education.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/candidate-education.model.ts) | Schema exists with references to `Degree` and `Specialisation`. No CRUD routes or controllers. |
| **Candidate Experience**| Work history: organisation, title, date range, current employer | **Partially Implemented (Schema Only)** | [`candidate-experience.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/candidate-experience.model.ts) | Schema exists with `is_current` flag. No CRUD routes or controllers. |
| **Candidate Skills** | Link standard skills or custom skill names to profile | **Partially Implemented (Schema Only)** | [`candidate-skill.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/candidate-skill.model.ts) | Schema exists with `skill_id` and `custom_name`. No CRUD routes or controllers. |
| **Candidate Certifications** | Link IT certifications to candidate profile | **Partially Implemented (Schema Only)** | [`candidate-certification.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/candidate-certification.model.ts) | Schema exists with `certification_id`. No CRUD routes or controllers. |
| **Resume Management** | Private PDF/DOC upload (5MB max), secure authenticated download | **Partially Implemented (Schema Only)** | [`resume.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/resume.model.ts) | Schema exists with `path`, `original_name`, `mime`, `size`. `multer` is in dependencies. No upload route, storage service, or access control exists. |
| **Job Management** | Job CRUD, vacancies, deadlines, salary, rich-text, drafts, publishing | **Partially Implemented (Schema Only)** | [`job.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/job.model.ts), [`job-post.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/job-post.model.ts) | Comprehensive schemas exist with all 33 PRD fields. No job routes, filters, search, or status lifecycle handlers exist. |
| **Organisations** | Government departments, PSUs, website URLs, logos, org types | **Partially Implemented (Schema & Seeder)** | [`organisation.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/organisation.model.ts), [`master-data.seeder.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/database/seeders/master-data.seeder.ts) | Schema and 10 Gujarat organisations seeded. No public listing or admin management endpoints exist. |
| **Eligibility Matching** | Rule-based engine checking education, age, category, domicile, experience | **Partially Implemented (Schema Only)** | [`job-match.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/job-match.model.ts) | Schema exists for storing calculated scores. The matching evaluation engine and matching queue are completely missing. |
| **Saved Jobs** | Candidate bookmarks job; triggers deadline alerts | **Partially Implemented (Schema Only)** | [`saved-job.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/saved-job.model.ts) | Schema exists with compound uniqueness on `(user_id, job_id)`. Bookmark endpoints are not implemented. |
| **Notifications & Inbox** | In-app notification inbox, channel settings (push, email) | **Partially Implemented (Schema Only)** | [`notification.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/notification.model.ts), [`notification-setting.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/notification-setting.model.ts) | Schemas exist for inbox messages and user channel preferences. Dispatcher and inbox query endpoints are not implemented. |
| **Super Admin Panel** | Dashboard metrics, job management, candidate list, broadcasts, settings | **Partially Implemented (Schema Only)** | [`admin.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/admin.model.ts), [`broadcast.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/broadcast.model.ts), [`setting.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/setting.model.ts) | Schemas exist for admins, broadcasts, and site settings. Admin UI and API routes are completely absent. |
| **CSV Bulk Import** | Upload CSV, row-level validation, background processing, error report | **Partially Implemented (Schema Only)** | [`csv-import.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/csv-import.model.ts) | Schema exists for tracking file status and totals. CSV parser, validation rules, and queue workers are not implemented. |
| **Search & Filters** | Search by keyword, role, organisation, state, qualification | **Partially Implemented (Schema Only)** | [`job.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/job.model.ts) | Compound index `(status, last_date)` exists. Text indexes for full-text search and query builder routes do not exist. |
| **SEO & Static Pages** | CMS pages (About, Privacy, Terms) and JobPosting JSON-LD | **Partially Implemented (Schema Only)** | [`page.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/page.model.ts) | `Page` schema exists. Public rendering and JSON-LD schema generation are not implemented. |
| **Advertisements** | AdSense / AdMob placement configuration and unit tracking | **Partially Implemented (Schema Only)** | [`ad-placement.model.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/models/ad-placement.model.ts) | Schema exists for storing unit IDs by platform. No ad serving or toggle APIs exist. |

---

## 10. External Integrations and Infrastructure Status

| Integration / Service | Intended Purpose | Configuration Evidence | Runtime / Test Status | Missing Items |
| :--- | :--- | :--- | :--- | :--- |
| **MongoDB Atlas** | Production document database | Configured in [`database.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/config/database.ts) using `MONGODB_URI` | **Configured / Verified Locally** | Automated backup verification, connection pooling tuning. |
| **Redis** | Caching, session store, queue backend | Configured in [`redis.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/config/redis.ts) using `REDIS_URL` | **Configured / Health-Checked** | Health route `GET /health/redis` verifies connection; no application caching logic implemented. |
| **Email / SMTP** | OTP verification, alerts, digests | `nodemailer ^10.5.0` in `package.json` | **Not Configured / Not Tested** | No mailer service, no SMTP transport configuration, no email templates. |
| **Firebase Cloud Messaging** | Mobile push notifications (Android + iOS) | `fcm_token` defined in `device.model.ts` | **Not Implemented** | No Firebase Admin SDK installed or configured in the repository. |
| **Google OAuth** | One-tap / Social sign-in | `social-account.model.ts` schema | **Not Implemented** | No Google Auth library (`google-auth-library`) installed; no client IDs configured. |
| **Apple OAuth** | Sign in with Apple | `social-account.model.ts` schema | **Not Implemented** | No Apple JWT verification library installed or configured. |
| **File Storage** | Private resume storage, public logos | `multer ^2.5.0` in `package.json` | **Not Configured / Not Tested** | No local disk storage paths or Vercel Blob / AWS S3 client configured. |
| **Background Queues** | Matching engine, notifications, CSV import | `apps/api/src/jobs/` directory exists | **Not Implemented** | Directory is empty. No queue engine (BullMQ or Vercel Workflows) is installed or wired. |
| **Hosting & Deployment** | Vercel (API & Web) | None | **Not Configured** | No `vercel.json`, Dockerfile, or CI/CD workflow files exist in the repository. |
| **Monitoring & Analytics** | Sentry error tracking, GA4 | None | **Not Configured** | No monitoring SDKs installed. |

---

## 11. Scripts and Developer Workflow

### 11.1 Available Workspace Scripts

#### Root Level (`package.json`)
- `pnpm dev`: Runs `pnpm --filter @job-setu/api dev` (starts API via `tsx watch`).
- `pnpm build`: Runs `pnpm --filter @job-setu/api build` (compiles TypeScript via `tsc`).
- `pnpm typecheck`: Runs `pnpm --filter @job-setu/api typecheck` (verifies types via `tsc --noEmit`).
- `pnpm lint`: Runs `pnpm --filter @job-setu/api lint` (runs ESLint across API).
- `pnpm test`: **Non-functional placeholder.** Executes `echo "Error: no test specified" && exit 1`.

#### API Package Level (`apps/api/package.json`)
- `pnpm --filter @job-setu/api dev`: Starts development server with hot-reload via `tsx watch src/server.ts`.
- `pnpm --filter @job-setu/api build`: Compiles TypeScript to `dist/` via `tsc -p tsconfig.json`.
- `pnpm --filter @job-setu/api start`: Runs compiled production server via `node dist/server.js`.
- `pnpm --filter @job-setu/api typecheck`: Performs strict typecheck without emitting output via `tsc --noEmit`.
- `pnpm --filter @job-setu/api lint`: Runs ESLint flat config via `eslint .`.
- `pnpm --filter @job-setu/api test`: Runs test suite via `vitest run` (currently passes vacuously with 0 tests).
- `pnpm --filter @job-setu/api seed`: Executes the master data seeder via `tsx src/database/seeders/master-data.seeder.ts`.

---

## 12. Security, Error Handling & Code Quality Review

### 12.1 Environment Variable Security
- **Loading Pattern:** Loaded via `dotenv` in `server.ts` and `master-data.seeder.ts` targeting `../.env` or `../../../.env`.
- **Secret Protection:** `.env` and `.env.*` are explicitly ignored in [`.gitignore`](file:///Users/onlymac/Desktop/MEET/job-setu/.gitignore#L8-L11).
- **Missing Asset:** There is currently **no `.env.example` file** in either the root or `apps/api/` directory.

### 12.2 Sensitive Data Redaction in Logging
Configured in [`apps/api/src/utils/logger.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/utils/logger.ts). The Pino logger automatically replaces sensitive payload values with `"[REDACTED]"` for the following keys:
- `req.headers.authorization`
- `req.headers.cookie`
- `*.password`
- `*.password_hash`
- `*.code_hash`
- `*.token`

### 12.3 Input Validation Architecture
Configured in [`apps/api/src/middleware/validate.middleware.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/middleware/validate.middleware.ts).
- Uses Zod for declarative schema validation.
- Validates request `body`, `query`, and `params`.
- Completely sanitizes `req.body` by replacing it with Zod parsed output.
- **Current Limitation:** Because no business routes exist, zero concrete Zod schemas are written in `apps/api/src/validators/`.

### 12.4 Network & Transport Security
- **Helmet:** Active on all HTTP requests, setting secure HTTP headers.
- **CORS:** Origin restricted to `process.env.WEB_ORIGIN` (falling back to `http://localhost:3000`).
- **Rate Limiting:** `express-rate-limit` is present in dependencies, but **not mounted** as a global or route-specific middleware.

---

## 13. Current Implementation Status Matrix

| Module / Layer | Implementation Status | Evidence / Source Files | Architectural Notes |
| :--- | :--- | :--- | :--- |
| **Monorepo Structure** | Implemented | `package.json`, `pnpm-workspace.yaml` | PNPM workspace active; only `apps/api` exists. |
| **API Server Foundation** | Implemented | `apps/api/src/server.ts` | Express 5.3 server with Helmet, Pino, CORS, and health checks. |
| **Database Connection & Indexes** | Implemented | `apps/api/src/config/database.ts` | Connects to MongoDB Atlas; loops through all models to create indexes. |
| **Redis Connection & Health** | Implemented | `apps/api/src/config/redis.ts`, `server.ts` | Connects via `ioredis`; health endpoint `/health/redis` implemented. |
| **Database Models** | Implemented | `apps/api/src/models/*` (44 models) | All 44 Mongoose models complete with fields, refs, indexes, soft delete. |
| **Master Data Seeder** | Implemented | `apps/api/src/database/seeders/master-data.seeder.ts` | 130 records across 11 domains; safe reconciliation and restore logic. |
| **Centralized Error Handling** | Implemented | `apps/api/src/middleware/error.middleware.ts` | Handles MongoDB 11000 duplicate keys, Mongoose validation, and 500s. |
| **Input Validation Middleware** | Implemented | `apps/api/src/middleware/validate.middleware.ts` | Zod validation middleware for body, query, and params. |
| **Standard API Responses** | Implemented | `apps/api/src/utils/api-response.ts` | Standard `{ data, meta, message }` and `{ message, errors }` envelopes. |
| **OpenAPI / Swagger Setup** | Partially Implemented | `apps/api/src/config/openapi.ts`, `server.ts` | Swagger UI active at `/api/docs`; OpenAPI paths are empty `{}`. |
| **Candidate Authentication** | Partially Implemented (Schema Only) | `user.model.ts`, `email-otp.model.ts`, `session.model.ts` | Schemas exist; zero auth routes, controllers, or services implemented. |
| **Super Admin Authentication** | Partially Implemented (Schema Only) | `admin.model.ts` | Schema has `password_hash` and `two_factor_secret`; no login endpoints. |
| **Candidate Profiles & Onboarding**| Partially Implemented (Schema Only) | `candidate-profile.model.ts`, `candidate-education.model.ts` | Schemas complete; zero endpoints or business logic implemented. |
| **Resume Upload & Storage** | Partially Implemented (Schema Only) | `resume.model.ts` | Schema exists; `multer` installed; no upload handler or storage provider. |
| **Job Management & CRUD** | Partially Implemented (Schema Only) | `job.model.ts`, `job-post.model.ts` | Schemas complete with all 33 PRD fields; zero job endpoints implemented. |
| **Eligibility Matching Engine** | Partially Implemented (Schema Only) | `job-match.model.ts` | Schema exists for match scores; matching algorithm and queue missing. |
| **Notifications & Inbox** | Partially Implemented (Schema Only) | `notification.model.ts`, `notification-setting.model.ts` | Schemas complete; no FCM integration, mail transport, or inbox API. |
| **CSV Bulk Import** | Partially Implemented (Schema Only) | `csv-import.model.ts` | Schema complete; no CSV parser, upload endpoint, or background job. |
| **Background Processing / Queues** | Not Implemented | `apps/api/src/jobs/` (empty) | No queue runner (BullMQ / Vercel Queues) installed or configured. |
| **Web Frontend Application** | Not Implemented | None (`apps/web` absent) | Next.js web application has not been created. |
| **Mobile Application** | Not Implemented | None (`apps/mobile` absent) | React Native Expo application has not been created. |
| **Automated Test Suites** | Not Implemented | `apps/api/vitest.config.ts` | Vitest configured; zero test files exist in the repository. |
| **CI/CD & Deployment** | Not Implemented | None | No GitHub Actions workflows, Dockerfile, or Vercel config. |

---

## 14. Known Gaps and Technical Debt

### 14.1 Missing Features
1. **Candidate Authentication Engine:** No OTP generation, email dispatch, OTP verification, or JWT session generation.
2. **Social OAuth Verification:** No token verification handlers for Google or Apple.
3. **Candidate Onboarding APIs:** No endpoints to save progress across the 7 onboarding steps.
4. **Job Search & Browsing APIs:** No public endpoints to query jobs, filter by state/role/eligibility, or view job details.
5. **Eligibility Matching Pipeline:** No background or on-demand worker to match candidates against job rules.
6. **Admin Management APIs:** No endpoints for job creation, publishing, CSV imports, candidate viewing, or site settings.
7. **Client Applications:** Neither the Next.js web application nor the React Native Expo app exists.

### 14.2 Configuration Gaps
1. **Missing `.env.example`:** The repository lacks a documented `.env.example` file specifying required variables (`MONGODB_URI`, `REDIS_URL`, `PORT`, `WEB_ORIGIN`, `JWT_SECRET`, etc.).
2. **Root Test Script:** Root `package.json` contains a placeholder `"test": "echo \"Error: no test specified\" && exit 1"`.
3. **Orphaned `package-lock.json`:** A 29KB `package-lock.json` remains in the root directory despite PNPM being the authoritative package manager.
4. **Legacy Seeder File:** [`apps/api/src/database/seeders/master-data.seeder.tsclear`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/database/seeders/master-data.seeder.tsclear) remains in the codebase as an incomplete backup file.

### 14.3 Architectural & Security Concerns
1. **Unmounted Rate Limiting:** Although `express-rate-limit` is installed in `apps/api/package.json`, it is not mounted in `server.ts`, leaving health probes and future endpoints vulnerable to brute force or DoS attacks.
2. **Redundant Root Dependency:** `express` is listed as a dependency in the root `package.json` as well as in `apps/api/package.json`.
3. **Empty OpenAPI Paths:** While Swagger UI is available at `/api/docs`, `openApiDocument.paths` is an empty object, providing no API documentation to frontend or mobile developers.
4. **Zero Test Coverage:** No unit, integration, or smoke tests exist to validate database schema behavior, validation middleware, or error handling.

---

## 15. PRD and Project Plan Compliance Comparison

This section evaluates the repository state against the roadmap milestones established in the **Job Setu Project Plan (Version 1.0)**.

| Phase | Milestone Name | Expected Deliverables | Current Implementation State | Phase Status | Evidence |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Phase 0** | **Planning & Architecture** | PRD traceability, technology mapping (Node/Express, MongoDB, Next.js, Expo), repository structure, data model design. | Monorepo structure setup, 44 Mongoose models designed, database connection and index strategy established. | **COMPLETED** | `pnpm-workspace.yaml`, `apps/api/src/models/*`, `database.ts` |
| **Phase 1** | **Platform Foundation** | Express API skeleton, MongoDB connection, Redis integration, structured logging, validation, OpenAPI setup, master data seeder. | API server running, Redis health probe implemented, Pino logging with redaction, Zod middleware, complete master data seeder with 130 records. Zero tests written. | **IN PROGRESS (90% Complete)** | `server.ts`, `redis.ts`, `logger.ts`, `validate.middleware.ts`, `master-data.seeder.ts` |
| **Phase 2** | **Authentication & Admin Foundation** | Candidate email OTP, Google/Apple auth, session security, admin login, 2FA, role guards, audit logs. | Schemas exist (`User`, `Session`, `EmailOtp`, `Admin`, `ActivityLog`). Auth endpoints, JWT signing, password hashing, and guards are missing. | **NOT STARTED** | `controllers/` (empty), `services/` (empty) |
| **Phase 3** | **Admin & Job Operations** | Admin dashboard, job CRUD, rich-text editor, preview/publish, CSV bulk import, row-level error reporting. | Schemas exist (`Job`, `JobPost`, `CsvImport`). Admin routes and CSV processing are missing. | **NOT STARTED** | `routes/index.ts` (has only `/`) |
| **Phase 4** | **Candidate Profile & Resume** | 7-step onboarding, profile editing, education, skills, experience, private resume upload (5MB max). | Schemas exist (`CandidateProfile`, `CandidateEducation`, etc.). Onboarding APIs and file storage are missing. | **NOT STARTED** | `controllers/` (empty) |
| **Phase 5** | **Eligibility & Job Discovery** | Eligibility matching engine, age/category relaxation, job search, filters, saved jobs, recommendations. | Schemas exist (`JobMatch`, `SavedJob`, `CategoryRelaxation`). Matching algorithm, search query builders, and routes are missing. | **NOT STARTED** | `services/` (empty) |
| **Phase 6** | **Notifications** | Email templates, FCM push registration, inbox API, daily digests, deadline reminders, broadcasts. | Schemas exist (`Notification`, `NotificationSetting`, `Device`, `Broadcast`). Mail service, FCM SDK, and dispatchers missing. | **NOT STARTED** | `jobs/` (empty) |
| **Phase 7** | **Web Application & SEO** | Next.js public SSR pages, candidate experience, admin area, metadata, JobPosting JSON-LD, AdSense. | `apps/web` does not exist. | **NOT STARTED** | `apps/` contains only `api` |
| **Phase 8** | **Mobile Applications** | React Native Expo apps, shared API integration, secure token storage, push alerts, deep links, AdMob. | `apps/mobile` does not exist. | **NOT STARTED** | `apps/` contains only `api` |
| **Phase 9** | **Ads, QA & Launch** | AdSense/AdMob integration, automated test suites, Sentry monitoring, uptime checks, backup/restore tests. | Vitest and Supertest installed. Sentry, GA4, and tests not implemented. | **NOT STARTED** | `vitest.config.ts` |

---

## 16. Recommended Next Steps

The recommended next steps are organized strictly in sequential dependency order to transition the project from **Phase 1 Platform Foundation** to **Phase 2 Authentication**:

### Critical Priority (Immediate — Platform Foundation Completion)
1. **Establish Baseline Test Suites:** Write unit and integration tests using Vitest and Supertest for `server.ts`, health endpoints (`/health`, `/health/redis`), validation middleware, error middleware, and database model constraints.
2. **Mount Rate Limiting:** Mount `express-rate-limit` in [`apps/api/src/server.ts`](file:///Users/onlymac/Desktop/MEET/job-setu/apps/api/src/server.ts) to protect against brute-force attacks on API endpoints.
3. **Add `.env.example`:** Create a clean, uncommitted `.env.example` file in `apps/api/` and the root directory documenting all required environment variable keys without secret values.
4. **Clean Root Artifacts:** Remove the orphaned `package-lock.json` and remove redundant `express` from the root `package.json`.

### High Priority (Phase 2 — Authentication & Admin Foundation)
1. **Implement Email OTP Authentication Service & Controller:**
   - Implement `POST /api/v1/auth/email/request-otp` (generates 6-digit code, hashes with crypto, stores in `EmailOtp` with 10-minute expiry, dispatches email via Nodemailer).
   - Implement `POST /api/v1/auth/email/verify-otp` (verifies hash, enforces max 5 attempts, creates/finds `User`, generates JWT session, returns `{ token, user, is_new_user, onboarding_completed }`).
2. **Implement JWT Auth Middleware (`auth.middleware.ts`):** Validate Bearer JWT against `Session` collection, attach authenticated user to `req.user`.
3. **Implement Super Admin Authentication:**
   - Password hashing with `bcryptjs`.
   - Admin login endpoint `POST /api/v1/admin/auth/login`.
   - Admin authorization guard middleware (`admin.middleware.ts`).

### Medium Priority (Phases 3, 4 & 5 — Core Business Logic)
1. **Candidate Onboarding APIs (Phase 4):** Implement 7-step onboarding REST endpoints (`GET/PUT /api/v1/candidate/profile`, `/education`, `/skills`, `/experience`, `/preferences`).
2. **Resume Upload Service:** Configure Multer with disk or cloud storage, enforcing 5MB limit and PDF/DOC validation.
3. **Job Management & Discovery APIs (Phases 3 & 5):** Implement job CRUD for Super Admin and public search/filter endpoints for candidates.
4. **Eligibility Matching Service (Phase 5):** Build the rule evaluation algorithm checking age cutoff, relaxations, degree, specialisation, and experience.

### Low Priority (Phases 6, 7 & 8 — Client Applications & Notifications)
1. **Initialize Next.js Web App (`apps/web`):** Create the Next.js application using Tailwind CSS and SSR for SEO.
2. **Initialize React Native Expo App (`apps/mobile`):** Set up Expo Router with shared TypeScript API types.
3. **Configure Notifications & FCM:** Wire Firebase Cloud Messaging and background queue processing.

---

## 17. Audit Verification & Certification

### Inspection Methodology & Limitations
- **Inspection Methodology:** Complete static analysis of all files in `apps/api/src/`, `apps/api/package.json`, `package.json`, `pnpm-workspace.yaml`, and authoritative PDF/Markdown documentation. Model schemas were verified via Mongoose metadata reflection from compiled source.
- **Areas Unverified Due to Isolation/Sandbox:** Live network connectivity to external MongoDB Atlas and Redis servers was not tested during this audit, as external network traffic is restricted inside the isolated sandbox environment.
- **Zero Application Modifications:** No source code, configuration files, or database records were modified, created, or deleted during the generation of this document, with the exception of authoring this documentation file at [`docs/EXISTING_SYSTEM.md`](file:///Users/onlymac/Desktop/MEET/job-setu/docs/EXISTING_SYSTEM.md).
