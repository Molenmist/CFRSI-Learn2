"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export function DecisionButtons({ id }: { id: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function decide(approve: boolean) {
    setPending(true);
    setError(null);
    const res = await fetch(`/api/enrollments/${id}/decision`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ approve }) });
    setPending(false);
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      setError(body?.error?.message ?? "Could not save the decision.");
      return;
    }
    router.refresh();
  }

  return (
    <div className="flex items-center gap-2">
      <button type="button" disabled={pending} onClick={() => void decide(true)} className="rounded-lg bg-[#176b54] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60">Approve</button>
      <button type="button" disabled={pending} onClick={() => void decide(false)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 disabled:opacity-60">Reject</button>
      {error && <span role="alert" className="text-xs text-red-700">{error}</span>}
    </div>
  );
}
