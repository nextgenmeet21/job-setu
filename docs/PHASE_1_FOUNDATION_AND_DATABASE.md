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
Index synchronization is handled through a safe, non-destructive script:
```bash
# 1. Dry-Run Inspection (Default - Safe, non-destructive read-only comparison)
pnpm --filter @job-setu/api run db:index

# 2. Controlled Index Creation (Applies missing schema indexes without dropping unmanaged indexes)
pnpm --filter @job-setu/api run db:index --apply
```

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
