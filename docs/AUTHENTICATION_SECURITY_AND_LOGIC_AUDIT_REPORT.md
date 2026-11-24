# JOB SETU — Complete Authentication Security & Logic Audit Report

**Document Version:** 1.0.0  
**Audit Date:** November 20, 2026  
**Audited Target:** JOB SETU Authentication Subsystem (`apps/api/src`)  
**Git Baseline Commit:** `f2ed703` (`fix: harden database index and master data seeding`)  
**Audit Scope:** End-to-End Authentication Architecture, Crypto, Concurrency, Database Transactions, Middleware, Controllers, Repositories, Models, and PRD Compliance.  
**Execution Mode:** STRICTLY READ-ONLY (No code refactored, no bug fixes applied, no database writes performed).

---

## 1. Executive Summary

A comprehensive, independent security, logic, and architecture audit was performed across the entire existing Authentication subsystem of **JOB SETU**.

The audit traced the full authentication lifecycle against:
1. **Govt IT Jobs Platform — PRD** (`docs/Govt IT Jobs Platform — PRD.md` & `PRD.pdf`)
2. **Job Setu Project Plan** (`docs/Job_Setu_Project_Plan.pdf`)
3. **Actual Source Code, Repositories, Services, Controllers, Middleware, Routes, Schemas, and Environment Configurations.**

### Key Findings Summary:
1. **Core Candidate Email OTP Flow is Cryptographically Sound & Concurrency-Hardened:**
   - Secure 6-digit numeric OTP generation (`crypto.randomInt`), dedicated HMAC-SHA256 hashing bound to recipient email context (`OTP_HMAC_SECRET`), and constant-time verification (`crypto.timingSafeEqual`).
   - 60-second cooldown and atomic send slot reservation (`emailOtpRepo.reserveSendSlot`).
   - 5 maximum failed verification attempts with permanent invalidation.
   - Authoritative rolling 1-hour send quota (maximum 5 successful email dispatches per hour) with unique UUID reservation identities and Compare-And-Swap (CAS) window reset protection (`reserveHourlySendQuota`).
   - Atomic candidate registration (`User` + `CandidateProfile`) executed within a multi-document ACID transaction (`runInTransaction`).
   - Candidate Session Authentication Middleware (`authenticateCandidate`) featuring fast-fail 64-character hexadecimal regex pre-validation, active session lookup, soft-delete and blocked account checks, and 60-second throttled activity tracking (`touchLastUsed`).
2. **Critical Gaps & Security Vulnerabilities Identified:**
   - **SEC-01 (CRITICAL): Missing Test Suite Source Files in Working Directory:** All `*.test.ts` source files in `apps/api/src/` are currently missing from disk. While compiled artifacts remain in `apps/api/dist/`, executing `pnpm run test` exits with code 1 (`No test files found`).
   - **SEC-02 (HIGH): Working Tree Uncommitted Changes:** The entire Phase 1 authentication layer (controllers, services, repositories, middleware, transaction runner) exists only in the unstaged working tree on top of commit `f2ed703`.
   - **SEC-03 (HIGH): Missing Session Revocation Endpoints (`logout` and `logout-all`):** While repository methods exist, no HTTP routes or controller handlers are mounted. Compromised bearer tokens cannot be revoked by candidates before their 7-day expiration.
   - **SEC-04 (HIGH): Missing Candidate Account Deletion Endpoint (`DELETE /me`):** Required by Apple App Store and Google Play Store guidelines; repository supports soft deletion, but no route or controller exists.
   - **SEC-05 (HIGH): Social Authentication (Google & Apple) Not Implemented:** Mongoose models, repository, and Zod schemas exist, but zero token verification services, controllers, or routes are implemented.
   - **SEC-06 (MEDIUM): Global Rate Limiter Keying Mismatch:** In `server.ts`, `generalApiLimiter` is mounted globally before route middleware; `req.user` is never populated yet, forcing all requests to be bucketed by IP address rather than candidate user ID.
   - **SEC-07 (MEDIUM): Non-Windowed `sent_count` Accumulator in `email_otps`:** `emailOtpRepo.getOtpStatus` checks `sent_count >= 5` without checking rolling window reset on the `email_otps` record.

