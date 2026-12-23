"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Edit3, Loader2, Plus, Search, Trash2 } from "lucide-react";
import { ConfirmDialog } from "./ConfirmDialog";
import type { MasterLookups } from "@/lib/api-client";
import {
  createAdminMasterItem,
  deleteAdminMasterItem,
  fetchAdminMasterItems,
  updateAdminMasterItem,
  type AdminMasterItem,
  type AdminMasterResource,
} from "@/features/admin/services/admin.service";

export const MASTER_RESOURCES: Array<{
  key: AdminMasterResource;
  label: string;
  singular: string;
}> = [
  { key: "skills", label: "Skills", singular: "Skill" },
  { key: "certifications", label: "Certifications", singular: "Certification" },
  { key: "job-roles", label: "IT Job Roles", singular: "IT Job Role" },
  { key: "degrees", label: "Degrees", singular: "Degree" },
  { key: "specialisations", label: "Specialisations", singular: "Specialisation" },
  { key: "qualification-levels", label: "Qual. Levels", singular: "Qualification Level" },
  { key: "categories", label: "Categories", singular: "Category" },
  { key: "states", label: "States & UTs", singular: "State" },
  { key: "cities", label: "Cities", singular: "City" },
  { key: "organisation-types", label: "Org Sectors", singular: "Organisation Sector" },
];

