"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Edit3, KeyRound, Loader2, Plus, Search, Trash2 } from "lucide-react";
import { ConfirmDialog } from "./ConfirmDialog";
import {
  ADMIN_MODULE_OPTIONS,
  createAdminUser,
  deleteAdminUser,
  fetchAdminUsers,
  resetAdminUserPassword,
  updateAdminUser,
  type AdminUserItem,
  type AdminUserRole,
  type PaginationMeta,
} from "@/features/admin/services/admin.service";

const ROLE_LABELS: Record<AdminUserRole, string> = {
  super_admin: "Super Admin",
  editor: "Editor",
  moderator: "Moderator",
};

const EMPTY_META: PaginationMeta = {
  current_page: 1,
  per_page: 20,
  total: 0,
  last_page: 1,
};

const MIN_PASSWORD_LENGTH = 12;

function formatDateTime(value: string | null): string {
  if (!value) return "Never";
  return new Date(value).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Admin account management (Super Admin only). All data is live from
 * /api/v1/admin/users; the API enforces every safety rule (no self delete,
 * no self role change, last super admin protected).
 */
export function AdminUsersManager({
  currentAdminId,
  onNotify,
}: {
  currentAdminId: string;
  onNotify: (msg: { type: "ok" | "err"; text: string }) => void;
}) {
  const [items, setItems] = useState<AdminUserItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>(EMPTY_META);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [roleFilter, setRoleFilter] = useState<"" | AdminUserRole>("");
  const [isLoading, setIsLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);

  const [editing, setEditing] = useState<AdminUserItem | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<AdminUserRole>("editor");
  const [permittedModules, setPermittedModules] = useState<string[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  const [resetTarget, setResetTarget] = useState<AdminUserItem | null>(null);
  const [resetPassword, setResetPassword] = useState("");
  const [isResetting, setIsResetting] = useState(false);

  const [pendingDelete, setPendingDelete] = useState<AdminUserItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setIsLoading(true);
      try {
        const res = await fetchAdminUsers({
          page,
          search: search || undefined,
          role: roleFilter || undefined,
        });
        if (!cancelled) {
          setItems(res.items);
          setMeta(res.meta);
        }
      } catch (err) {
        if (!cancelled) {
          onNotify({
            type: "err",
            text: err instanceof Error ? err.message : "Failed to load admin users.",
          });
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [page, search, roleFilter, reloadKey, onNotify]);

  const resetForm = () => {
    setEditing(null);
    setName("");
    setEmail("");
    setPassword("");
    setRole("editor");
    setPermittedModules([]);
  };

  const toggleModulePermission = (moduleKey: string) => {
    setPermittedModules((prev) =>
      prev.includes(moduleKey)
        ? prev.filter((k) => k !== moduleKey)
        : [...prev, moduleKey],
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) {
      onNotify({ type: "err", text: "Name and email are required." });
      return;
    }
    if (!editing && password.length < MIN_PASSWORD_LENGTH) {
      onNotify({
        type: "err",
        text: `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`,
      });
      return;
    }

    setIsSaving(true);
    try {
      if (editing) {
        await updateAdminUser(editing.id, {
          name: name.trim(),
          email: email.trim(),
          // Role is locked for your own account; the API rejects it anyway.
          ...(editing.id === currentAdminId
            ? {}
            : {
                role,
                permitted_modules: role === "super_admin" ? [] : permittedModules,
              }),
        });
        onNotify({ type: "ok", text: `Updated admin "${name.trim()}".` });
      } else {
        await createAdminUser({
          name: name.trim(),
          email: email.trim(),
          password,
          role,
          permitted_modules: role === "super_admin" ? [] : permittedModules,
        });
        onNotify({ type: "ok", text: `Created admin "${name.trim()}".` });
      }
      resetForm();
      reload();
    } catch (err) {
      onNotify({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to save admin user.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const confirmReset = async (e: FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    if (resetPassword.length < MIN_PASSWORD_LENGTH) {
      onNotify({
        type: "err",
        text: `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`,
      });
      return;
    }
    setIsResetting(true);
    try {
      await resetAdminUserPassword(resetTarget.id, resetPassword);
      onNotify({
        type: "ok",
        text: `Password reset for "${resetTarget.name}". They were signed out everywhere.`,
      });
      setResetTarget(null);
      setResetPassword("");
    } catch (err) {
      onNotify({
        type: "err",
        text: err instanceof Error ? err.message : "Password reset failed.",
      });
    } finally {
      setIsResetting(false);
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    const target = pendingDelete;
    setIsDeleting(true);
    try {
      await deleteAdminUser(target.id);
      onNotify({ type: "ok", text: `Deleted admin "${target.name}".` });
      if (editing?.id === target.id) resetForm();
      reload();
    } catch (err) {
      onNotify({
        type: "err",
        text: err instanceof Error ? err.message : "Delete failed.",
      });
    } finally {
      setIsDeleting(false);
      setPendingDelete(null);
    }
  };

  const isEditingSelf = editing?.id === currentAdminId;

  return (
    <div className="animate-panel-enter space-y-5">
      <div className="grid gap-5 lg:grid-cols-[340px_1fr]">
        <form onSubmit={handleSubmit} className="h-fit space-y-4 surface p-5 shadow-xs">
          <h3 className="font-display text-base font-extrabold text-[#102B55]">
            {editing ? "Edit Admin User" : "Add Admin User"}
          </h3>

          <div>
            <label
              htmlFor="admin-user-name"
              className="mb-1 block text-[11px] font-bold uppercase text-slate-500"
            >
              Name *
            </label>
            <input
              id="admin-user-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={100}
              className="min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm font-medium focus:border-[#2563EB] focus:outline-none"
              required
            />
          </div>

          <div>
            <label
              htmlFor="admin-user-email"
              className="mb-1 block text-[11px] font-bold uppercase text-slate-500"
            >
              Email *
            </label>
            <input
              id="admin-user-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              maxLength={254}
              className="min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm font-medium focus:border-[#2563EB] focus:outline-none"
              required
            />
          </div>

          {!editing && (
            <div>
              <label
                htmlFor="admin-user-password"
                className="mb-1 block text-[11px] font-bold uppercase text-slate-500"
              >
                Password * (min {MIN_PASSWORD_LENGTH} characters)
              </label>
              <input
                id="admin-user-password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                maxLength={128}
                className="min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm font-medium focus:border-[#2563EB] focus:outline-none"
                required
              />
            </div>
          )}

          <div>
            <label
              htmlFor="admin-user-role"
              className="mb-1 block text-[11px] font-bold uppercase text-slate-500"
            >
              Role
            </label>
            <select
              id="admin-user-role"
              value={role}
              onChange={(e) => setRole(e.target.value as AdminUserRole)}
              disabled={isEditingSelf}
              className="min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm font-medium disabled:bg-slate-100 disabled:text-slate-500"
            >
              <option value="editor">Editor</option>
              <option value="moderator">Moderator</option>
              <option value="super_admin">Super Admin</option>
            </select>
            {isEditingSelf && (
              <p className="mt-1 text-[11px] text-slate-500">
                You cannot change your own role.
              </p>
            )}
          </div>

          {role !== "super_admin" && !isEditingSelf && (
            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase text-slate-600">
                  Permitted Modules
                </span>
                {permittedModules.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setPermittedModules([])}
                    className="text-[11px] font-semibold text-[#0866F5] hover:underline"
                  >
                    Allow all
                  </button>
                )}
              </div>
              <p className="text-[11px] text-slate-500">
                Leave unchecked to allow all non-user modules, or pick specific sections.
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {ADMIN_MODULE_OPTIONS.map((mod) => (
                  <label
                    key={mod.key}
                    className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-[#102B55]"
                  >
                    <input
                      type="checkbox"
                      checked={permittedModules.includes(mod.key)}
                      onChange={() => toggleModulePermission(mod.key)}
                      className="h-3.5 w-3.5 accent-[#0866F5]"
                    />
                    <span className="truncate">{mod.label}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          <div className="flex gap-2">
            {editing && (
              <button
                type="button"
                onClick={resetForm}
                className="min-h-[42px] rounded-xl border border-slate-200 px-4 text-xs font-bold text-slate-600"
              >
                Cancel
              </button>
            )}
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-full bg-[#102B55] px-4 text-sm font-bold text-white hover:bg-[#0866F5] disabled:opacity-60"
            >
              {isSaving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              <span>{editing ? "Save Changes" : "Add Admin"}</span>
            </button>
          </div>
        </form>

        <section className="surface p-5 shadow-xs">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <div className="relative min-w-[200px] max-w-xs flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    setPage(1);
                    setSearch(searchInput.trim());
                  }
                }}
                placeholder="Search name or email, press Enter"
                className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-[#F5F7FA] pr-3 pl-9 text-sm"
              />
            </div>
            <select
              aria-label="Filter by role"
              value={roleFilter}
              onChange={(e) => {
                setPage(1);
                setRoleFilter(e.target.value as "" | AdminUserRole);
              }}
              className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700"
            >
              <option value="">All roles</option>
              <option value="super_admin">Super Admin</option>
              <option value="editor">Editor</option>
              <option value="moderator">Moderator</option>
            </select>
            <span className="ml-auto rounded-full border border-blue-200 bg-[#EFF7FF] px-3 py-1 text-xs font-bold text-[#0866F5] tabular-nums">
              {meta.total} {meta.total === 1 ? "admin" : "admins"}
            </span>
          </div>

          {isLoading ? (
            <div className="py-12 text-center">
              <Loader2 className="mx-auto h-7 w-7 animate-spin text-[#2563EB]" />
            </div>
          ) : items.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">No admin users found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-xs">
                <thead>
                  <tr className="text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                    <th className="py-2.5 pr-4">Admin</th>
                    <th className="py-2.5 pr-4">Role</th>
                    <th className="py-2.5 pr-4">Last login</th>
                    <th className="py-2.5 pr-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((item) => {
                    const isSelf = item.id === currentAdminId;
                    return (
                      <tr key={item.id} className="text-sm">
                        <td className="py-3 pr-4">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-bold text-[#102B55]">{item.name}</p>
                            {isSelf && (
                              <span className="rounded bg-[#EFF7FF] px-2 py-0.5 text-[11px] font-bold text-[#2563EB]">
                                You
                              </span>
                            )}
                            {item.two_factor_enabled && (
                              <span className="rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                                2FA
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500">{item.email}</p>
                        </td>
                        <td className="py-3 pr-4">
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                              item.role === "super_admin"
                                ? "border-blue-200 bg-blue-50 text-blue-700"
                                : item.role === "moderator"
                                  ? "border-amber-200 bg-amber-50 text-amber-800"
                                  : "border-slate-200 bg-slate-100 text-slate-600"
                            }`}
                          >
                            {ROLE_LABELS[item.role] ?? item.role}
                          </span>
                          {item.role !== "super_admin" && (
                            <p className="mt-1 text-[11px] text-slate-500">
                              {item.permitted_modules?.length
                                ? `${item.permitted_modules.length} module${item.permitted_modules.length === 1 ? "" : "s"}`
                                : "All editor modules"}
                            </p>
                          )}
                        </td>
                        <td className="py-3 pr-4 text-xs text-slate-600">
                          {formatDateTime(item.last_login_at)}
                        </td>
                        <td className="py-3 pr-3 text-right">
                          <div className="inline-flex shrink-0 items-center gap-1.5">
                            <button
                              type="button"
                              title="Edit"
                              aria-label={`Edit ${item.name}`}
                              onClick={() => {
                                setEditing(item);
                                setName(item.name);
                                setEmail(item.email);
                                setRole(item.role);
                                setPermittedModules(item.permitted_modules ?? []);
                                setPassword("");
                              }}
                              className="rounded-lg border border-slate-200 p-1.5 text-[#102B55] hover:bg-slate-50"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            {!isSelf && (
                              <>
                                <button
                                  type="button"
                                  title="Reset password"
                                  aria-label={`Reset password for ${item.name}`}
                                  onClick={() => {
                                    setResetTarget(item);
                                    setResetPassword("");
                                  }}
                                  className="rounded-lg border border-slate-200 p-1.5 text-amber-600 hover:bg-amber-50"
                                >
                                  <KeyRound className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  title="Delete"
                                  aria-label={`Delete ${item.name}`}
                                  onClick={() => setPendingDelete(item)}
                                  className="rounded-lg border border-slate-200 p-1.5 text-red-600 hover:bg-red-50"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {meta.last_page > 1 && (
            <div className="flex items-center justify-between pt-4 text-xs text-slate-600 tabular-nums">
              <span>
                Page {meta.current_page} of {meta.last_page}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={meta.current_page <= 1}
                  onClick={() => setPage(meta.current_page - 1)}
                  className="rounded-full border border-slate-300 bg-white/70 px-3.5 py-1 font-semibold hover:bg-white disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={meta.current_page >= meta.last_page}
                  onClick={() => setPage(meta.current_page + 1)}
                  className="rounded-full border border-slate-300 bg-white/70 px-3.5 py-1 font-semibold hover:bg-white disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      {resetTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Reset admin password"
          className="fixed inset-0 z-50 grid place-items-center bg-slate-900/50 p-4"
        >
          <form
            onSubmit={confirmReset}
            className="w-full max-w-sm space-y-4 rounded-2xl bg-white p-5 shadow-xl"
          >
            <h3 className="font-display text-base font-extrabold text-[#102B55]">
              Reset password for {resetTarget.name}
            </h3>
            <p className="text-xs text-slate-600">
              They will be signed out on every device and must use the new password.
            </p>
            <input
              type="password"
              autoComplete="new-password"
              value={resetPassword}
              onChange={(e) => setResetPassword(e.target.value)}
              placeholder={`New password (min ${MIN_PASSWORD_LENGTH} characters)`}
              maxLength={128}
              className="min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm font-medium focus:border-[#2563EB] focus:outline-none"
              autoFocus
              required
            />
            <div className="flex gap-2">
              <button
                type="button"
                disabled={isResetting}
                onClick={() => {
                  setResetTarget(null);
                  setResetPassword("");
                }}
                className="min-h-[42px] rounded-xl border border-slate-200 px-4 text-xs font-bold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isResetting}
                className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-full bg-[#102B55] px-4 text-sm font-bold text-white hover:bg-[#0866F5] disabled:opacity-60"
              >
                {isResetting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Reset password</span>
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        busy={isDeleting}
        title="Delete this admin?"
        message={`"${pendingDelete?.name ?? ""}" (${pendingDelete?.email ?? ""}) will be permanently deleted from the database and signed out everywhere. This cannot be undone.`}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
}
