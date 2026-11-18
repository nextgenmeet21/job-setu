# Job Setu — Phase 1 Foundation & Database Documentation

**Version:** 1.0.0 (Phase 1 Final Completion)  
**Status:** PRODUCTION READY  
**Monorepo Packages:** `@job-setu/api` (`apps/api`)

---

## 1. Quick Start & Local Development

### Prerequisites
- Node.js >= 22.0.0
- pnpm >= 9.0.0
- MongoDB Atlas cluster or local MongoDB instance

### Installation
```bash
# Install all dependencies across the monorepo
pnpm install
```

### Environment Configuration
Copy `.env.example` to `apps/api/.env`:
```bash
cp .env.example apps/api/.env
```

Ensure the following mandatory variables are configured:
- `MONGODB_URI`: MongoDB Atlas connection string.
- `RATE_LIMIT_SECRET`: Dedicated HMAC secret string (minimum 16 characters in dev/test, 32 characters in production).
- `PORT`: API port (default: `5000`).
- `WEB_ORIGIN`: Allowed frontend client origin (default: `http://localhost:3000`).

---

## 2. Monorepo Quality Commands

All quality commands can be executed from the repository root:

```bash
# 1. Typecheck (TypeScript)
pnpm run typecheck

# 2. Lint (ESLint)
pnpm run lint

# 3. Automated Tests (Vitest)
pnpm run test

# 4. Transpilation & Build
pnpm run build
```

---

## 3. Database Architecture & Index Management

### Mongoose Models Registry
The API contains **45 registered Mongoose models** mapping 1:1 to:
- **43 PRD Section 11 entities:** Users, Profiles, Master Tables, Jobs, Pivot links, Notifications, CMS, Admins.
- **2 Infrastructure models:** `Session` (JWT multi-platform tracking), `RateLimit` (Serverless atomic rate limiter).

### Explicit Snake_Case Collections
All schemas declare explicit `collection: "<snake_case_table_name>"` matching PRD Section 11:
- `users`, `candidate_profiles`, `jobs`, `job_posts`, `job_degree`, `organisations`, `activity_log`, etc.

### Controlled Index Management

Database index inspection, creation, and conflict repair are managed by `apps/api/src/database/scripts/manage-indexes.ts` via the `@job-setu/api` package script `db:index`. `syncIndexes()` is **never** used.

> **Important `pnpm` Flag Syntax:** Always place `--` before script flags when using `pnpm ... run db:index`. Without `--`, `pnpm run` intercepts flags such as `--dry-run` as `pnpm`'s own CLI options instead of forwarding them to `manage-indexes.ts`.

#### Supported Commands & Modes

```bash
# 1. Default Dry-Run Inspection (read-only — never performs writes)
pnpm --filter @job-setu/api run db:index

# 2. Explicit Dry-Run Inspection (read-only)
pnpm --filter @job-setu/api run db:index -- --dry-run

# 3. Apply Missing Indexes Only (inspects all targeted models first, creates each missing index independently, never drops indexes)
pnpm --filter @job-setu/api run db:index -- --apply

# 4. Target Specific Models (validates model names BEFORE connecting to MongoDB)
pnpm --filter @job-setu/api run db:index -- --models=User,Job
pnpm --filter @job-setu/api run db:index -- --apply --models=User,Job

# 5. Controlled Conflict Repair (NON-ATOMIC — requires explicit --confirm-repair safeguard; repairs ONLY verified conflicts, never creates unrelated missing indexes, never drops unmanaged indexes)
pnpm --filter @job-setu/api run db:index -- --repair-conflicts --confirm-repair --models=User

# 6. Production Write Operations (requires explicit --allow-production when NODE_ENV=production or target URI indicates production)
pnpm --filter @job-setu/api run db:index -- --apply --allow-production --models=User
pnpm --filter @job-setu/api run db:index -- --repair-conflicts --confirm-repair --allow-production --models=User
```

#### CLI Validation Rules (Enforced Before `connectDatabase()`)

