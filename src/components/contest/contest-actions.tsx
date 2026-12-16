"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export function ContestAction({ slug, action, label }: { slug: string; action: "register" | "virtual"; label: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setPending(true);
    setError(null);
    const res = await fetch(`/api/contests/${slug}/${action}`, { method: "POST" });
    setPending(false);
    if (res.status === 401) {
      router.push("/login");
      return;
    }
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      setError(body?.error?.message ?? "Something went wrong.");
      return;
    }
    router.refresh();
  }

  return (
    <div className="space-y-2">
      <button type="button" onClick={run} disabled={pending} className="rounded-xl bg-[#176b54] px-5 py-3 text-sm font-semibold text-white disabled:opacity-60">
        {pending ? "Please wait..." : label}
      </button>
      {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
    </div>
  );
}
