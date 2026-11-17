# Job Setu — Background Processing Architecture & Capability Validation

**Version:** 1.0.0 (Phase 1 Approved Architecture)  
**Status:** VALIDATED  
**Authoritative Reference:** `docs/Govt IT Jobs Platform — PRD.md` & `docs/Job_Setu_Project_Plan.pdf`

---

## 1. Architectural Overview & Platform Topology

The approved technology mapping for Job Setu establishes:
- **Hosting Platform:** Vercel Serverless & Edge infrastructure exclusively.
- **Queueing & Async Workflows:** Vercel Queues & Workflows (subject to capability limits).
- **Scheduler:** External Cron (HTTP webhook trigger only — acts strictly as a lightweight scheduler, not a durable message broker).
- **Database:** MongoDB Atlas (Mongoose ODM).
- **Exclusion:** Redis is 100% excluded from Phase 1 and production topologies.

```
       +-----------------------+
       |     External Cron     | (HTTP Webhook / Ping only)
       +-----------+-----------+
                   | (POST /api/v1/cron/trigger with HMAC signature)
                   v
       +-----------+-----------+
       |   Vercel Serverless   |
       |     Route Handler     |
       +-----------+-----------+
                   | Enqueue Tasks / Dispatch Workflows
                   v
       +-----------+-----------+        +--------------------+
       |   Vercel Queues /     | -----> |  Vercel Workflows  |
       |   Async Workers       |        | (Staged Execution) |
       +-----------+-----------+        +--------------------+
                   |                              |
                   v                              v
       +-----------+------------------------------+------------+
       |               MongoDB Atlas Storage                  |
       |  - Atomic Upsert Deduplication (`ratelimits`, `jobs`) |
       |  - Idempotency Locks (`activity_logs`, `broadcasts`)  |
       +-------------------------------------------------------+
```

---

## 2. PRD Workloads Capability Validation Matrix

| Workload | PRD Section | Trigger Source | Target Latency / Concurrency | Vercel Serverless & Queue Feasibility | Idempotency & Dedup Strategy |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **1. OTP Dispatch** | §4, §12 | Synchronous API (`POST /auth/email/request-otp`) | Immediate (< 3 seconds) | **Supported** via direct serverless background promise or transactional queue message. | `email_otps` schema stores HMAC code hash with TTL expiration. |
| **2. Job Matching** | §6, §11, §12 | Event: Job Publication (`status: published`) | 10k users against ~5k jobs | **Supported** via Vercel Workflows fan-out or batch chunks (e.g. 500 candidates per chunk). | Unique compound index on `job_matches` (`{ user_id: 1, job_id: 1 }`, `deleted_at: null`). |
| **3. FCM Notifications** | §8, §12 | Job Publication / Event | Async push dispatch | **Supported** via Firebase Cloud Messaging v1 HTTP API in batches of 500 tokens. | `devices` table stores FCM tokens (`fcm_token` unique partial index). |
| **4. Daily Digest** | §8, §14 | Scheduled (Morning 08:00 IST) | Batch email / push | **Supported** via External Cron triggering Vercel Workflow. | Dedup key: `digest:${user_id}:${YYYY-MM-DD}` recorded in `activity_log`. |
| **5. Saved-Job Reminders** | §8, §12 | Scheduled (24h before `last_date`) | Targeted batch | **Supported** via Cron schedule querying `jobs` with `last_date` window. | Dedup key: `reminder:${saved_job_id}:${last_date}` in `notifications`. |
| **6. Incomplete Profile Alerts** | §8 | Scheduled (3 days post-signup) | Targeted batch | **Supported** via Cron scanning `users.onboarding_completed_at == null`. | `users.onboarding_step` and notification log verification. |
| **7. CSV Import Processing** | §10, §11 | Admin upload (`POST /admin/csv-import`) | ~1,000–5,000 rows | **Supported** via Vercel Blob file staging + streaming parser workflow. | `csv_imports` schema records `{ file, status, totals, error_report_path }`. |
| **8. Admin Broadcasts** | §10, §11 | Admin trigger (`POST /admin/broadcasts`) | System-wide or filtered | **Supported** via chunked dispatch workflow. | `broadcasts` schema records `{ audience, status, delivery_counts, sent_at }`. |

---

## 3. Operational Guarantees & Constraints

### A. At-Least-Once Delivery Implications
- Serverless queues operate on an **at-least-once delivery guarantee**. Workers may process a message more than once during transient network splits or worker timeouts.
- **Idempotency Rule:** Every async worker MUST be strictly idempotent. 
  - Unique compound partial indexes on MongoDB (`job_matches`, `saved_jobs`, `email_otps`) prevent duplicate database insertions.
  - Notification dispatches record the unique dispatch hash in `notifications` before calling FCM or SMTP providers.

### B. Execution Timeouts & Worker Limits
- Standard Vercel Serverless Function execution limit is typically 15–60 seconds (Hobby/Pro: max 300s).
- Long-running batch jobs (e.g., job matching for 10,000 candidates) must NEVER execute in a single monolithic HTTP loop. They must be partitioned into partitioned workflow steps or chunked tasks.

### C. External Cron Governance
- External Cron acts strictly as a timer trigger (scheduler). It transmits an HTTP POST with a shared HMAC signature (`X-Cron-Signature: sha256(...)`).
- External Cron NEVER stores state, payload queues, or retry backoff queues. All durable queue states reside in Vercel Queues or MongoDB Atlas state machines.
