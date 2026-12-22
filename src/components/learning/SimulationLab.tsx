"use client";
import { useMemo, useState } from "react";
import { InputError } from "@/engine/execution/input";
import { TraceLimitError } from "@/engine/visualization/recorder";
import { SIMULATIONS, type SimKey } from "@/engine/simulation/registry";
import type { SimTrace } from "@/engine/simulation/core";
import { useTimeline } from "@/hooks/useTimeline";
import { SimStage } from "@/components/visualizers/SimStage";
import { PlaybackControls } from "./PlaybackControls";

const field = "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal text-slate-900";

function Player({ trace }: { trace: SimTrace<unknown> }) {
  const { state, dispatch, onKeyDown } = useTimeline(trace.frames.length);
  const frame = trace.frames[state.index];
  const stats = Object.entries(frame.stats);
  return (
    <div className="space-y-3 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-brand" tabIndex={0} onKeyDown={onKeyDown} aria-label="Simulation. Space plays or pauses, arrow keys step, R resets.">
      <SimStage state={frame.state} />
      <p className="min-h-12 rounded-xl border border-brand-200 bg-brand-50 p-3 text-sm text-brand-950" role="status" aria-live="polite"><span className="font-semibold">Step {state.index + 1}: </span>{frame.message}</p>
      <PlaybackControls state={state} dispatch={dispatch} />
      {stats.length > 0 && <div className="flex flex-wrap gap-2">{stats.map(([k, v]) => <span key={k} className="rounded-lg bg-slate-100 px-2 py-1 text-xs"><span className="text-slate-500">{k}</span> <strong className="tabular-nums">{v}</strong></span>)}</div>}
    </div>
  );
}

/** Interactive simulation. The form is generated from the simulation's own parameter spec, so limits and error messages come from one place. */
export function SimulationLab({ simKey, preset }: { simKey: SimKey; preset?: Record<string, string | number> }) {
  const def = SIMULATIONS[simKey];
  const initial = useMemo(() => Object.fromEntries(def.spec.map((p) => [p.key, String(preset?.[p.key] ?? p.default)])) as Record<string, string>, [def, preset]);
  const [form, setForm] = useState(initial);
  const [applied, setApplied] = useState(initial);
  const [runId, setRunId] = useState(0);

  const result = useMemo(() => {
    try { return { trace: def.run(applied), error: null as string | null }; }
    catch (e) { if (e instanceof InputError || e instanceof TraceLimitError) return { trace: null, error: e.message }; throw e; }
  }, [def, applied]);

  const run = (next = form) => { setApplied(next); setRunId((n) => n + 1); };
  const reset = () => { setForm(initial); run(initial); };

  return (
    <section aria-labelledby={`sim-${simKey}`} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 md:p-5">
      <h2 id={`sim-${simKey}`} className="text-lg font-bold">Simulation: {def.title}</h2>
      <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" onSubmit={(e) => { e.preventDefault(); run(); }}>
        {def.spec.map((p) => (
          <label key={p.key} className={`text-xs font-semibold text-slate-600 ${p.kind === "text" ? "sm:col-span-2 lg:col-span-3" : ""}`}>{p.label}
            {p.kind === "select" ? (
              <select className={field} value={form[p.key]} onChange={(e) => setForm({ ...form, [p.key]: e.target.value })}>{p.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
            ) : (
              <input className={`${field} ${p.kind === "text" ? "font-mono" : ""}`} value={form[p.key]} inputMode={p.kind === "int" ? "numeric" : undefined} onChange={(e) => setForm({ ...form, [p.key]: e.target.value })} spellCheck={false} />
            )}
            {p.kind === "int" && <span className="mt-0.5 block text-[10px] font-normal text-slate-400">{p.min.toLocaleString("en-US")} to {p.max.toLocaleString("en-US")}</span>}
          </label>
        ))}
        <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-3">
          <button type="submit" className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700">Run simulation</button>
          <button type="button" onClick={reset} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">Reset</button>
          <p className="text-xs text-slate-500">Deterministic: the same settings always give the same result.</p>
        </div>
      </form>
      {result.error && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900">{result.error}</p>}
      {result.trace && <Player key={runId} trace={result.trace} />}
    </section>
  );
}
