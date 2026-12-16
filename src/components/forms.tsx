"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

type FieldType = "text" | "textarea" | "select" | "checkbox" | "tags" | "number" | "file";
export interface Field { name: string; label: string; type: FieldType; options?: { value: string; label: string }[]; required?: boolean; max?: number; placeholder?: string; defaultValue?: string; help?: string }

async function send(url: string, method: string, body: BodyInit | undefined, json: boolean) {
  const res = await fetch(url, { method, headers: json ? { "Content-Type": "application/json" } : undefined, body });
  const payload = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, data: payload?.data, error: payload?.error?.message as string | undefined };
}

/** Generic JSON/multipart form. Server components pass plain data only, so mapping rules are declarative. */
export function FormPost(props: {
  url: string; method?: "POST" | "PUT" | "PATCH"; fields: Field[]; submitLabel: string; extra?: Record<string, unknown>;
  /** Fields named `<prefix>x` are collected into an object under `into`, with numeric values. */
  nest?: { prefix: string; into: string };
  redirectTo?: string; successMessage?: string; resetOnSuccess?: boolean;
}) {
  const router = useRouter();
  const [values, setValues] = useState<Record<string, string | boolean>>(() => Object.fromEntries(props.fields.map((f) => [f.name, f.type === "checkbox" ? f.defaultValue === "true" : f.defaultValue ?? ""])));
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null); setOk(null);
    const hasFile = props.fields.some((f) => f.type === "file");
    let body: BodyInit;
    if (hasFile) {
      if (!file) { setBusy(false); setError("Choose a file first."); return; }
      const fd = new FormData();
      fd.append("file", file);
      for (const f of props.fields) if (f.type !== "file") fd.append(f.name, String(values[f.name]));
      body = fd;
    } else {
      const obj: Record<string, unknown> = { ...(props.extra ?? {}) };
      const nested: Record<string, number> = {};
      for (const f of props.fields) {
        const v = values[f.name];
        if (props.nest && f.name.startsWith(props.nest.prefix)) { nested[f.name.slice(props.nest.prefix.length)] = Number(v); continue; }
        if (f.type === "tags") obj[f.name] = String(v).split(",").map((s) => s.trim()).filter(Boolean);
        else if (f.type === "number") obj[f.name] = Number(v);
        else if (f.type === "checkbox") obj[f.name] = Boolean(v);
        else if (String(v) !== "" || f.required) obj[f.name] = v;
      }
      if (props.nest) obj[props.nest.into] = nested;
      body = JSON.stringify(obj);
    }
    const r = await send(props.url, props.method ?? "POST", body, !hasFile);
    setBusy(false);
    if (!r.ok) { if (r.status === 401) { router.push("/login"); return; } setError(r.error ?? "Something went wrong."); return; }
    setOk(props.successMessage ?? "Done.");
    if (props.resetOnSuccess) setValues(Object.fromEntries(props.fields.map((f) => [f.name, f.type === "checkbox" ? false : ""])));
    if (props.redirectTo) router.push(props.redirectTo.replace("{id}", String(r.data?.id ?? "")));
    else router.refresh();
  }

  const set = (n: string, v: string | boolean) => setValues((s) => ({ ...s, [n]: v }));
  const cls = "mt-1 w-full rounded-lg border border-slate-300 p-2 text-sm";
  return (
    <form onSubmit={submit} className="space-y-3">
      {props.fields.map((f) => (
        <label key={f.name} className="block text-sm">
          <span className="font-semibold">{f.label}</span>
          {f.type === "textarea" ? <textarea className={`${cls} min-h-28`} required={f.required} maxLength={f.max} placeholder={f.placeholder} value={String(values[f.name])} onChange={(e) => set(f.name, e.target.value)} />
            : f.type === "select" ? <select className={cls} value={String(values[f.name])} onChange={(e) => set(f.name, e.target.value)}>{f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
            : f.type === "checkbox" ? <input type="checkbox" className="ml-2 align-middle" checked={Boolean(values[f.name])} onChange={(e) => set(f.name, e.target.checked)} />
            : f.type === "file" ? <input type="file" className={cls} onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            : <input className={cls} type={f.type === "number" ? "number" : "text"} required={f.required} maxLength={f.max} placeholder={f.placeholder} value={String(values[f.name])} onChange={(e) => set(f.name, e.target.value)} />}
          {f.help && <span className="mt-1 block text-xs text-slate-500">{f.help}</span>}
        </label>
      ))}
      {error && <p role="alert" className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{error}</p>}
      {ok && <p role="status" className="rounded-lg bg-emerald-50 p-2 text-sm text-[#176b54]">{ok}</p>}
      <button disabled={busy} className="rounded-xl bg-[#176b54] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">{busy ? "Please wait..." : props.submitLabel}</button>
    </form>
  );
}