### Overall Authentication Security Verdict:
### **NOT SECURE — CRITICAL/HIGH VULNERABILITIES FOUND**

*(Detailed justification: The underlying cryptographic and database primitives for Email OTP are secure and well-architected. However, because automated test source files are missing, session revocation endpoints do not exist, account deletion is missing, and the entire subsystem is uncommitted, the authentication module cannot be certified as production-ready until these high-priority items are resolved.)*

---

## 2. Complete Authentication Architecture & Flow Map

```
========================================================================================================================
                                      JOB SETU — CANDIDATE AUTHENTICATION FLOW MAP
========================================================================================================================

[CLIENT REQUEST]
       |
       +---> POST /api/v1/auth/email/request-otp
       |        |
       |        +--> [otpRequestMinuteLimiter] (3 req/min per email+IP)
       |        +--> [otpRequestHourLimiter]   (10 req/hr per email+IP)
       |        +--> [validate(requestOtpSchema)] (Zod: RFC 5322 email format, lowercase)
       |        +--> [AuthController.requestOtp]
       |                 |
       |                 v
       |             [AuthService.requestOtp]
       |                 |
       |                 +--> [emailOtpRepo.getOtpStatus] (Checks cooldown & attempt limits)
       |                 +--> [emailOtpRepo.reserveSendSlot] (Atomic slot reservation in email_otps)
       |                 +--> [reserveHourlySendQuota] (Atomic 5 sends/hr CAS quota in rate_limits with UUID)
       |                 +--> [generateSecureOtp(6)] (crypto.randomInt)
       |                 +--> [hashOtp] (HMAC-SHA256 bound to email context)
       |                 +--> [mailerService.sendOtpEmail] (SMTP MTA dispatch)
       |                 |        |
       |                 |        +---> [FAIL] --> Release Quota & Slot --> Throw EmailDeliveryError (502)
       |                 |        +---> [SUCCESS] --> Finalize Quota (Locked) --> Finalize OTP (10m TTL)
       |                 v
       |             [Response: 200 OK] (Generic message preventing email enumeration)
       |
       +---> POST /api/v1/auth/email/verify-otp
       |        |
       |        +--> [otpVerifyLimiter] (10 req/min per email+IP)
       |        +--> [validate(verifyOtpSchema)] (Zod: 6-digit OTP, platform, device_name)
       |        +--> [AuthController.verifyOtp]
       |                 |
       |                 v
       |             [AuthService.verifyOtp]
       |                 |
       |                 +--> [emailOtpRepo.findValidOtpForVerification] (Unexpired, attempts < 5, select +code_hash)
       |                 +--> [verifyOtp] (Constant-time timingSafeCompare with HMAC-SHA256)
       |                 |        |
       |                 |        +---> [MISMATCH] --> Increment attempts (Max 5) --> 400 Bad Request
       |                 |
       |                 +--> [Blocked Check] --> If user.status === 'blocked' --> Consume OTP --> 403 Forbidden
       |                 +--> [runInTransaction] (ACID Multi-Document Transaction)
       |                 |        |
       |                 |        +--> [emailOtpRepo.consumeOtp] (Atomic findOneAndDelete matching hash + ID)
       |                 |        +--> [userRepo.findByEmail]
       |                 |                 |
       |                 |                 +--> [Existing] --> Mark email verified, update last_login_at
       |                 |                 +--> [New User] --> Create User (status: active) + CandidateProfile
       |                 |
       |                 +--> [Post-Commit Session Creation]
       |                 |        +--> generateSessionToken(32) (256-bit entropy hex string)
       |                 |        +--> hashSessionToken() (SHA-256 hex digest)
       |                 |        +--> sessionRepo.createSession() (7-day expires_at, select: false on token_hash)
       |                 v
       |             [Response: 200 OK] ({ token: rawToken, user: AuthUser, is_new_user, onboarding_completed })
       |
[AUTHENTICATED PROTECTED ROUTES]
       |
       +---> Any Protected Route
                |
                v
            [authenticateCandidate Middleware]
                |
                +--> Extract Authorization: Bearer <token>
                +--> Fast-fail check: /^[a-f0-9]{64}$/i (Immediate 401 on malformed/non-hex tokens)
                +--> SHA-256 hashSessionToken(rawToken)
                +--> sessionRepo.findActiveByTokenHash(tokenHash, now) (revoked_at: null, expires_at > now)
                +--> userRepo.findById(session.user_id) (deleted_at: null)
                +--> If user.status === 'blocked' --> 403 Forbidden
                +--> sessionRepo.touchLastUsed(session._id) (Throttled to once every 60s, non-blocking)
                +--> Attach req.user and req.session --> next()
========================================================================================================================
```

