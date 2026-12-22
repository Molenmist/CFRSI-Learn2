"use client";
import { useCallback, useEffect, useState } from "react";
import type { Lesson, GraphDiagram, BarsDiagram, CellsDiagram, Step } from "../_lib/types";

const FILL: Record<string, string> = { client: "#e0f2fe", service: "#dcfce7", store: "#fef3c7", edge: "#ede9fe" };
const GREEN = "#176b54";

function Graph({ d, s }: { d: GraphDiagram; s: Step }) {
  const by = Object.fromEntries(d.nodes.map((n) => [n.id, n]));
  return (
    <svg viewBox="0 0 640 260" className="w-full" role="img" aria-label="System diagram">
      <defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="context-stroke" /></marker></defs>
      <style>{`@keyframes flow{to{stroke-dashoffset:-22}}@media (prefers-reduced-motion:no-preference){.flow{animation:flow .8s linear infinite}}`}</style>
      {d.edges.map(([a, b]) => {
        const on = s.activeEdges?.some(([x, y]) => x === a && y === b);
        return <line key={a + b} x1={by[a].x} y1={by[a].y} x2={by[b].x} y2={by[b].y} markerEnd="url(#ah)"
          stroke={on ? GREEN : "#cbd5e1"} strokeWidth={on ? 3 : 1.5} strokeDasharray={on ? "6 5" : undefined} className={on ? "flow" : ""} />;
      })}
      {d.nodes.map((n) => {
        const on = s.activeNodes?.includes(n.id);
        return (
          <g key={n.id} transform={`translate(${n.x - 48} ${n.y - 20})`}>
            <rect width="96" height="40" rx="10" fill={FILL[n.kind ?? "service"]} stroke={on ? GREEN : "#94a3b8"} strokeWidth={on ? 3 : 1.5} />
            <text x="48" y="25" textAnchor="middle" fontSize="13" fontWeight={on ? 700 : 500} fill="#0f172a">{n.label}</text>
          </g>
        );
      })}
    </svg>
  );
}

function Bars({ d, s }: { d: BarsDiagram; s: Step }) {
  const max = Math.max(...d.values), w = 640 / d.values.length;
  return (
    <svg viewBox="0 0 640 260" className="w-full" role="img" aria-label="Array bar diagram">
      {d.values.map((v, i) => {
        const h = (v / max) * 200;
        return (
          <g key={i}>
            <rect x={i * w + 6} y={230 - h} width={w - 12} height={h} rx="6" fill={s.activeBars?.includes(i) ? GREEN : "#cbd5e1"} style={{ transition: "fill .3s" }} />
            <text x={i * w + w / 2} y={250} textAnchor="middle" fontSize="12" fill="#475569">{v}</text>
          </g>
        );
      })}
    </svg>
  );
}

function Cells({ d, s }: { d: CellsDiagram; s: Step }) {
  const vals = s.values ?? d.values;
  const cw = Math.min(64, 600 / vals.length), x0 = (640 - vals.length * cw) / 2;
  return (
    <svg viewBox="0 0 640 220" className="w-full" role="img" aria-label="Array cells diagram">
      {vals.map((v, i) => {
        const on = s.activeCells?.includes(i), dim = s.dimCells?.includes(i), empty = v === "";
        return (
          <g key={i} opacity={dim ? 0.3 : 1}>
            <rect x={x0 + i * cw + 2} y={70} width={cw - 4} height={56} rx="8" fill={on ? "#dcfce7" : empty ? "#fff" : "#f1f5f9"}
              stroke={on ? GREEN : "#94a3b8"} strokeWidth={on ? 3 : 1.5} strokeDasharray={empty ? "4 4" : undefined} />
            <text x={x0 + i * cw + cw / 2} y={104} textAnchor="middle" fontSize="16" fontWeight="600" fill="#0f172a">{v}</text>
            <text x={x0 + i * cw + cw / 2} y={146} textAnchor="middle" fontSize="11" fill="#94a3b8">{i}</text>
            {s.pointers?.[i] && <text x={x0 + i * cw + cw / 2} y={176} textAnchor="middle" fontSize="13" fontWeight="700" fill={GREEN}>▲ {s.pointers[i]}</text>}
          </g>
        );
      })}
    </svg>
  );
}

export function StepPlayer({ lesson, onFinish }: { lesson: Lesson; onFinish?: () => void }) {
  const [i, setI] = useState(0);
  const last = lesson.steps.length - 1, s = lesson.steps[i];
  const go = useCallback((n: number) => setI(Math.min(Math.max(n, 0), last)), [last]);
  useEffect(() => { if (i === last) onFinish?.(); }, [i, last, onFinish]);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.key === "ArrowRight") go(i + 1);
      if (e.key === "ArrowLeft") go(i - 1);
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [i, go]);
  const d = lesson.diagram;
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <div className="rounded-xl bg-slate-50 p-3">
        {d.type === "graph" ? <Graph d={d} s={s} /> : d.type === "bars" ? <Bars d={d} s={s} /> : <Cells d={d} s={s} />}
      </div>
      <div className="mt-4 flex items-start justify-between gap-4" aria-live="polite">
        <div><h2 className="font-bold">{s.title}</h2><p className="mt-1 text-sm text-slate-600">{s.caption}</p></div>
        {s.badge && <span className="shrink-0 rounded-lg bg-[#176b54]/10 px-3 py-1 text-sm font-semibold text-[#176b54]">{s.badge}</span>}
      </div>
      <div className="mt-4 flex items-center justify-between gap-2">
        <button onClick={() => go(i - 1)} disabled={i === 0} className="rounded-lg border border-slate-300 px-4 py-2 text-sm disabled:opacity-40">Back</button>
        <div className="flex gap-1" aria-hidden>{lesson.steps.map((_, k) => <span key={k} className={`h-1.5 w-5 rounded-full ${k <= i ? "bg-[#176b54]" : "bg-slate-200"}`} />)}</div>
        <div className="flex gap-2">
          <button onClick={() => go(0)} className="rounded-lg px-3 py-2 text-sm text-slate-600">Replay</button>
          <button onClick={() => go(i + 1)} disabled={i === last} className="rounded-lg bg-[#176b54] px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">Next</button>
        </div>
      </div>
    </div>
  );
}