All CLI flags, production write guards, and model selections are strictly validated **before** any MongoDB connection is opened:
- **Unknown flags or positional arguments:** Rejected immediately with exit code `1`.
- **Duplicate or incompatible flags:** Combining modes (e.g., `--dry-run --apply`, `--apply --repair-conflicts`) or repeating flags is rejected.
- **`--confirm-repair`:** Allowed **only** together with `--repair-conflicts`. Running `--repair-conflicts` without `--confirm-repair` is rejected before connecting.
- **`--allow-production` & Non-Production Host Allowlist:** `--allow-production` is allowed **only** with write modes (`--apply` or `--repair-conflicts`). For write modes without `--allow-production`, `NODE_ENV` must be explicitly `development` or `test`, no production indicators may appear in environment flags or `MONGODB_URI` (host, username, database path, or `appName`), and any remote (non-loopback) cluster hostname must be explicitly listed in `DB_INDEX_ALLOWED_NON_PROD_HOSTS`. After connecting, `assertConnectedTargetSafeForWrites()` verifies the actual connected database name against `MONGODB_URI` and always blocks writes to MongoDB system databases (`admin`, `local`, `config`) even with `--allow-production`. Dry-run never requires `--allow-production`.
- **Legacy `--sync` flag:** Explicitly rejected with a migration error; it no longer acts as a write alias. Use `--apply` for missing index creation or default dry-run for inspection.
- **`--models=ModelA,ModelB`:** Rejects empty values (`--models=`), blank entries (`--models=User,`), duplicate model names, and unknown model names without falling back to all models. When omitted, all 45 registered Mongoose models are inspected.
- **Target Visibility & Exit Codes:** After connecting, the script logs the sanitized target database name and cluster host (never credentials). Exit codes distinguish outcomes cleanly:
  - `0`: All targeted models are completely clean (`0` missing, `0` conflicting, `0` unmanaged, `0` errors).
  - `1`: Operational failure, CLI validation error, or signal interruption (`SIGINT`/`SIGTERM`).
  - `2`: Scoped operation succeeded with zero errors, but discrepancies remain (e.g., dry-run detected discrepancies, or preserved unmanaged / out-of-scope discrepancies remain).
- **Graceful Signal Handling (`SIGINT`/`SIGTERM`):** On interruption signal, the CLI completes any in-flight index operation, skips remaining unprocessed indexes/models cleanly, and disconnects from MongoDB before exiting with code `1`.

#### Option Comparison & Duplicate-Key Pre-Check

- **Symmetric Option Comparison:** Compares `unique`, `sparse`, `expireAfterSeconds`, `partialFilterExpression`, `collation` (normalizing MongoDB defaults and treating `{ locale: "simple" }` identically to omitted default binary collation), custom `name`, text `weights`, `hidden`, `wildcardProjection`, `default_language`, and `language_override` using two-pass 1-to-1 index matching so multiple indexes sharing a key (differing by collation or partial filter) are matched accurately.
- **Duplicate-Key Pre-Check (`checkUniqueIndexDuplicates`):** Runs before creating a unique index (`--apply`) or replacing a conflicting unique index (`--repair-conflicts`):
  - Supports ascending (`1`) and descending (`-1`) scalar and compound keys.
  - Respects `unique`, `sparse` (single-field and compound), supported `partialFilterExpression` operators (`$eq`, `$gt`, `$gte`, `$lt`, `$lte`, `$in`, `$type`, `$exists: true`, `$and`) with strict scalar/BSON-type operand validation, and sanitized `collation`.
  - Uses bounded `$firstN` aggregation (MongoDB 5.2+, verified on Atlas `8.0.37`), normalizes missing and explicit `null` values (`$ifNull`), and strips raw key values (`_id: 0`) so sensitive PII is not leaked.
  - **Fail-Safe Refusal:** Automatically refuses array-valued (multikey) fields, non-`1`/`-1` key types (`text`, `2dsphere`, `hashed`, wildcard `$**`), combining `sparse` with `partialFilterExpression`, combining non-simple `collation` with `partialFilterExpression`, embedded document equality (`{ a: { b: 1 } }` or `$eq`/`$in` objects), invalid `$type` values, invalid field names, and unsupported operators.
  - **Limitations:** MongoDB's actual `createIndex()` remains the final authority. A passing pre-check does **not** guarantee that concurrent writes between the pre-check and `createIndex()` cannot introduce duplicate keys.