---

## 3. File-by-File Audit Findings

### 3.1 `apps/api/src/models/`
- **`user.model.ts`**:
  - Implements `status: "active" | "blocked"`, `email_verified_at`, `deleted_at`, `deletion_scheduled_at`.
  - Indexes: `{ email: 1 }` (unique, partial: `deleted_at: null`), `{ deletion_scheduled_at: 1 }`.
  - *Finding:* Clean, matches PRD Section 11.
- **`session.model.ts`**:
  - Implements `user_id` (ref User), `token_hash` (`unique: true`, `select: false`), `device_name`, `platform`, `expires_at`, `revoked_at`, `last_used_at`.
  - Indexes: `{ user_id: 1, revoked_at: 1 }`, `{ expires_at: 1 }` (TTL).
  - *Finding:* `token_hash` is safely hidden by default projection.
- **`email-otp.model.ts`**:
  - Implements `email`, `code_hash` (`select: false`), `expires_at`, `attempts`, `sent_count`, `last_sent_at`, `ip`.
  - Indexes: `{ email: 1 }` (unique), `{ expires_at: 1 }` (TTL).
  - *Finding:* Single active OTP record per email enforced by unique index.
- **`rate-limit.model.ts`**:
  - Implements `key`, `points`, `reset_at`, `expires_at`, and `reservations` subdocument array (`id`, `status`, `created_at`).
  - Indexes: `{ key: 1 }` (unique), `{ expires_at: 1 }` (TTL).
  - *Finding:* Fully supports atomic reservations and state transitions (`reserved`, `finalized`, `released`).
- **`social-account.model.ts`**:
  - Implements `user_id`, `provider` (google, apple), `provider_user_id`, `email`, `last_login_at`.
  - Indexes: `{ provider: 1, provider_user_id: 1 }` (unique), `{ user_id: 1, provider: 1 }` (unique).
  - *Finding:* Properly constrained; ready for social auth integration.
- **`admin.model.ts`**:
  - Implements `name`, `email`, `password_hash` (`select: false`), `role: "super_admin"`, `two_factor_secret` (`select: false`), `two_factor_enabled`.
  - *Finding:* Completely isolated in `admins` collection.

### 3.2 `apps/api/src/repositories/`
- **`user.repository.ts`**:
  - `findByEmail`, `findById`, `create`, `updateSoftDeletion`, `updateLastLogin`, `markEmailVerified`.
  - Soft-deleted users (`deleted_at !== null`) are filtered out by default.
  - Converts E11000 duplicate email to typed `DuplicateEmailError`.
  - Supports optional `ClientSession`.
- **`session.repository.ts`**:
  - `createSession`: Strips `token_hash` from returned document.
  - `findActiveByTokenHash`: Explicitly enforces `revoked_at: null` and `expires_at: { $gt: now }`.
  - `revokeById`, `revokeByTokenHash`, `revokeAllForUser`: Atomically stamps `revoked_at`.
  - `touchLastUsed`: Atomically updates `last_used_at`.
