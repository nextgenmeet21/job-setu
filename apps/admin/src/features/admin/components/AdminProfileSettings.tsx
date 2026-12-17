"use client";

import { useState, type FormEvent } from "react";
import { KeyRound, Loader2, UserRound } from "lucide-react";
import { AuthApiError } from "@/lib/api-client";
import {
  changeAdminPassword,
  updateAdminProfile,
  type AdminProfile,
} from "@/features/admin/services/admin.service";

type Notice = { type: "ok" | "err"; text: string } | null;

const inputCls =
  "w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base sm:text-sm text-[#102B55] outline-none transition focus:border-[#0866F5] focus:ring-4 focus:ring-[#0866F5]/10";
const buttonCls =
  "inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-[#0866F5] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#0654CC] disabled:opacity-60";
const cardCls =
  "space-y-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs";

function errorText(err: unknown, fallback: string) {
  if (err instanceof AuthApiError) return err.fieldErrors[0]?.message || err.message;
  return fallback;
}

function NoticeLine({ notice }: { notice: Notice }) {
  if (!notice) return null;
  return (
    <p
      role="status"
      className={`rounded-xl border px-3.5 py-2.5 text-xs ${
        notice.type === "ok"
          ? "border-emerald-200 bg-emerald-50 text-emerald-900"
          : "border-red-200 bg-red-50 text-red-800"
      }`}
    >
      {notice.text}
    </p>
  );
}

function Field({
  label,
  ...props
}: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block space-y-1.5">
      <span className="text-xs font-semibold text-slate-700">{label}</span>
      <input className={inputCls} required {...props} />
    </label>
  );
}

export function AdminProfileSettings({
  admin,
  onUpdated,
}: {
  admin: AdminProfile;
  onUpdated: (changes: { name: string; email: string }) => void;
}) {
  const [name, setName] = useState(admin.name);
  const [email, setEmail] = useState(admin.email);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileNotice, setProfileNotice] = useState<Notice>(null);

  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordNotice, setPasswordNotice] = useState<Notice>(null);

  async function saveProfile(e: FormEvent) {
    e.preventDefault();
    setProfileNotice(null);
    if (!name.trim()) {
      setProfileNotice({ type: "err", text: "Name cannot be empty." });
      return;
    }
    setSavingProfile(true);
    try {
      const updated = await updateAdminProfile({
        name: name.trim(),
        email: email.trim().toLowerCase(),
      });
      setName(updated.name);
      setEmail(updated.email);
      onUpdated({ name: updated.name, email: updated.email });
      setProfileNotice({ type: "ok", text: "Profile updated." });
    } catch (err) {
      setProfileNotice({ type: "err", text: errorText(err, "Could not update profile.") });
    } finally {
      setSavingProfile(false);
    }
  }

  async function savePassword(e: FormEvent) {
    e.preventDefault();
    setPasswordNotice(null);
    if (next.length < 12) {
      setPasswordNotice({ type: "err", text: "New password must be at least 12 characters." });
      return;
    }
    if (next !== confirm) {
      setPasswordNotice({ type: "err", text: "New passwords do not match." });
      return;
    }
    setSavingPassword(true);
    try {
      await changeAdminPassword({
        current_password: current,
        new_password: next,
        confirm_new_password: confirm,
      });
      setCurrent("");
      setNext("");
      setConfirm("");
      setPasswordNotice({ type: "ok", text: "Password changed." });
    } catch (err) {
      setPasswordNotice({ type: "err", text: errorText(err, "Could not change password.") });
    } finally {
      setSavingPassword(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start">
      <form onSubmit={saveProfile} className={cardCls}>
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EFF7FF] text-[#0866F5]">
            <UserRound className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-sm font-bold text-[#102B55]">Personal details</h2>
            <p className="text-xs text-slate-600">Your name and login email.</p>
          </div>
        </div>
        <Field label="Full name" value={name} maxLength={100} autoComplete="name"
          onChange={(e) => setName(e.target.value)} />
        <Field label="Email (used to sign in)" type="email" value={email} autoComplete="email"
          onChange={(e) => setEmail(e.target.value)} />
        <NoticeLine notice={profileNotice} />
        <button type="submit" disabled={savingProfile} className={buttonCls}>
          {savingProfile && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          Save changes
        </button>
      </form>

      <form onSubmit={savePassword} className={cardCls}>
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-800">
            <KeyRound className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-sm font-bold text-[#102B55]">Change password</h2>
            <p className="text-xs text-slate-600">Use at least 12 characters.</p>
          </div>
        </div>
        <Field label="Current password" type="password" value={current} autoComplete="current-password"
          onChange={(e) => setCurrent(e.target.value)} />
        <Field label="New password" type="password" value={next} autoComplete="new-password" maxLength={128}
          onChange={(e) => setNext(e.target.value)} />
        <Field label="Confirm new password" type="password" value={confirm} autoComplete="new-password" maxLength={128}
          onChange={(e) => setConfirm(e.target.value)} />
        <NoticeLine notice={passwordNotice} />
        <button type="submit" disabled={savingPassword} className={buttonCls}>
          {savingPassword && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          Change password
        </button>
      </form>
    </div>
  );
}