#### Non-Atomic Conflict Repair Risk & Production Maintenance Requirements

- **Not Atomic:** MongoDB `dropIndex()` followed by `createIndex()` is **not atomic** and has no transactional rollback.
- **Best-Effort Restoration Only:** Before dropping a verified conflicting index, the script validates replacement key/options, validates faithful original index reconstruction, runs duplicate-key pre-checks (minimizing the TOCTOU window), re-reads the live index immediately before dropping, checks for target index name collisions, and logs a `[PRE-DROP RECOVERY RECORD]` (aborting before drop if serialization fails). If replacement `createIndex()` fails after `dropIndex()`, the script attempts **best-effort restoration** of the original index. If restoration fails (`restoration_failed`), the script halts immediately across remaining indexes and models and records all unprocessed conflicts as `skipped`.
- **Production Requirements for `--repair-conflicts --confirm-repair --allow-production`:**
  1. Schedule a **maintenance window / write freeze** before executing conflict repair in production.
  2. Run a read-only dry-run (`pnpm --filter @job-setu/api run db:index`) and capture a backup snapshot of existing index definitions first.
  3. Scope changes to specific models using `--models=ModelA,ModelB` rather than running cluster-wide repairs blindly.
  4. Preserve the logged `[PRE-DROP RECOVERY RECORD]` output for manual recovery if a crash or `restoration_failed` occurs.
  5. Re-verify index status after repair and monitor query performance.

#### Unmanaged Index Policy

- Unmanaged indexes (indexes present in MongoDB collections other than `_id_` that do not correspond to any Mongoose schema definition) are reported separately with full option metadata (`unique`, `sparse`, `expireAfterSeconds`, `partialFilterExpression`, `collation`, `weights`, `default_language`, `language_override`, `wildcardProjection`, `hidden`) and **always preserved**.
- Neither `--apply` nor `--repair-conflicts` will ever drop or modify an unmanaged index.
- Before manually dropping any unmanaged index in production, DBAs must:
  1. Manually inspect its full specification.
  2. Collect live server usage statistics over a representative traffic window using MongoDB's `$indexStats` aggregation stage (e.g., `db.<collection>.aggregate([{ $indexStats: {} }])`).
  3. Never assume an unmanaged index is unused without real server `$indexStats` evidence.

#### MongoDB 8.0.37 Partial Filter Verification & Isolated Integration Tests

Multiple Job Setu schemas define soft-delete unique partial indexes using `partialFilterExpression: { deleted_at: null }` (and `CandidateSkill` combines `deleted_at: null` with `skill_id: { $type: "objectId" }`).
- **Server-Level Verification Status (P-13): VERIFIED on isolated MongoDB `8.0.37`.** Isolated integration tests ([manage-indexes.integration.test.ts](../apps/api/src/database/scripts/manage-indexes.integration.test.ts)) previously executed against a disposable MongoDB `8.0.37` database (immediately dropped after the run) empirically verified:
  - **Case A (`deleted_at: null`):** Indexed; duplicate active records fail with `E11000`.
  - **Case B (`deleted_at` omitted):** Indexed identically to explicit `null` on MongoDB `8.0.37`; duplicates against explicit `null` or missing `deleted_at` fail with `E11000`, matching `$match: { deleted_at: null }` 1:1.
  - **Case C (`deleted_at: ISODate(...)`):** Excluded from the partial index; soft-deleted records coexist with active records and allow reusing `email` / `slug` after soft deletion.
  - **Query Planner:** Standard `{ <key>, deleted_at: null }` queries use `IXSCAN` (whereas `{ deleted_at: { $type: "null" } }` falls back to `COLLSCAN` on `{ deleted_at: null }` queries and permits missing-`deleted_at` duplicates).
  - **`CandidateSkill`:** `{ deleted_at: null, skill_id: { $type: "objectId" } }` enforces unique active master skills while permitting multiple custom skills (`skill_id: null`).
