"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

/** JSON editor for admin and instructor content. The server validates every field; this only transports text. */
export function ContentEditor(props: { entity: string; id: string | null; initial: string; backTo: string }) {
  const router = useRouter();
  const [text, setText] = useState(props.initial);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save() {
    setError(null); setOk(null);
    let parsed: unknown;
    try { parsed = JSON.parse(text); } catch (e) { setError(`That is not valid JSON: ${(e as Error).message}`); return; }
    setBusy(true);
    const res = await fetch(props.id ? `/api/admin/content/${props.entity}/${props.id}` : `/api/admin/content/${props.entity}`, { method: props.id ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(parsed) });
    const body = await res.json().catch(() => null);
    setBusy(false);
    if (!res.ok) { setError(body?.error?.message ?? "Could not save."); return; }
    setOk("Saved.");
    if (!props.id) router.push(`${props.backTo}/${body.data.id}`); else router.refresh();
  }
  async function remove() {
    if (!props.id || !window.confirm("Delete this item? Deleting a course or lesson also deletes learners' progress on it. This cannot be undone.")) return;
    const res = await fetch(`/api/admin/content/${props.entity}/${props.id}?confirm=yes`, { method: "DELETE" });
    const body = await res.json().catch(() => null);
    if (!res.ok) { setError(body?.error?.message ?? "Could not delete."); return; }
    router.push(props.backTo);
  }
  return (
    <div className="space-y-3">
      <textarea aria-label="Content as JSON" spellCheck={false} value={text} onChange={(e) => setText(e.target.value)} className="h-[28rem] w-full rounded-xl border border-slate-300 bg-slate-950 p-4 font-mono text-xs leading-5 text-slate-100" />
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {ok && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-[#176b54]">{ok}</p>}
      <div className="flex gap-3">
        <button type="button" onClick={save} disabled={busy} className="rounded-xl bg-[#176b54] px-5 py-2 text-sm font-semibold text-white disabled:opacity-60">{busy ? "Saving..." : "Save"}</button>
        {props.id && <button type="button" onClick={remove} className="rounded-xl border border-red-300 px-5 py-2 text-sm font-semibold text-red-700">Delete</button>}
      </div>
    </div>
  );
}
