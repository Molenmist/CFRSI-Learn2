import type { Vars } from "@/engine/visualization/types";

const show = (v: Vars[string]) => (Array.isArray(v) ? `[${v.join(", ")}]` : v === null ? "null" : String(v));

export function VariableInspector({ vars, stats }: { vars: Vars; stats: Record<string, number> }) {
  const rows = Object.entries(vars);
  const counters = Object.entries(stats);
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 text-sm" aria-label="Variable inspector">
      <h3 className="text-sm font-bold">Variables</h3>
      {rows.length === 0 ? <p className="mt-1 text-xs text-slate-500">No variables at this step.</p> : (
        <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 font-mono text-xs">
          {rows.map(([k, v]) => <div key={k} className="contents"><dt className="text-slate-500">{k}</dt><dd className="break-all font-semibold text-slate-900">{show(v)}</dd></div>)}
        </dl>
      )}
      {counters.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
          {counters.map(([k, v]) => <span key={k} className="rounded-lg bg-slate-100 px-2 py-1 text-xs"><span className="text-slate-500">{k}</span> <strong className="tabular-nums">{v}</strong></span>)}
        </div>
      )}
    </div>
  );
}
