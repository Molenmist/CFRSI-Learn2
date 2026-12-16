"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export function DocumentReviewButtons({ id }: { id: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function call(url: string, body?: unknown) {
    setPending(true); setError(null);
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    setPending(false);
    if (!res.ok) {
      const j = await res.json().catch(() => null);
      return setError(j?.error?.message ?? "That did not work.");
    }
    router.refresh();
  }

  return (
    <div className="space-y-2">
      <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="Optional note to the teacher" aria-label="Note to the teacher" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={pending} onClick={() => void call(`/api/documents/${id}/review`, { approve: true, note: note || undefined })} className="rounded-lg bg-[#176b54] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60">Approve and publish to students</button>
        <button type="button" disabled={pending} onClick={() => void call(`/api/documents/${id}/review`, { approve: false, note: note || undefined })} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold disabled:opacity-60">Reject</button>
        <button type="button" disabled={pending} onClick={() => void call(`/api/documents/${id}/ai-review`)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold disabled:opacity-60">Re-run AI review</button>
      </div>
      {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
    </div>
  );
}

export function DeleteDocumentButton({ id }: { id: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  async function del() {
    if (!window.confirm("Delete this document permanently?")) return;
    setPending(true);
    await fetch(`/api/documents/${id}`, { method: "DELETE" });
    setPending(false);
    router.refresh();
  }
  return <button type="button" disabled={pending} onClick={() => void del()} className="text-xs font-semibold text-red-700 disabled:opacity-60">Delete</button>;
}
