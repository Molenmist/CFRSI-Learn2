"use client";
import { useState } from "react";
import Link from "next/link";
import { requestPasswordResetSchema } from "@/lib/validation/auth";
import { Field, Status, sendJson, inputClass, buttonClass } from "./fields";

export function ForgotPasswordForm() {
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null); setOk(null);
    const parsed = requestPasswordResetSchema.safeParse({ email: new FormData(e.currentTarget).get("email") });
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? "Enter a valid email address.");
    setPending(true);
    const r = await sendJson("/api/auth/password-reset", "POST", parsed.data);
    setPending(false);
    if (!r.ok) return setError(r.message);
    setOk("If an account exists for that email, a reset link has been sent.");
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
      <Field id="email" label="Email"><input id="email" name="email" type="email" autoComplete="email" required className={inputClass} /></Field>
      <Status error={error} ok={ok} />
      <button type="submit" disabled={pending} className={`w-full ${buttonClass}`}>{pending ? "Sending..." : "Send reset link"}</button>
      <p className="text-center text-sm text-slate-500"><Link href="/login" className="font-semibold text-[#176b54]">Back to log in</Link></p>
    </form>
  );
}