- **Running Isolated Integration Tests Safely (Opt-In Only):** Default `pnpm run test` runs strictly offline (0 DB connections; live integration tests are skipped). To run live integration tests against a non-production cluster, **all three** environment variables must be explicitly provided:
  - `RUN_MONGODB_INTEGRATION_TESTS=true`
  - `MONGODB_INTEGRATION_TEST_URI` — dedicated non-production MongoDB URI (the application's `MONGODB_URI` is never used implicitly; URIs targeting `jobsetu`, system DBs, or production hostnames/credentials are rejected).
  - `MONGODB_INTEGRATION_ALLOWED_HOSTS` — explicit comma-separated allowlist of approved non-production hostnames (no wildcards, ports, or production-like names).
  - Tests create a unique disposable database (`jobsetu_p13_int_<pid>_<ts>_<hex>`), verify exact database name after connecting, drop only that exact disposable database, and always close connections in `try/finally`.

---

## 4. Master Data Seeder Execution

The master data seeder populates **130 canonical records across 11 domains**:
1. Organisation Types (5 records)
2. Indian States & Union Territories (36 records)
3. Gujarat Government Organisations (10 records)
4. Qualification Levels (6 records)
5. Degrees (4 records)
6. Specialisations (3 records)
7. Gujarat Cities (20 records)
8. Candidate Categories (5 records)
9. Job Roles (2 records)
10. IT Skills (29 records)
11. IT Certifications (10 records)

### Running the Seeder
```bash
pnpm --filter @job-setu/api run seed
```
- **Strict Dependency Order:** Topologically sorted execution.
- **Idempotency:** Safe to run repeatedly; restores soft-deleted records and reconciles changes without duplication.

---

## 5. API Foundation & Endpoints

### Infrastructure Health Checks
- `GET /health` or `GET /health/live`: Liveness probe (200 OK when process is running).
- `GET /health/ready`: Readiness probe (200 OK when MongoDB Atlas is connected, 503 Service Unavailable when degraded).

### API Documentation
- `GET /api/docs`: Interactive Swagger / OpenAPI documentation UI.

### Versioned API Base
- `GET /api/v1`: Root version descriptor and status.

### Security & Middlewares
- **Helmet:** Production security headers (CSP, HSTS, no-sniff, x-frame-options).
- **CORS:** Dynamic origin validation based on `WEB_ORIGIN`.
- **JSON Limit:** 1MB body limit to prevent payload flooding.
- **Fail-Closed Rate Limiting:** Enforces 60 requests/minute per authenticated user / client IP; fails closed (503) if database is disconnected.

---

## 6. Vercel Deployment & Serverless Integration

- **Entrypoint:** `apps/api/api/index.ts` exports the Express `app` instance.
- **Routing:** `apps/api/vercel.json` rewrites all requests to `/api/index.js`.
- **Connection Caching:** `connectDatabase()` reuses existing MongoDB connections across serverless warm executions via `connectionPromise` and `readyState` checks.
- **Lifecycle:** Server auto-start is bypassed in serverless environments (`process.env.VERCEL`), allowing Vercel's Edge/Serverless wrapper to handle HTTP dispatch directly.

---

## 7. CI/CD Pipeline

The GitHub Actions workflow (`.github/workflows/ci.yml`) automatically triggers on pushes and pull requests to `main`:
1. Dependency installation (`pnpm install --frozen-lockfile`)
2. TypeScript typecheck (`pnpm run typecheck`)
3. Code linting (`pnpm run lint`)
4. Automated unit and integration tests (`pnpm run test`)
5. Monorepo production build (`pnpm run build`)
