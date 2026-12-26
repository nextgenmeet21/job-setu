"use client";

import { useState, type FormEvent } from "react";
import { Eye, EyeOff, Loader2, ShieldCheck } from "lucide-react";
import { AuthApiError } from "@/lib/api-client";
import {
  changeAdminPassword,
  disableAdminTwoFactor,
  enableAdminTwoFactor,
  setupAdminTwoFactor,
  updateAdminProfile,
  type AdminProfile,
} from "@/features/admin/services/admin.service";

type Notice = { type: "ok" | "err"; text: string } | null;

const inputCls =
  "w-full px-3.5 py-2.5 text-base sm:text-sm text-[#0B192C] outline-none";
const buttonCls =
  "inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-[#0B192C] px-6 py-2.5 text-xs font-bold text-white transition hover:bg-[#2563EB] disabled:opacity-60";
const cardCls =
  "space-y-4 surface p-5 sm:p-6 shadow-xs";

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
  type,
  ...props
}: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const [visible, setVisible] = useState(false);
  const isPassword = type === "password";
  return (
    <label className="block space-y-1.5">
      <span className="text-[11px] font-bold uppercase tracking-wide text-slate-600">{label}</span>
      <span className="relative block">
        <input
          className={`${inputCls} ${isPassword ? "pr-11" : ""}`}
          required
          type={isPassword && visible ? "text" : type}
          {...props}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? "Hide password" : "Show password"}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#0B192C]"
          >
            {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        )}
      </span>
    </label>
  );
}

function TwoFactorCard({
  enabled,
  onChange,
}: {
  enabled: boolean;
  onChange: (enabled: boolean) => void;
}) {
  const [setup, setSetup] = useState<{ secret: string; otpauth_url: string } | null>(null);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  async function run(action: () => Promise<void>, fallback: string) {
    setNotice(null);
    setBusy(true);
    try {
      await action();
    } catch (err) {
      setNotice({ type: "err", text: errorText(err, fallback) });
    } finally {
      setBusy(false);
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (enabled) {
      void run(async () => {
        await disableAdminTwoFactor(password);
        setPassword("");
        onChange(false);
        setNotice({ type: "ok", text: "Two-factor authentication turned off." });
      }, "Could not turn off two-factor authentication.");
    } else if (setup) {
      void run(async () => {
        await enableAdminTwoFactor(code);
        setSetup(null);
        setCode("");
        onChange(true);
        setNotice({ type: "ok", text: "Two-factor authentication turned on." });
      }, "Could not verify the code.");
    } else {
      void run(async () => setSetup(await setupAdminTwoFactor()), "Could not start setup.");
    }
  }

  return (
    <form onSubmit={submit} className={`${cardCls} lg:col-span-2`}>
      <h2 className="text-lg font-extrabold text-[#0B192C]">Two-factor authentication</h2>
      <p className="text-sm text-slate-600">
        {enabled
          ? "On. Signing in needs a code from your authenticator app."
          : "Off. Turn it on to require an authenticator app code at sign in."}
      </p>

      {!enabled && setup && (
        <div className="space-y-3">
          <p className="text-sm text-slate-600">
            In Google Authenticator or a similar app, add an account with this setup key
            (time based), then enter the 6-digit code it shows.
          </p>
          <code className="block select-all break-all rounded-[14px] border border-slate-300/60 bg-slate-100/70 px-3.5 py-2.5 text-sm text-[#0B192C]">
            {setup.secret}
          </code>
          <a href={setup.otpauth_url} className="inline-block text-xs font-bold text-[#2563EB] underline">
            Open in authenticator app on this device
          </a>
          <Field label="6-digit code" type="text" inputMode="numeric" autoComplete="one-time-code"
            pattern="[0-9]{6}" maxLength={6} value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
        </div>
      )}

      {enabled && (
        <Field label="Password (to turn off)" type="password" autoComplete="current-password"
          value={password} onChange={(e) => setPassword(e.target.value)} />
      )}

      <NoticeLine notice={notice} />
      <button type="submit" disabled={busy} className={buttonCls}>
        {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
        {enabled ? "Turn off 2FA" : setup ? "Verify and turn on" : "Set up 2FA"}
      </button>
    </form>
  );
}

export function AdminProfileSettings({
  admin,
  onUpdated,
  onTwoFactorChange,
}: {
  admin: AdminProfile;
  onUpdated: (changes: { name: string; email: string }) => void;
  onTwoFactorChange?: (enabled: boolean) => void;
}) {
  const [twoFactor, setTwoFactor] = useState(admin.two_factor_enabled);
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
        <h2 className="text-lg font-extrabold text-[#0B192C]">Account details</h2>
        <div className="flex justify-center py-2">
          <span
            aria-hidden="true"
            className="grid h-24 w-24 place-items-center rounded-full bg-[#0B192C] text-4xl font-extrabold text-white shadow-[0_14px_30px_-14px_rgba(11,25,44,0.7)]"
          >
            {(name.trim() || email).charAt(0).toUpperCase()}
          </span>
        </div>
        <Field label="Full name" value={name} maxLength={100} autoComplete="name"
          onChange={(e) => setName(e.target.value)} />
        <Field label="Email (used to sign in)" type="email" value={email} autoComplete="email"
          onChange={(e) => setEmail(e.target.value)} />
        <div className="space-y-1.5">
          <span className="text-[11px] font-bold uppercase tracking-wide text-slate-600">Role</span>
          <div className="flex items-center justify-between rounded-[14px] border border-slate-300/60 bg-slate-100/70 px-3.5 py-2.5 text-sm text-[#0B192C]">
            <span>Super Administrator</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
              <ShieldCheck className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
              Super Admin
            </span>
          </div>
        </div>
        <NoticeLine notice={profileNotice} />
        <button type="submit" disabled={savingProfile} className={buttonCls}>
          {savingProfile && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          Save changes
        </button>
      </form>

      <form onSubmit={savePassword} className={cardCls}>
        <h2 className="text-lg font-extrabold text-[#0B192C]">Change password</h2>
        <Field label="Current password" type="password" value={current} autoComplete="current-password"
          onChange={(e) => setCurrent(e.target.value)} />
        <Field label="New password" type="password" value={next} autoComplete="new-password" maxLength={128}
          onChange={(e) => setNext(e.target.value)} />
        <Field label="Confirm new password" type="password" value={confirm} autoComplete="new-password" maxLength={128}
          onChange={(e) => setConfirm(e.target.value)} />
        <p className="text-xs text-slate-500">Use at least 12 characters.</p>
        <NoticeLine notice={passwordNotice} />
        <button type="submit" disabled={savingPassword} className={buttonCls}>
          {savingPassword && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          Update Password
        </button>
      </form>

      <TwoFactorCard
        enabled={twoFactor}
        onChange={(enabled) => {
          setTwoFactor(enabled);
          onTwoFactorChange?.(enabled);
        }}
      />
    </div>
  );
}