export function ActionButton(props: { url: string; method?: "POST" | "DELETE" | "PUT" | "PATCH"; body?: Record<string, unknown>; label: string; confirm?: string; tone?: "primary" | "plain" | "danger"; redirectTo?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const tone = props.tone === "primary" ? "bg-[#176b54] text-white" : props.tone === "danger" ? "border border-red-300 text-red-700" : "border border-slate-300 text-slate-700";
  return (
    <span className="inline-flex flex-col gap-1">
      <button type="button" disabled={busy} className={`rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-60 ${tone}`}
        onClick={async () => {
          if (props.confirm && !window.confirm(props.confirm)) return;
          setBusy(true); setError(null);
          const r = await send(props.url, props.method ?? "POST", props.body ? JSON.stringify(props.body) : undefined, true);
          setBusy(false);
          if (!r.ok) { if (r.status === 401) { router.push("/login"); return; } setError(r.error ?? "Failed."); return; }
          if (props.redirectTo) router.push(props.redirectTo); else router.refresh();
        }}>{busy ? "..." : props.label}</button>
      {error && <span role="alert" className="max-w-xs text-xs text-red-700">{error}</span>}
    </span>
  );
}

/** A select plus a button for one-field actions (change role, choose a report reason, pick a moderation action). */
export function SelectAction(props: { url: string; method?: "POST" | "PATCH"; field: string; options: { value: string; label: string }[]; extra?: Record<string, unknown>; label: string; initial?: string; confirm?: string; withNote?: boolean }) {
  const router = useRouter();
  const [value, setValue] = useState(props.initial ?? props.options[0]?.value ?? "");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <select aria-label={props.label} value={value} onChange={(e) => setValue(e.target.value)} className="rounded border border-slate-300 p-1 text-xs">{props.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
      {props.withNote && <input aria-label="Note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="Note (optional)" className="w-40 rounded border border-slate-300 p-1 text-xs" />}
      <button type="button" disabled={busy} className="rounded border border-slate-300 px-2 py-1 text-xs font-semibold disabled:opacity-60"
        onClick={async () => {
          if (props.confirm && !window.confirm(props.confirm)) return;
          setBusy(true); setError(null);
          const r = await send(props.url, props.method ?? "POST", JSON.stringify({ ...(props.extra ?? {}), [props.field]: value, ...(props.withNote && note ? { note } : {}) }), true);
          setBusy(false);
          if (!r.ok) { if (r.status === 401) { router.push("/login"); return; } setError(r.error ?? "Failed."); return; }
          router.refresh();
        }}>{busy ? "..." : props.label}</button>
      {error && <span role="alert" className="w-full text-xs text-red-700">{error}</span>}
    </span>
  );
}

export function VoteButtons(props: { targetType: "POST" | "REPLY"; targetId: string; score: number; myVote: number }) {
  const router = useRouter();
  const [score, setScore] = useState(props.score);
  const [mine, setMine] = useState(props.myVote);
  const [error, setError] = useState<string | null>(null);
  async function vote(v: 1 | -1) {
    const next = mine === v ? 0 : v;
    const r = await send("/api/community/vote", "POST", JSON.stringify({ targetType: props.targetType, targetId: props.targetId, value: next }), true);
    if (!r.ok) { if (r.status === 401) { router.push("/login"); return; } setError(r.error ?? "Could not vote."); return; }
    setScore(r.data.score); setMine(r.data.myVote); setError(null);
  }
  return (
    <span className="inline-flex items-center gap-1 text-sm">
      <button type="button" aria-label="Upvote" aria-pressed={mine === 1} onClick={() => vote(1)} className={`rounded px-2 ${mine === 1 ? "bg-emerald-100 text-[#176b54]" : "text-slate-500"}`}>▲</button>
      <strong aria-label="Score">{score}</strong>
      <button type="button" aria-label="Downvote" aria-pressed={mine === -1} onClick={() => vote(-1)} className={`rounded px-2 ${mine === -1 ? "bg-red-100 text-red-700" : "text-slate-500"}`}>▼</button>
      {error && <span role="alert" className="text-xs text-red-700">{error}</span>}
    </span>
  );
}