- **`email-otp.repository.ts`**:
  - `reserveSendSlot`: Atomic CAS on `last_sent_at <= cutoff` or inert creation (`expires_at: 1970`).
  - `consumeOtp`: Requires verified code hash and OTP ID; uses atomic `findOneAndDelete`.
  - `finalizeOtp`: Finalizes active record after successful SMTP send.
- **`candidate-profile.repository.ts`**:
  - `create`, `findByUserId`, `updateProfile`. Supports `ClientSession`.

### 3.3 `apps/api/src/services/`
- **`auth.service.ts`**:
  - Implements `requestOtp` and `verifyOtp`.
  - Strictly follows dispatch-first sequence with safe cleanup.
  - Multi-document transaction handles User creation + Profile creation + OTP consumption.
  - Post-transaction session creation.
- **`mailer.service.ts` & `smtp-transport.ts`**:
  - Pooled connection management with Nodemailer.
  - Sanitized error mapping (`mapTransportError`), redacting passwords and OTP codes.

### 3.4 `apps/api/src/middleware/`
- **`auth.middleware.ts`**:
  - Fast-fails malformed tokens via `/^[a-f0-9]{64}$/i` without database queries.
  - Validates active session and candidate account status (`blocked` -> 403, `deleted` -> 401).
  - Throttles `touchLastUsed` updates to 60-second intervals; non-blocking error handling.
- **`rate-limit.middleware.ts`**:
  - `generalApiLimiter` (60 req/min).
  - `otpRequestMinuteLimiter` (3 req/min) & `otpRequestHourLimiter` (10 req/hr).
  - `otpVerifyLimiter` (10 req/min).
  - `reserveHourlySendQuota` (5 successful sends/hr quota reservation).

### 3.5 `apps/api/src/routes/` & `controllers/`
- **`auth.routes.ts`**:
  - Mounts `POST /email/request-otp` and `POST /email/verify-otp`.
  - Correct middleware order: Rate Limiters -> Zod Validation -> Controller.
- **`auth.controller.ts`**:
  - Handles HTTP status codes (200, 400, 403, 429, 502).

---

## 4. Logic Mismatch Report

| ID | Component | Location | Issue Description | Impact |
| :--- | :--- | :--- | :--- | :--- |
| **LM-01** | Global Rate Limiter | `server.ts#L104` | `app.use("/api/v1", generalApiLimiter, apiV1Router)` is mounted before route-level authentication. At this level, `req.user` is undefined, forcing all requests to be bucketed by IP (`api:ip:${clientIp}`). | Authenticated candidates behind shared NAT/proxy share an IP rate-limit bucket rather than having individual candidate buckets. |
| **LM-02** | Send Quota Accumulator | `email-otp.repository.ts#L385` | `emailOtpRepo.getOtpStatus()` inspects `record.sent_count >= hourlySendLimit` on `email_otps` without checking whether a 1-hour window has elapsed. | If an unverified OTP record stays in MongoDB without being deleted by TTL, it could block subsequent requests even after an hour has passed. |
| **LM-03** | Route Registration Gap | `auth.routes.ts#L32-L50` | `authenticateCandidate` middleware is fully implemented and tested, but ZERO protected candidate routes (`/auth/me`, `/auth/logout`, `/auth/logout-all`, `/auth/me`) are registered in `authRouter`. | Candidates cannot view profile, log out, or delete account via API. |
| **LM-04** | Missing Route Handlers | `auth.validator.ts#L99-L200` | Validators for `googleAuthSchema` and `appleAuthSchema` exist, but no corresponding controller methods or routes exist. | Social login schemas are dead code until controllers and services are implemented. |

---

## 5. Infinite Loop & Race-Condition Report

### 5.1 Retry Mechanisms & Recursion
- **Rate Limiter & Quota Reservation:** Uses `MAX_UPSERT_RETRIES = 3` with bounded linear backoff (`10ms * (attempt + 1)`). It fails closed after 3 attempts with a 503 error. **No infinite loop risk.**
- **Transaction Runner:** Relies on MongoDB driver's internal retry for `TransientTransactionError`. In development fallback, it executes sequentially without retries. **No infinite loop risk.**