export function MasterDataManager({
  lookups,
  onMutated,
  onNotify,
  selectedResource = "skills",
}: {
  lookups: MasterLookups;
  onMutated: () => Promise<void>;
  onNotify: (msg: { type: "ok" | "err"; text: string }) => void;
  selectedResource?: AdminMasterResource;
}) {
  const resource = selectedResource;
  const [items, setItems] = useState<AdminMasterItem[]>([]);
  const [search, setSearch] = useState("");
  const [includeInactive, setIncludeInactive] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [issuingAuthority, setIssuingAuthority] = useState("");
  const [sortOrder, setSortOrder] = useState("0");
  const [stateId, setStateId] = useState(lookups.states[0]?.id ?? "");
  const [degreeId, setDegreeId] = useState(lookups.degrees[0]?.id ?? "");
  const [qualLevelId, setQualLevelId] = useState(
    lookups.qualification_levels[0]?.id ?? "",
  );
  const [relaxationYears, setRelaxationYears] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<AdminMasterItem | null>(
    null,
  );
  const [isDeleting, setIsDeleting] = useState(false);

  const loadItems = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetchAdminMasterItems(resource, {
        search,
        include_inactive: includeInactive,
      });
      setItems(res.items);
    } catch (err) {
      onNotify({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to load master records.",
      });
    } finally {
      setIsLoading(false);
    }
  }, [resource, search, includeInactive, onNotify]);

  useEffect(() => {
    let cancelled = false;
    async function syncItems() {
      try {
        const res = await fetchAdminMasterItems(resource, {
          search,
          include_inactive: includeInactive,
        });
        if (!cancelled) {
          setItems(res.items);
          setIsLoading(false);
        }
      } catch (err) {
        if (!cancelled) {
          setIsLoading(false);
          onNotify({
            type: "err",
            text:
              err instanceof Error
                ? err.message
                : "Failed to load master records.",
          });
        }
      }
    }
    void syncItems();
    return () => {
      cancelled = true;
    };
  }, [resource, search, includeInactive, onNotify]);

  const resetForm = () => {
    setEditingId(null);
    setName("");
    setCode("");
    setIssuingAuthority("");
    setSortOrder("0");
    setRelaxationYears("");
    setIsActive(true);
  };

  const activeMeta = MASTER_RESOURCES.find((r) => r.key === resource)!;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      onNotify({ type: "err", text: `${activeMeta.singular} name is required.` });
      return;
    }
    if (resource === "categories" && !code.trim()) {
      onNotify({ type: "err", text: "Category code (e.g. GEN, OBC) is required." });
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        name: name.trim(),
        code: resource === "categories" || resource === "states" ? code.trim() || null : null,
        issuing_authority:
          resource === "certifications" ? issuingAuthority.trim() || null : null,
        sort_order:
          resource === "qualification-levels"
            ? Number.parseInt(sortOrder, 10) || 0
            : null,
        state_id: resource === "cities" ? stateId || null : null,
        degree_id: resource === "specialisations" ? degreeId || null : null,
        qualification_level_id:
          resource === "degrees" ? qualLevelId || null : null,
        relaxation_years:
          resource === "categories" && relaxationYears !== "" ? Number(relaxationYears) : null,
        is_active: isActive,
      };

      if (editingId) {
        await updateAdminMasterItem(resource, editingId, payload);
        onNotify({ type: "ok", text: `Updated ${activeMeta.singular} "${name.trim()}".` });
      } else {
        await createAdminMasterItem(resource, payload);
        onNotify({ type: "ok", text: `Added ${activeMeta.singular} "${name.trim()}".` });
      }
      resetForm();
      await Promise.all([loadItems(), onMutated()]);
    } catch (err) {
      onNotify({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to save record.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    const item = pendingDelete;
    setIsDeleting(true);
    try {
      await deleteAdminMasterItem(resource, item.id);
      onNotify({ type: "ok", text: `Deleted "${item.name}".` });
      if (editingId === item.id) resetForm();
      await Promise.all([loadItems(), onMutated()]);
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

  return (
    <div className="animate-panel-enter space-y-5">
      <div className="grid gap-5 lg:grid-cols-[340px_1fr]">
        {/* Create / Edit Form */}
        <form
          onSubmit={handleSubmit}
          className="h-fit space-y-4 surface p-5 shadow-xs"
        >
          <h3 className="font-display text-base font-extrabold text-[#102B55]">
            {editingId ? `Edit ${activeMeta.singular}` : `Add ${activeMeta.singular}`}
          </h3>

          <div>
            <label
              htmlFor="master-name"
              className="mb-1 block text-[11px] font-bold uppercase text-slate-500"
            >
              Name *
            </label>
            <input
              id="master-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={`Enter ${activeMeta.singular.toLowerCase()} name`}
              className="min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm font-medium focus:border-[#2563EB] focus:outline-none"
              required
            />
          </div>

          {(resource === "categories" || resource === "states") && (
            <div>
              <label
                htmlFor="master-code"
                className="mb-1 block text-[11px] font-bold uppercase text-slate-500"
              >
                Code {resource === "categories" ? "*" : "(e.g. GJ, DL)"}
              </label>
              <input
                id="master-code"
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder={resource === "categories" ? "OBC" : "GJ"}
                maxLength={10}
                className="min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm font-bold uppercase focus:border-[#2563EB] focus:outline-none"
              />
            </div>
          )}

          {resource === "categories" && (
            <label className="block">
              <span className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                Default age relaxation (years)
              </span>
              <input
                type="number"
                min={0}
                max={50}
                step={1}
                value={relaxationYears}
                onChange={(e) => setRelaxationYears(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm font-medium"
              />
            </label>
          )}

          {resource === "certifications" && (
            <div>
              <label
                htmlFor="master-auth"
                className="mb-1 block text-[11px] font-bold uppercase text-slate-500"
              >
                Issuing Authority
              </label>
              <input
                id="master-auth"
                type="text"
                value={issuingAuthority}
                onChange={(e) => setIssuingAuthority(e.target.value)}
                placeholder="e.g., NIELIT / AWS / Cisco"
                className="min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm font-medium focus:border-[#2563EB] focus:outline-none"
              />
            </div>
          )}

          {resource === "qualification-levels" && (
            <div>
              <label
                htmlFor="master-sort"
                className="mb-1 block text-[11px] font-bold uppercase text-slate-500"
              >
                Sort Order
              </label>
              <input
                id="master-sort"
                type="number"
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm font-medium"
              />
            </div>
          )}

          {resource === "cities" && (
            <div>
              <label
                htmlFor="master-state"
                className="mb-1 block text-[11px] font-bold uppercase text-slate-500"
              >
                State *
              </label>
              <select
                id="master-state"
                value={stateId}
                onChange={(e) => setStateId(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm font-medium"
              >
                {lookups.states.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {resource === "degrees" && (
            <div>
              <label
                htmlFor="master-ql"
                className="mb-1 block text-[11px] font-bold uppercase text-slate-500"
              >
                Qualification Level
              </label>
              <select
                id="master-ql"
                value={qualLevelId}
                onChange={(e) => setQualLevelId(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm font-medium"
              >
                <option value="">None</option>
                {lookups.qualification_levels.map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {resource === "specialisations" && (
            <div>
              <label
                htmlFor="master-deg"
                className="mb-1 block text-[11px] font-bold uppercase text-slate-500"
              >
                Parent Degree
              </label>
              <select
                id="master-deg"
                value={degreeId}
                onChange={(e) => setDegreeId(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm font-medium"
              >
                <option value="">All / Generic</option>
                {lookups.degrees.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <label className="inline-flex items-center gap-2 text-xs font-bold text-[#102B55]">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300"
            />
            <span>Active (visible in candidate & job dropdowns)</span>
          </label>

          <div className="flex gap-2">
            {editingId && (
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
              <span>{editingId ? "Save Changes" : `Add ${activeMeta.singular}`}</span>
            </button>
          </div>
        </form>

        {/* Records Table */}
        <section className="surface p-5 shadow-xs">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="relative min-w-[200px] flex-1 max-w-xs">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={`Search ${activeMeta.label.toLowerCase()}...`}
                className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-[#F5F7FA] pr-3 pl-9 text-sm"
              />
            </div>
            <span className="rounded-full border border-blue-200 bg-[#EFF7FF] px-3 py-1 text-xs font-bold text-[#0866F5] tabular-nums">
              {items.length} {items.length === 1 ? "entry" : "entries"}
            </span>
            <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-600">
              <input
                type="checkbox"
                checked={includeInactive}
                onChange={(e) => setIncludeInactive(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300"
              />
              <span>Show Inactive</span>
            </label>
          </div>

          {isLoading ? (
            <div className="py-12 text-center">
              <Loader2 className="mx-auto h-7 w-7 animate-spin text-[#2563EB]" />
            </div>
          ) : items.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              No {activeMeta.label.toLowerCase()} found.
            </p>
          ) : (
            <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-xs">
              <thead>
                <tr className="text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                  <th className="py-2.5 pr-4">{activeMeta.singular} name</th>
                  <th className="py-2.5 pr-4">Sort order</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5 pr-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
              {items.map((item) => (
                <tr key={item.id} className="text-sm">
                  <td className="py-3 pr-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-bold text-[#102B55]">{item.name}</p>
                      {item.code && (
                        <span className="rounded bg-[#EFF7FF] px-2 py-0.5 text-[11px] font-bold text-[#2563EB]">
                          {item.code}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500">
                      {[
                        item.issuing_authority,
                        item.relaxation_years != null
                          ? `+${item.relaxation_years} years age relaxation`
                          : null,
                        item.state_name,
                        item.degree_name,
                        item.qualification_level_name,
                        item.slug ? `/${item.slug}` : null,
                      ]
                        .filter(Boolean)
                        .join(" • ") || "Active lookup entry"}
                    </p>
                  </div>

                  </td>
                  <td className="py-3 pr-4 text-slate-700">{item.sort_order ?? 0}</td>
                  <td className="py-3 pr-4">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                        item.is_active
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : "border-slate-200 bg-slate-100 text-slate-500"
                      }`}
                    >
                      {item.is_active ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="py-3 pr-3 text-right">
                  <div className="inline-flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      title="Edit"
                      onClick={() => {
                        setEditingId(item.id);
                        setName(item.name);
                        setCode(item.code ?? "");
                        setIssuingAuthority(item.issuing_authority ?? "");
                        setSortOrder(String(item.sort_order ?? 0));
                        if (item.state_id) setStateId(item.state_id);
                        if (item.degree_id) setDegreeId(item.degree_id);
                        if (item.qualification_level_id)
                          setQualLevelId(item.qualification_level_id);
                        setRelaxationYears(item.relaxation_years?.toString() ?? "");
                        setIsActive(item.is_active);
                      }}
                      className="rounded-lg border border-slate-200 p-1.5 text-[#102B55] hover:bg-slate-50"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Delete"
                      onClick={() => setPendingDelete(item)}
                      className="rounded-lg border border-slate-200 p-1.5 text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  </td>
                </tr>
              ))}
              </tbody>
            </table>
            </div>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={pendingDelete !== null}
        busy={isDeleting}
        title={`Delete this ${activeMeta.singular.toLowerCase()}?`}
        message={`"${pendingDelete?.name ?? ""}" will be permanently deleted from the database. This cannot be undone. You can't delete it while it is still in use.`}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
}
