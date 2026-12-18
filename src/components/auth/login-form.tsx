"use client";
import { useState } from "react";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { loginSchema } from "@/lib/validation/auth";

function getSafeRedirectUrl(callbackUrl?: string): string {
  if (!callbackUrl) return "/dashboard";
  // Allow relative paths like "/profile"
  if (callbackUrl.startsWith("/") && !callbackUrl.startsWith("//")) {
    return callbackUrl;
  }
  // Allow full URLs matching the current origin (e.g. "http://localhost:3000/profile")
  if (typeof window !== "undefined") {
    try {
      const url = new URL(callbackUrl);
      if (url.origin === window.location.origin) {
        return url.pathname + url.search + url.hash;
      }
    } catch {
      return "/dashboard";
    }
  }
  return "/dashboard";
}

export function LoginForm({ callbackUrl }: { callbackUrl?: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const form = new FormData(e.currentTarget);
    const parsed = loginSchema.safeParse({
      email: form.get("email"),
      password: form.get("password"),
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check your details.");
      return;
    }

    setPending(true);
    const result = await signIn("credentials", {
      ...parsed.data,
      redirect: false,
    });
    setPending(false);

    if (result?.error) {
      setError("Email or password is incorrect, or your email is not verified yet.");
      return;
    }

    // Redirect to callbackUrl (e.g. /profile) and ensure middleware gets the fresh cookie
    window.location.assign(getSafeRedirectUrl(callbackUrl));
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
      <div>
        <label htmlFor="email" className="block text-sm font-semibold">Email</label>
        <input id="email" name="email" type="email" autoComplete="email" required className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-emerald-600 focus:outline-none" />
      </div>
      <div>
        <label htmlFor="password" className="block text-sm font-semibold">Password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-emerald-600 focus:outline-none" />
      </div>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <button type="submit" disabled={pending} className="w-full rounded-xl bg-[#176b54] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">
        {pending ? "Logging in..." : "Log in"}
      </button>
      <p className="text-center text-sm text-slate-500"><Link href="/forgot-password" className="font-semibold text-[#176b54]">Forgot password?</Link></p>
      <p className="text-center text-sm text-slate-500">No account? <Link href="/register" className="font-semibold text-[#176b54]">Register</Link></p>
    </form>
  );
}