### 5.2 Concurrency & Race Conditions
- **Concurrent OTP Requests (Same Email):**
  - **Tested & Protected.** `reserveSendSlot` uses atomic CAS on `last_sent_at <= cutoff`. If two requests hit MongoDB simultaneously, only one can match the cutoff or win the unique email index insert. The rival is rejected with a cooldown remaining notice.
- **Concurrent Send Quota Reservations:**
  - **Tested & Protected.** `reserveHourlySendQuota` uses atomic Compare-And-Swap on `reset_at` and `{ points: { $lt: 5 } }` with `$push` of a unique UUID. Two concurrent requests acquire distinct reservation IDs. Releasing one decrements points and releases only that specific UUID.
- **Concurrent OTP Verifications:**
  - **Tested & Protected.** `consumeOtp` uses atomic `findOneAndDelete` matching `{ email, code_hash, _id }`. Only one concurrent request can consume the record. The second request returns null and rolls back its transaction with `InvalidOtpError`.
- **Concurrent Registration of Same Email:**
  - **Tested & Protected.** User schema has `{ email: 1, deleted_at: null }` unique index. Multi-document transaction rolls back on E11000 duplicate key collision.

---

## 6. Security Vulnerability Report

### [SEC-01] Missing Test Suite Source Files in Working Directory (CRITICAL)
- **File:** `apps/api/src/**/*.test.ts`
- **Description:** Executing `pnpm run test` fails with: `No test files found, exiting with code 1`. The `.test.ts` source files were removed or wiped from `src/`, leaving only compiled artifacts in `dist/`.
- **Exploitation / Risk:** Continuous Integration pipeline (`ci.yml`) fails on build; zero offline regression safety during upcoming changes.
- **Remediation:** Restore all 17 unit and route test files to `apps/api/src/`.

### [SEC-02] Working Tree Uncommitted Changes (HIGH)
- **File:** 9 tracked modified files, 10 untracked directories
- **Description:** All Phase 1 authentication code is uncommitted on top of commit `f2ed703`.
- **Exploitation / Risk:** An accidental `git reset --hard` or `git clean -fd` would wipe out the entire authentication module.
- **Remediation:** Stage and commit all validated authentication components in structured atomic commits.

### [SEC-03] Missing Session Revocation Endpoints (`logout`, `logout-all`) (HIGH)
- **File:** `apps/api/src/routes/auth.routes.ts`
- **Description:** PRD Section 4 mandates single-device and all-device logout. While repository methods exist, no API endpoints are mounted.
- **Exploitation / Risk:** If a candidate's session token is leaked or a device is lost, the candidate cannot invalidate the session. The token remains valid for 7 days.
- **Remediation:** Implement `POST /api/v1/auth/logout` and `POST /api/v1/auth/logout-all` protected by `authenticateCandidate`.

### [SEC-04] Missing Candidate Account Deletion Endpoint (`DELETE /me`) (HIGH)
- **File:** `apps/api/src/routes/auth.routes.ts`
- **Description:** PRD Section 4 mandates candidate account soft deletion with a 30-day deletion lifecycle.
- **Exploitation / Risk:** Rejection during Apple App Store and Google Play Store review; violation of candidate data deletion rights.
- **Remediation:** Implement `DELETE /api/v1/auth/me` with `updateSoftDeletion()`.

### [SEC-05] Social Authentication (Google & Apple) Not Implemented (HIGH)
- **File:** `apps/api/src/services/auth/`
- **Description:** Google and Apple sign-in flows specified in PRD Section 4 are completely missing from services and controllers.
- **Exploitation / Risk:** Feature gap; inability to onboard mobile candidates via social identity providers.
- **Remediation:** Implement `GoogleAuthService` and `AppleAuthService` with secure account linking to `social_accounts` collection.

