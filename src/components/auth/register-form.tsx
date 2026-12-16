"use client";
import { useState } from "react";
import Link from "next/link";
import { registerSchema } from "@/lib/validation/auth";

export function RegisterForm() {
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage(null);
    setServerError(null);
    const form = new FormData(e.currentTarget);
    const input = { name: form.get("name"), email: form.get("email"), password: form.get("password") };
    const parsed = registerSchema.safeParse(input);
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) errs[String(issue.path[0])] ??= issue.message;
      setFieldErrors(errs);
      return;
    }
    setFieldErrors({});
    setPending(true);
    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(parsed.data),
    });
    setPending(false);
    const body = await res.json().catch(() => null);
    if (!res.ok) {
      setServerError(body?.error?.message ?? "Registration failed. Please try again.");
      return;
    }
    setMessage(body?.message ?? "Check your inbox to verify your email.");
  }

  if (message) {
    return (
      <div role="status" className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 text-sm">
        <p>{message}</p>
        <p className="text-slate-500">In development, the verification link is printed in the server console.</p>
        <Link href="/login" className="inline-block font-semibold text-[#176b54]">Go to login</Link>
      </div>
    );
  }

  const field = (id: string, label: string, type: string, auto: string) => (
    <div>
      <label htmlFor={id} className="block text-sm font-semibold">{label}</label>
      <input id={id} name={id} type={type} autoComplete={auto} aria-invalid={!!fieldErrors[id]} aria-describedby={fieldErrors[id] ? `${id}-err` : undefined}
        className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-emerald-600 focus:outline-none" />
      {fieldErrors[id] && <p id={`${id}-err`} className="mt-1 text-xs text-red-700">{fieldErrors[id]}</p>}
    </div>
  );

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
      {field("name", "Name", "text", "name")}
      {field("email", "Email", "email", "email")}
      {field("password", "Password (min. 10 characters, with a letter and a number)", "password", "new-password")}
      {serverError && <p role="alert" className="text-sm text-red-700">{serverError}</p>}
      <button type="submit" disabled={pending} className="w-full rounded-xl bg-[#176b54] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">
        {pending ? "Creating account..." : "Create account"}
      </button>
      <p className="text-center text-sm text-slate-500">Already registered? <Link href="/login" className="font-semibold text-[#176b54]">Log in</Link></p>
    </form>
  );
}
