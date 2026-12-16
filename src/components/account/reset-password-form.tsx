"use client";
import { useState } from "react";
import Link from "next/link";
import { resetPasswordSchema } from "@/lib/validation/auth";
import { Field, Status, sendJson, inputClass, buttonClass } from "./fields";

export function ResetPasswordForm({ token }: { token: string }) {
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const form = new FormData(e.currentTarget);
    if (form.get("password") !== form.get("confirm")) return setError("Passwords do not match.");
    const parsed = resetPasswordSchema.safeParse({ token, password: form.get("password") });
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? "Check your details.");
    setPending(true);
    const r = await sendJson("/api/auth/password-reset/confirm", "POST", parsed.data);
    setPending(false);
    if (!r.ok) return setError(r.message);
    setDone(true);
  }

  if (done) {
    return (
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6">
        <p role="status" className="text-sm text-emerald-700">Password updated.</p>
        <Link href="/login" className="text-sm font-semibold text-[#176b54]">Go to log in</Link>
      </div>
    );
  }
  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
      <Field id="password" label="New password"><input id="password" name="password" type="password" autoComplete="new-password" required className={inputClass} /></Field>
      <Field id="confirm" label="Confirm new password"><input id="confirm" name="confirm" type="password" autoComplete="new-password" required className={inputClass} /></Field>
      <Status error={error} ok={null} />
      <button type="submit" disabled={pending} className={`w-full ${buttonClass}`}>{pending ? "Saving..." : "Set new password"}</button>
    </form>
  );
}