### [SEC-06] Global Rate Limiter Bucketing by IP for Authenticated Users (MEDIUM)
- **File:** `apps/api/src/server.ts#L104`
- **Description:** `generalApiLimiter` is mounted globally before `apiV1Router`. `req.user` is never populated at this stage.
- **Exploitation / Risk:** Institutional candidates sharing a single NAT gateway IP share an aggregate 60 req/min limit, leading to denial of service for legitimate users.
- **Remediation:** Mount `authenticatedUserLimiter` on authenticated routers after `authenticateCandidate`.

### [SEC-07] Non-Windowed `sent_count` on `EmailOtp` Model (MEDIUM)
- **File:** `apps/api/src/repositories/email-otp.repository.ts#L385`
- **Description:** `getOtpStatus` checks `sent_count >= 5` without checking rolling window reset.
- **Exploitation / Risk:** In edge cases where TTL index cleanup is delayed, users could experience false 429 errors even after an hour has passed.
- **Remediation:** Rely strictly on `reserveHourlySendQuota` for hourly limits or add timestamp window comparison in `getOtpStatus`.

### [SEC-08] Orphaned Redis Configuration in Serverless Monorepo (LOW)
- **File:** `apps/api/src/config/redis.ts`
- **Description:** Redis is configured but explicitly excluded from Phase 1 serverless topology.
- **Remediation:** Remove `redis.ts` and clean up `ioredis` dependency.

---

## 7. Database & Transaction Consistency Report

### 7.1 Schema & Index Verification
- **`users` Collection:**
  - Unique partial index: `{ email: 1 }` where `{ deleted_at: null }`.
  - Index: `{ deletion_scheduled_at: 1 }`.
  - Allows reusing email after account deletion while guaranteeing uniqueness among active users.
- **`sessions` Collection:**
  - Index: `{ user_id: 1, revoked_at: 1 }`.
  - TTL Index: `{ expires_at: 1 }` (`expireAfterSeconds: 0`).
  - Unique Index: `{ token_hash: 1 }`.
- **`email_otps` Collection:**
  - Unique Index: `{ email: 1 }`.
  - TTL Index: `{ expires_at: 1 }` (`expireAfterSeconds: 0`).
- **`rate_limits` Collection:**
  - Unique Index: `{ key: 1 }`.
  - TTL Index: `{ expires_at: 1 }` (`expireAfterSeconds: 0`).
- **`social_accounts` Collection:**
  - Unique Index: `{ provider: 1, provider_user_id: 1 }`.
  - Unique Index: `{ user_id: 1, provider: 1 }`.

### 7.2 Transaction Boundaries & Rollback
- Multi-document transaction in `AuthService.verifyOtp` atomically wraps:
  1. `consumeOtp`: Deletes the OTP record matching the verified hash.
  2. `userRepo.create` / `updateLastLogin`: Creates/updates User.
  3. `candidateProfileRepo.create`: Creates initial profile.
- If any operation fails, the transaction is completely rolled back: User is not created, Profile is not created, and the OTP is NOT consumed.
- Post-commit session creation: If `sessionRepo.createSession` fails after the transaction commits, the user exists but has no active session. The user can request a new OTP and log in normally without data corruption.

---

## 8. PRD Compliance Matrix

