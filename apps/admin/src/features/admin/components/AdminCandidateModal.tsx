"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Loader2, Save, X } from "lucide-react";
import type { MasterLookups } from "@/lib/api-client";
import {
  createAdminCandidate,
  fetchAdminCandidateDetail,
  updateAdminCandidate,
  type AdminCandidateItem,
} from "../services/admin.service";

interface AdminCandidateModalProps {
  initialCandidate: AdminCandidateItem | null;
  lookups: MasterLookups;
  onClose: () => void;
  onSaved: (message: string) => void;
}

export function AdminCandidateModal({
  initialCandidate,
  lookups,
  onClose,
  onSaved,
}: AdminCandidateModalProps) {
  const isEdit = Boolean(initialCandidate);
  const [name, setName] = useState(initialCandidate?.name ?? "");
  const [email, setEmail] = useState(initialCandidate?.email ?? "");
  const [phone, setPhone] = useState("");
  const [status, setStatus] = useState<"active" | "blocked">(
    initialCandidate?.status ?? "active",
  );
  const [stateId, setStateId] = useState(() => {
    if (!initialCandidate?.domicile_state) return "";
    return (
      lookups.states.find((s) => s.name === initialCandidate.domicile_state)?.id ?? ""
    );
  });
  const [categoryId, setCategoryId] = useState(() => {
    if (!initialCandidate?.category) return "";
    return (
      lookups.categories.find((c) => c.name === initialCandidate.category)?.id ?? ""
    );
  });
  const [gender, setGender] = useState<"" | "male" | "female" | "other">("");
  const [loadingDetail, setLoadingDetail] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!initialCandidate) return;
    let active = true;
    fetchAdminCandidateDetail(initialCandidate.id)
      .then((detail) => {
        if (!active) return;
        setName(detail.name ?? "");
        setEmail(detail.email ?? "");
        const basic = detail.basic as Record<string, unknown>;
        if (typeof basic.mobile === "string") setPhone(basic.mobile);
        if (
          basic.gender === "male" ||
          basic.gender === "female" ||
          basic.gender === "other"
        ) {
          setGender(basic.gender);
        }
        if (typeof basic.domicile_state === "string") {
          const matchedState = lookups.states.find(
            (s) => s.name === basic.domicile_state,
          );
          if (matchedState) setStateId(matchedState.id);
        }
        if (typeof basic.category === "string") {
          const matchedCat = lookups.categories.find(
            (c) => c.name === basic.category,
          );
          if (matchedCat) setCategoryId(matchedCat.id);
        }
      })
      .catch(() => {
        // Keep basic row fields if detail load fails
      })
      .finally(() => {
        if (active) setLoadingDetail(false);
      });
    return () => {
      active = false;
    };
  }, [initialCandidate, lookups.categories, lookups.states]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.trim() || null,
        domicile_state_id: stateId || null,
        category_id: categoryId || null,
        gender: gender || null,
        status,
      };
      if (initialCandidate) {
        await updateAdminCandidate(initialCandidate.id, payload);
        onSaved(`Updated candidate ${payload.email}.`);
      } else {
        await createAdminCandidate(payload);
        onSaved(`Created candidate ${payload.email}.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save candidate.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isEdit ? "Edit candidate" : "Add candidate"}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h2 className="font-display text-base font-extrabold text-[#102B55]">
              {isEdit ? "Edit Candidate" : "Add New Candidate"}
            </h2>
            <p className="text-xs text-slate-500">
              Updates candidate record directly in the database.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="rounded-full border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {loadingDetail ? (
          <div className="flex items-center justify-center gap-2 py-8 text-xs text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin text-[#0866F5]" />
            Loading candidate profile...
          </div>
        ) : (
          <>
            {error && (
              <p
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700"
              >
                {error}
              </p>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="text-[11px] font-bold uppercase text-[#102B55]">
                  Full Name *
                </span>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="min-h-[40px] w-full rounded-xl border border-slate-200 px-3 text-sm text-[#102B55]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-bold uppercase text-[#102B55]">
                  Email Address *
                </span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="min-h-[40px] w-full rounded-xl border border-slate-200 px-3 text-sm text-[#102B55]"
                />
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="text-[11px] font-bold uppercase text-[#102B55]">
                  Mobile Number
                </span>
                <input
                  type="text"
                  value={phone}
                  placeholder="+91 ..."
                  onChange={(e) => setPhone(e.target.value)}
                  className="min-h-[40px] w-full rounded-xl border border-slate-200 px-3 text-sm text-[#102B55]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-bold uppercase text-[#102B55]">
                  Account Status
                </span>
                <select
                  value={status}
                  onChange={(e) =>
                    setStatus(e.target.value === "blocked" ? "blocked" : "active")
                  }
                  className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-[#102B55]"
                >
                  <option value="active">Active</option>
                  <option value="blocked">Blocked</option>
                </select>
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block space-y-1">
                <span className="text-[11px] font-bold uppercase text-[#102B55]">
                  Domicile State
                </span>
                <select
                  value={stateId}
                  onChange={(e) => setStateId(e.target.value)}
                  className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs text-[#102B55]"
                >
                  <option value="">Not Set</option>
                  {lookups.states.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-bold uppercase text-[#102B55]">
                  Category
                </span>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs text-[#102B55]"
                >
                  <option value="">Not Set</option>
                  {lookups.categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-bold uppercase text-[#102B55]">
                  Gender
                </span>
                <select
                  value={gender}
                  onChange={(e) =>
                    setGender(
                      e.target.value as "" | "male" | "female" | "other",
                    )
                  }
                  className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs text-[#102B55]"
                >
                  <option value="">Not Set</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="other">Other</option>
                </select>
              </label>
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={onClose}
                className="rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-[#102B55] hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#102B55] px-5 py-2 text-xs font-bold text-white hover:bg-[#0866F5] disabled:opacity-60"
              >
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                <span>{isEdit ? "Save Changes" : "Create Candidate"}</span>
              </button>
            </div>
          </>
        )}
      </form>
    </div>
  );
}
