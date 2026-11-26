import { describe, expect, it, vi, beforeEach } from "vitest";
import express from "express";
import request from "supertest";
import mongoose from "mongoose";
import { createInternalRouter } from "./internal.routes.js";
import type { AuthService } from "../services/auth/index.js";
import type { BlobCleanupWorkerService } from "../services/storage/index.js";
import { errorHandler } from "../middleware/error.middleware.js";

describe("Internal Cron & Worker Routes", () => {
  const cronSecret = "test_cron_secret_12345";
  let mockAuthService: Partial<AuthService>;
  let mockCleanupWorker: Partial<BlobCleanupWorkerService>;
  let app: express.Express;

  beforeEach(() => {
    mockAuthService = {
      purgeExpiredAccounts: vi.fn().mockResolvedValue({
        purged_count: 5,
        failed_count: 0,
        message: "Purged 5 expired accounts successfully.",
      }),
    };

    mockCleanupWorker = {
      processBlobCleanupBatch: vi.fn().mockResolvedValue({
        processed_count: 3,
        succeeded_count: 3,
        failed_count: 0,
        cancelled_count: 0,
        remaining_pending: 0,
        elapsed_ms: 120,
      }),
      manualRetry: vi.fn().mockResolvedValue({
        success: true,
        task: {
          _id: new mongoose.Types.ObjectId("64f1234567890abcdef12345"),
          status: "pending",
          recovery_cycle: 1,
          next_retry_at: new Date("2026-11-26T10:00:00.000Z"),
        },
      }),
    };

    const router = createInternalRouter({
      authService: mockAuthService as AuthService,
      blobCleanupWorkerService: mockCleanupWorker as BlobCleanupWorkerService,
      cronSecret,
    });

    app = express();
    app.use(express.json());
    app.use("/api/v1", router);
    app.use(errorHandler);
  });

  describe("Authentication Guard (verifyCronAuth)", () => {
    it("rejects unauthenticated requests with 401 Unauthorized", async () => {
      const res = await request(app).get("/api/v1/internal/cron/purge-expired-accounts");
      expect(res.status).toBe(401);
      expect(res.body.message).toContain("invalid or missing cron authentication credentials");
    });

    it("rejects requests with invalid secret in x-cron-secret header", async () => {
      const res = await request(app)
        .get("/api/v1/internal/cron/purge-expired-accounts")
        .set("x-cron-secret", "wrong_secret");
      expect(res.status).toBe(401);
    });

    it("rejects requests with invalid secret in Bearer Authorization header", async () => {
      const res = await request(app)
        .get("/api/v1/internal/cron/purge-expired-accounts")
        .set("Authorization", "Bearer wrong_secret");
      expect(res.status).toBe(401);
    });

    it("accepts valid secret via x-cron-secret header", async () => {
      const res = await request(app)
        .get("/api/v1/internal/cron/purge-expired-accounts")
        .set("x-cron-secret", cronSecret);
      expect(res.status).toBe(200);
    });

    it("accepts valid secret via Authorization Bearer header", async () => {
      const res = await request(app)
        .get("/api/v1/internal/cron/purge-expired-accounts")
        .set("Authorization", `Bearer ${cronSecret}`);
      expect(res.status).toBe(200);
    });
  });

  describe("Account Purge (GET & POST /internal/cron/purge-expired-accounts)", () => {
    it("uses default batchSize=50 when query parameter is omitted on GET", async () => {
      const res = await request(app)
        .get("/api/v1/internal/cron/purge-expired-accounts")
        .set("x-cron-secret", cronSecret);

      expect(res.status).toBe(200);
      expect(mockAuthService.purgeExpiredAccounts).toHaveBeenCalledWith(50);
      expect(res.body.data.purged_count).toBe(5);
    });

    it("uses default batchSize=50 when query parameter is omitted on POST", async () => {
      const res = await request(app)
        .post("/api/v1/internal/cron/purge-expired-accounts")
        .set("x-cron-secret", cronSecret);

      expect(res.status).toBe(200);
      expect(mockAuthService.purgeExpiredAccounts).toHaveBeenCalledWith(50);
    });

    it("accepts valid custom batchSize within range [1, 500]", async () => {
      const res = await request(app)
        .get("/api/v1/internal/cron/purge-expired-accounts?batchSize=150")
        .set("x-cron-secret", cronSecret);

      expect(res.status).toBe(200);
      expect(mockAuthService.purgeExpiredAccounts).toHaveBeenCalledWith(150);
    });

    it("rejects batchSize less than 1 with 400 validation error", async () => {
      const res = await request(app)
        .get("/api/v1/internal/cron/purge-expired-accounts?batchSize=0")
        .set("x-cron-secret", cronSecret);

      expect(res.status).toBe(400);
      expect(res.body.errors[0].message).toContain("Batch size must be at least 1");
    });

    it("rejects batchSize greater than 500 with 400 validation error", async () => {
      const res = await request(app)
        .post("/api/v1/internal/cron/purge-expired-accounts?batchSize=501")
        .set("x-cron-secret", cronSecret);

      expect(res.status).toBe(400);
      expect(res.body.errors[0].message).toContain("Batch size cannot exceed 500");
    });

    it("rejects non-numeric batchSize with 400 validation error", async () => {
      const res = await request(app)
        .get("/api/v1/internal/cron/purge-expired-accounts?batchSize=invalid")
        .set("x-cron-secret", cronSecret);

      expect(res.status).toBe(400);
      expect(res.body.errors[0].message).toContain("Batch size must be a valid number");
    });
  });

  describe("Blob Cleanup Worker (GET & POST /internal/cron/process-blob-cleanup)", () => {
    it("uses default maxTasks=10 and timeBudgetMs=40000 when omitted on GET", async () => {
      const res = await request(app)
        .get("/api/v1/internal/cron/process-blob-cleanup")
        .set("x-cron-secret", cronSecret);

      expect(res.status).toBe(200);
      expect(mockCleanupWorker.processBlobCleanupBatch).toHaveBeenCalledWith({
        maxTasks: 10,
        timeBudgetMs: 40000,
      });
    });

    it("uses default values when omitted on POST", async () => {
      const res = await request(app)
        .post("/api/v1/internal/cron/process-blob-cleanup")
        .set("x-cron-secret", cronSecret);

      expect(res.status).toBe(200);
      expect(mockCleanupWorker.processBlobCleanupBatch).toHaveBeenCalledWith({
        maxTasks: 10,
        timeBudgetMs: 40000,
      });
    });

    it("accepts valid custom maxTasks and timeBudgetMs parameters", async () => {
      const res = await request(app)
        .get("/api/v1/internal/cron/process-blob-cleanup?maxTasks=25&timeBudgetMs=20000")
        .set("x-cron-secret", cronSecret);

      expect(res.status).toBe(200);
      expect(mockCleanupWorker.processBlobCleanupBatch).toHaveBeenCalledWith({
        maxTasks: 25,
        timeBudgetMs: 20000,
      });
    });

    it("rejects maxTasks less than 1 with 400 validation error", async () => {
      const res = await request(app)
        .get("/api/v1/internal/cron/process-blob-cleanup?maxTasks=0")
        .set("x-cron-secret", cronSecret);

      expect(res.status).toBe(400);
      expect(res.body.errors[0].message).toContain("Max tasks must be at least 1");
    });

    it("rejects timeBudgetMs less than 1000ms with 400 validation error", async () => {
      const res = await request(app)
        .post("/api/v1/internal/cron/process-blob-cleanup?timeBudgetMs=500")
        .set("x-cron-secret", cronSecret);

      expect(res.status).toBe(400);
      expect(res.body.errors[0].message).toContain("Time budget must be at least 1000ms");
    });

    it("rejects timeBudgetMs greater than 55000ms with 400 validation error", async () => {
      const res = await request(app)
        .get("/api/v1/internal/cron/process-blob-cleanup?timeBudgetMs=60000")
        .set("x-cron-secret", cronSecret);

      expect(res.status).toBe(400);
      expect(res.body.errors[0].message).toContain("Time budget cannot exceed 55000ms");
    });
  });

  describe("Blob Cleanup Manual Retry (POST /internal/cron/retry-blob-cleanup)", () => {
    it("successfully retries a failed blob cleanup task with valid ObjectId", async () => {
      const res = await request(app)
        .post("/api/v1/internal/cron/retry-blob-cleanup")
        .set("x-cron-secret", cronSecret)
        .send({ taskId: "64f1234567890abcdef12345" });

      expect(res.status).toBe(200);
      expect(mockCleanupWorker.manualRetry).toHaveBeenCalledWith("64f1234567890abcdef12345");
      expect(res.body.data.task_id).toBe("64f1234567890abcdef12345");
      expect(res.body.data.status).toBe("pending");
    });

    it("rejects missing taskId with 400 validation error", async () => {
      const res = await request(app)
        .post("/api/v1/internal/cron/retry-blob-cleanup")
        .set("x-cron-secret", cronSecret)
        .send({});

      expect(res.status).toBe(400);
    });

    it("rejects invalid non-hex taskId with 400 validation error", async () => {
      const res = await request(app)
        .post("/api/v1/internal/cron/retry-blob-cleanup")
        .set("x-cron-secret", cronSecret)
        .send({ taskId: "not-a-valid-hex-object-id" });

      expect(res.status).toBe(400);
      expect(res.body.errors[0].message).toContain("Must be a 24-character hexadecimal ObjectId");
    });

    it("rejects hex taskId with invalid length with 400 validation error", async () => {
      const res = await request(app)
        .post("/api/v1/internal/cron/retry-blob-cleanup")
        .set("x-cron-secret", cronSecret)
        .send({ taskId: "64f1234567890abcdef1234" }); // 23 characters

      expect(res.status).toBe(400);
      expect(res.body.errors[0].message).toContain("Must be a 24-character hexadecimal ObjectId");
    });

    it("returns 409 Conflict when worker reports task not found or not in failed state", async () => {
      (mockCleanupWorker.manualRetry as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        success: false,
        error: "Task is not eligible for retry.",
      });

      const res = await request(app)
        .post("/api/v1/internal/cron/retry-blob-cleanup")
        .set("x-cron-secret", cronSecret)
        .send({ taskId: "64f1234567890abcdef12345" });

      expect(res.status).toBe(409);
      expect(res.body.message).toContain("Task is not eligible for retry.");
    });
  });
});
