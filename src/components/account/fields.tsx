"use client";
import type { ReactNode } from "react";

export const inputClass = "mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-emerald-600 focus:outline-none";
export const buttonClass = "rounded-xl bg-[#176b54] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60";

export function Field({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-semibold">{label}</label>
      {children}
    </div>
  );
}

export function Status({ error, ok }: { error: string | null; ok: string | null }) {
  if (error) return <p role="alert" className="text-sm text-red-700">{error}</p>;
  if (ok) return <p role="status" className="text-sm text-emerald-700">{ok}</p>;
  return null;
}

export async function sendJson(url: string, method: string, body: unknown): Promise<{ ok: true; data: unknown } | { ok: false; message: string }> {
  try {
    const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const json = (await res.json().catch(() => ({}))) as { data?: unknown; error?: { message?: string }; message?: string };
    if (!res.ok) return { ok: false, message: json.error?.message ?? "Something went wrong. Please try again." };
    return { ok: true, data: json.data ?? json };
  } catch {
    return { ok: false, message: "Network error. Please try again." };
  }
}
