import { beforeEach, describe, expect, it, vi } from "vitest";
import express from "express";
import type { NextFunction, Request, Response } from "express";
import request from "supertest";
import mongoose from "mongoose";
import { createAdminUsersRouter } from "./admin-users.routes.js";
import { AdminUsersController } from "../controllers/admin-users.controller.js";
import { AdminPanelError } from "../services/admin/admin-panel.service.js";
import type { AdminUsersService } from "../services/admin/admin-users.service.js";
import { requireAdminRole } from "../middleware/admin-auth.middleware.js";
import { errorHandler } from "../middleware/error.middleware.js";
import type { AdminDocument } from "../repositories/admin.repository.js";

describe("Admin Users Routes", () => {
  const adminId = new mongoose.Types.ObjectId();
  const targetId = new mongoose.Types.ObjectId().toString();
  const sampleUser = {
    id: targetId,
    name: "Editor One",
    email: "editor@jobsetu.in",
    role: "editor",
    two_factor_enabled: false,
    last_login_at: null,
    created_at: new Date().toISOString(),
  };

  let service: Record<keyof AdminUsersService, ReturnType<typeof vi.fn>>;
  let app: express.Express;

  beforeEach(() => {
    service = {
      list: vi.fn().mockResolvedValue({
        items: [sampleUser],
        meta: { current_page: 1, last_page: 1, per_page: 20, total: 1 },
      }),
      get: vi.fn().mockResolvedValue(sampleUser),
      create: vi.fn().mockResolvedValue(sampleUser),
      update: vi.fn().mockResolvedValue(sampleUser),
      remove: vi.fn().mockResolvedValue({ deleted: true, id: targetId }),
      resetPassword: vi
        .fn()
        .mockResolvedValue({ reset: true, id: targetId, sessions_revoked: 2 }),
    } as unknown as Record<keyof AdminUsersService, ReturnType<typeof vi.fn>>;

    const controller = new AdminUsersController(service as unknown as AdminUsersService);

    const mockAuth = (req: Request, res: Response, next: NextFunction) => {
      const header = req.headers.authorization;
      if (!header || !header.startsWith("Bearer ")) {
        res.status(401).json({ message: "Authentication required.", errors: [] });
        return;
      }
      const role = String(req.headers["x-test-role"] ?? "super_admin");
      req.admin = { _id: adminId, name: "Root", role } as unknown as AdminDocument;
      next();
    };

    app = express();
    app.use(express.json());
    app.use(
      createAdminUsersRouter({
        controller,
        authMiddleware: mockAuth,
        roleMiddleware: requireAdminRole("super_admin"),
      }),
    );
    app.use(errorHandler);
  });

  const auth = { Authorization: "Bearer test-token" };

  describe("authentication and authorization", () => {
    it("returns 401 without a bearer token", async () => {
      const res = await request(app).get("/admin/users");
      expect(res.status).toBe(401);
      expect(service.list).not.toHaveBeenCalled();
    });

    it("returns 403 for non super_admin roles on every method", async () => {
      const headers = { ...auth, "x-test-role": "editor" };
      const calls = [
        request(app).get("/admin/users").set(headers),
        request(app).get(`/admin/users/${targetId}`).set(headers),
        request(app)
          .post("/admin/users")
          .set(headers)
          .send({ name: "A", email: "a@b.in", password: "a-very-long-password" }),
        request(app).patch(`/admin/users/${targetId}`).set(headers).send({ name: "X" }),
        request(app).delete(`/admin/users/${targetId}`).set(headers),
        request(app)
          .post(`/admin/users/${targetId}/reset-password`)
          .set(headers)
          .send({ new_password: "a-very-long-password" }),
      ];
      for (const response of await Promise.all(calls)) {
        expect(response.status).toBe(403);
      }
      expect(service.list).not.toHaveBeenCalled();
      expect(service.remove).not.toHaveBeenCalled();
    });

    it("sets no-store cache headers", async () => {
      const res = await request(app).get("/admin/users").set(auth);
      expect(res.headers["cache-control"]).toContain("no-store");
    });
  });

  describe("GET /admin/users", () => {
    it("returns a { data, meta, message } envelope with pagination", async () => {
      const res = await request(app).get("/admin/users?page=1&per_page=20").set(auth);
      expect(res.status).toBe(200);
      expect(res.body.data).toEqual([sampleUser]);
      expect(res.body.meta).toMatchObject({ current_page: 1, per_page: 20, total: 1 });
      expect(typeof res.body.message).toBe("string");
      expect(JSON.stringify(res.body)).not.toContain("password_hash");
    });

    it("applies defaults and ignores empty filters", async () => {
      await request(app).get("/admin/users?search=&role=").set(auth);
      expect(service.list).toHaveBeenCalledWith(
        expect.objectContaining({ page: 1, per_page: 20 }),
      );
    });

    it("rejects an invalid role filter and per_page above the limit", async () => {
      expect((await request(app).get("/admin/users?role=owner").set(auth)).status).toBe(400);
      expect((await request(app).get("/admin/users?per_page=500").set(auth)).status).toBe(400);
    });
  });

  describe("GET /admin/users/:id", () => {
    it("returns 400 for a malformed id", async () => {
      const res = await request(app).get("/admin/users/not-an-id").set(auth);
      expect(res.status).toBe(400);
      expect(service.get).not.toHaveBeenCalled();
    });

    it("returns 404 when the service reports not found", async () => {
      service.get.mockRejectedValue(new AdminPanelError("Admin user not found.", 404));
      const res = await request(app).get(`/admin/users/${targetId}`).set(auth);
      expect(res.status).toBe(404);
      expect(res.body.message).toBe("Admin user not found.");
    });
  });

  describe("POST /admin/users", () => {
    const valid = {
      name: "Editor One",
      email: "Editor@JobSetu.in",
      password: "a-very-long-password",
    };

    it("creates an admin (201) and defaults the role to editor", async () => {
      const res = await request(app).post("/admin/users").set(auth).send(valid);
      expect(res.status).toBe(201);
      expect(service.create).toHaveBeenCalledWith(
        expect.objectContaining({ email: "editor@jobsetu.in", role: "editor" }),
        expect.objectContaining({ adminId }),
      );
    });

    it("rejects short passwords, bad emails, unknown roles and missing names (400)", async () => {
      const bodies = [
        { ...valid, password: "short" },
        { ...valid, email: "not-an-email" },
        { ...valid, role: "owner" },
        { ...valid, name: "   " },
      ];
      for (const body of bodies) {
        const res = await request(app).post("/admin/users").set(auth).send(body);
        expect(res.status).toBe(400);
        expect(Array.isArray(res.body.errors)).toBe(true);
      }
      expect(service.create).not.toHaveBeenCalled();
    });

    it("returns 409 with a field error for a duplicate email", async () => {
      service.create.mockRejectedValue(
        new AdminPanelError("An admin with this email already exists.", 409, "email"),
      );
      const res = await request(app).post("/admin/users").set(auth).send(valid);
      expect(res.status).toBe(409);
      expect(res.body.errors[0]).toMatchObject({ field: "email" });
    });
  });

  describe("PATCH /admin/users/:id", () => {
    it("rejects an empty body", async () => {
      const res = await request(app).patch(`/admin/users/${targetId}`).set(auth).send({});
      expect(res.status).toBe(400);
    });

    it("never forwards password or unknown fields to the service", async () => {
      await request(app)
        .patch(`/admin/users/${targetId}`)
        .set(auth)
        .send({ name: "New Name", password_hash: "x", is_admin: true });
      const input = service.update.mock.calls[0][1];
      expect(input).toEqual({ name: "New Name" });
    });

    it("surfaces guard errors from the service (403 self role change)", async () => {
      service.update.mockRejectedValue(
        new AdminPanelError("You cannot change your own role.", 403, "role"),
      );
      const res = await request(app)
        .patch(`/admin/users/${targetId}`)
        .set(auth)
        .send({ role: "editor" });
      expect(res.status).toBe(403);
    });
  });

  describe("DELETE /admin/users/:id", () => {
    it("removes an admin", async () => {
      const res = await request(app).delete(`/admin/users/${targetId}`).set(auth);
      expect(res.status).toBe(200);
      expect(res.body.data).toEqual({ deleted: true, id: targetId });
    });

    it("returns 409 when deleting the last super admin", async () => {
      service.remove.mockRejectedValue(
        new AdminPanelError("Cannot delete the last active super admin.", 409),
      );
      const res = await request(app).delete(`/admin/users/${targetId}`).set(auth);
      expect(res.status).toBe(409);
    });
  });

  describe("POST /admin/users/:id/reset-password", () => {
    it("rejects weak passwords", async () => {
      const res = await request(app)
        .post(`/admin/users/${targetId}/reset-password`)
        .set(auth)
        .send({ new_password: "short" });
      expect(res.status).toBe(400);
      expect(service.resetPassword).not.toHaveBeenCalled();
    });

    it("resets the password and never echoes it back", async () => {
      const res = await request(app)
        .post(`/admin/users/${targetId}/reset-password`)
        .set(auth)
        .send({ new_password: "a-very-long-password" });
      expect(res.status).toBe(200);
      expect(JSON.stringify(res.body)).not.toContain("a-very-long-password");
    });
  });
});