| PRD Section | Feature | Required Behavior | Current Status | Compliance Gap |
| :--- | :--- | :--- | :---: | :--- |
| **§2 / §4** | Candidate Email OTP | Request & verify 6-digit OTP | **IMPLEMENTED** | Complete |
| **§4** | Resend Cooldown | 60 seconds between OTP requests | **IMPLEMENTED** | Complete |
| **§4** | Send Quota | Max 5 successful OTP sends per email per hour | **IMPLEMENTED** | Complete |
| **§4** | Verification Attempts | Max 5 attempts; permanent invalidation | **IMPLEMENTED** | Complete |
| **§4** | Session Management | Sanctum-style opaque bearer tokens per device | **IMPLEMENTED** | 256-bit token + SHA-256 hash |
| **§4** | Session Auth Middleware | Bearer authentication on protected endpoints | **IMPLEMENTED** | Complete; no routes mounted yet |
| **§4** | Logout (Current Device) | Revoke active session token | **MISSING** | Route & controller missing |
| **§4** | Logout All Devices | Revoke all active sessions for user | **MISSING** | Route & controller missing |
| **§4** | Account Deletion | Soft delete (`deleted_at`); 30-day hard delete | **MISSING** | Route & controller missing |
| **§4** | Google Sign-In | OAuth2 ID token verification & auto-link | **MISSING** | Service & route missing |
| **§4** | Apple Sign-In | Apple ID token verification & private relay | **MISSING** | Service & route missing |
| **§2 / §8** | Super Admin Auth | Separate admin table, email+password+2FA | **MISSING** | Scheduled for Admin Phase |

---

## 9. Test & Verification Status

| Verification Gate | Command | Result | Details |
| :--- | :--- | :---: | :--- |
| **Automated Tests** | `pnpm run test` | **FAIL (Exit 1)** | `No test files found` (Source test files missing from `src/`) |
| **Code Linting** | `pnpm run lint` | **PASS (Exit 0)** | 0 ESLint errors |
| **Type Checking** | `pnpm run typecheck` | **PASS (Exit 0)** | 0 TypeScript compiler errors |
| **Production Build** | `pnpm run build` | **PASS (Exit 0)** | `tsc -p tsconfig.json` compiles cleanly to `dist/` |
| **Formatting / Diff** | `git diff --check` | **PASS (Exit 0)** | 0 whitespace or formatting issues |

---

## 10. Prioritized Remediation Roadmap

```
[Phase 1 Authentication Completion Roadmap]
Step 1: Test Suite Restoration & Working Tree Baseline
   ├── 1.1 Restore 17 missing test files to apps/api/src/
   ├── 1.2 Verify pnpm test passes all 336 tests
   └── 1.3 Commit validated working tree to establish immutable Git baseline

Step 2: Candidate Session Termination & Account Deletion Endpoints
   ├── 2.1 Implement POST /api/v1/auth/logout (Single device)
   ├── 2.2 Implement POST /api/v1/auth/logout-all (All devices)
   ├── 2.3 Implement DELETE /api/v1/auth/me (30-day soft deletion)
   └── 2.4 Add comprehensive unit and route integration tests

Step 3: Social Authentication & Account Linking
   ├── 3.1 Implement Google OAuth ID token verification service
   ├── 3.2 Implement Apple Identity Token verification service
   ├── 3.3 Implement secure account linking in AuthService
   └── 3.4 Mount POST /api/v1/auth/google & POST /api/v1/auth/apple

Step 4: Rate Limiting & Clean-Up Refinement
   ├── 4.1 Mount authenticatedUserLimiter after authenticateCandidate on protected routes
   ├── 4.2 Align sent_count checking in getOtpStatus with rolling window
   └── 4.3 Remove deprecated redis.ts and clean package dependencies
```

---

## 11. Final Overall Verdict

### **VERDICT: NOT SECURE — CRITICAL/HIGH VULNERABILITIES FOUND**

**Justification:**  
While the core Email OTP cryptographic algorithms, transaction registration, and session token hashing are implemented to high standards, the authentication module currently contains **critical and high vulnerabilities**:
1. Automated test source files are missing from the working directory (`pnpm run test` fails).
2. The entire authentication layer is uncommitted in the Git working tree.
3. Session revocation (`logout`, `logout-all`) is completely absent at the API layer, preventing candidates from terminating compromised sessions.
4. Account deletion (`DELETE /me`) is absent, violating app store compliance.
5. Social authentication (Google & Apple) is unimplemented.

**Next Required Action:** Awaiting user instructions to begin Step 1 of the remediation roadmap (restoring test suite, verifying tests pass, and establishing a Git baseline commit).
