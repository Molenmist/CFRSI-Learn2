"use client";
import { useState } from "react";
import { signOut } from "next-auth/react";
import { changePasswordSchema, } from "@/lib/validation/auth";
import { preferencesSchema } from "@/lib/validation/profile";
import { deleteAccountSchema } from "@/lib/validation/account";
import { Field, Status, sendJson, inputClass, buttonClass } from "./fields";

export function ChangePasswordForm() {
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null); setOk(null);
    const form = e.currentTarget;
    const f = new FormData(form);
    const parsed = changePasswordSchema.safeParse({ currentPassword: f.get("currentPassword"), newPassword: f.get("newPassword") });
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? "Check your details.");
    setPending(true);
    const r = await sendJson("/api/account/password", "POST", parsed.data);
    setPending(false);
    if (!r.ok) return setError(r.message);
    form.reset();
    setOk("Password changed.");
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
      <h2 className="text-lg font-bold">Change password</h2>
      <Field id="currentPassword" label="Current password"><input id="currentPassword" name="currentPassword" type="password" autoComplete="current-password" required className={inputClass} /></Field>
      <Field id="newPassword" label="New password"><input id="newPassword" name="newPassword" type="password" autoComplete="new-password" required className={inputClass} /></Field>
      <Status error={error} ok={ok} />
      <button type="submit" disabled={pending} className={buttonClass}>{pending ? "Saving..." : "Change password"}</button>
    </form>
  );
}

function applyTheme(theme: "LIGHT" | "DARK" | "SYSTEM") {
  const dark = theme === "DARK" || (theme === "SYSTEM" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
}

export function ThemeForm({ initial }: { initial: "LIGHT" | "DARK" | "SYSTEM" }) {
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  async function onChange(value: string) {
    setError(null); setOk(null);
    const parsed = preferencesSchema.safeParse({ theme: value });
    if (!parsed.success) return setError("Choose a valid theme.");
    const r = await sendJson("/api/account/preferences", "PUT", parsed.data);
    if (!r.ok) return setError(r.message);
    applyTheme(parsed.data.theme);
    setOk("Theme saved.");
  }

  return (
    <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6">
      <h2 className="text-lg font-bold">Appearance</h2>
      <Field id="theme" label="Theme">
        <select id="theme" defaultValue={initial} onChange={(e) => void onChange(e.target.value)} className={inputClass}>
          <option value="SYSTEM">System</option>
          <option value="LIGHT">Light</option>
          <option value="DARK">Dark</option>
        </select>
      </Field>
      <Status error={error} ok={ok} />
    </div>
  );
}

export function PrivacyForm({ initial }: { initial: "PUBLIC" | "PRIVATE" }) {
  const [value, setValue] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  async function toggle(next: "PUBLIC" | "PRIVATE") {
    setError(null); setOk(null);
    const r = await sendJson("/api/account/privacy", "PUT", { profileVisibility: next });
    if (!r.ok) return setError(r.message);
    setValue(next);
    setOk(next === "PUBLIC" ? "Your profile is now public." : "Your profile is now private.");
  }

  return (
    <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6">
      <h2 className="text-lg font-bold">Privacy</h2>
      <label className="flex items-center gap-3 text-sm">
        <input type="checkbox" checked={value === "PUBLIC"} onChange={(e) => void toggle(e.target.checked ? "PUBLIC" : "PRIVATE")} />
        Make my profile public
      </label>
      <Status error={error} ok={ok} />
    </div>
  );
}

export function DeleteAccountForm() {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const f = new FormData(e.currentTarget);
    const parsed = deleteAccountSchema.safeParse({ password: f.get("password"), confirmation: f.get("confirmation") });
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? "Check your details.");
    setPending(true);
    const r = await sendJson("/api/account/delete", "POST", parsed.data);
    if (!r.ok) { setPending(false); return setError(r.message); }
    await signOut({ callbackUrl: "/" });
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4 rounded-2xl border border-red-200 bg-white p-6">
      <h2 className="text-lg font-bold text-red-800">Delete account</h2>
      <p className="text-sm text-slate-600">This permanently removes your account, progress, submissions, posts and certificates. It cannot be undone.</p>
      <Field id="del-password" label="Password"><input id="del-password" name="password" type="password" autoComplete="current-password" required className={inputClass} /></Field>
      <Field id="confirmation" label="Type DELETE to confirm"><input id="confirmation" name="confirmation" autoComplete="off" required className={inputClass} /></Field>
      <Status error={error} ok={null} />
      <button type="submit" disabled={pending} className="rounded-xl bg-red-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{pending ? "Deleting..." : "Delete my account"}</button>
    </form>
  );
}
