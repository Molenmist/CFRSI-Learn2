"use client";
import { useId, useMemo, useState } from "react";
import { GROWTH, crossover, estimateSeconds, exactOperations, formatBig, formatCount, formatDuration, growthInfo, operations, series, type GrowthKind } from "@/engine/complexity/growth";
import { measure, type Measured, type Measurement } from "@/engine/complexity/measure";

const W = 640, H = 300, PAD = { l: 52, r: 12, t: 12, b: 28 };

function Chart({ kinds, upTo, log }: { kinds: GrowthKind[]; upTo: number; log: boolean }) {
  const clip = useId();
  const data = kinds.map((k) => ({ k, info: growthInfo(k), pts: series(k, upTo) }));
  const all = data.flatMap((d) => d.pts.map((p) => p.ops));
  // Linear scale: size the axis to the polynomial curves so they stay readable; faster curves leave the top.
  const poly = data.filter((d) => ["constant", "log", "linear", "nlogn", "quadratic"].includes(d.k)).flatMap((d) => d.pts.map((p) => p.ops));
  const yMax = Math.max(2, log ? Math.max(...all, 2) : poly.length ? Math.max(...poly) : Math.max(...all, 2));
  const ty = (v: number) => (log ? Math.log10(Math.max(v, 1)) / Math.log10(yMax) : v / yMax);
  const x = (n: number) => PAD.l + ((n - 1) / Math.max(1, upTo - 1)) * (W - PAD.l - PAD.r);
  const y = (v: number) => H - PAD.b - Math.min(1.5, Math.max(0, ty(v))) * (H - PAD.t - PAD.b);
  const ticks = log ? Array.from({ length: Math.floor(Math.log10(yMax)) + 1 }, (_, i) => 10 ** i) : [0, 0.25, 0.5, 0.75, 1].map((f) => f * yMax);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Growth of ${data.map((d) => d.info.label).join(", ")} for n from 1 to ${upTo}. Values are listed in the table below.`}>
      <defs><clipPath id={clip}><rect x={PAD.l} y={PAD.t} width={W - PAD.l - PAD.r} height={H - PAD.t - PAD.b} /></clipPath></defs>
      {ticks.map((t) => <g key={t}><line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} stroke="#e2e8f0" /><text x={PAD.l - 6} y={y(t) + 4} textAnchor="end" fontSize="10" fill="#64748b">{formatCount(Math.round(t))}</text></g>)}
      <line x1={PAD.l} x2={W - PAD.r} y1={H - PAD.b} y2={H - PAD.b} stroke="#94a3b8" />
      {[1, Math.round(upTo / 2), upTo].map((n) => <text key={n} x={x(n)} y={H - 8} textAnchor="middle" fontSize="10" fill="#64748b">n={n}</text>)}
      <g clipPath={`url(#${clip})`}>
        {data.map((d) => d.pts.length > 0 && <polyline key={d.k} fill="none" stroke={d.info.color} strokeWidth={2.2} strokeLinejoin="round" points={d.pts.map((p) => `${x(p.n).toFixed(1)},${y(p.ops).toFixed(1)}`).join(" ")} />)}
      </g>
    </svg>
  );
}

const RATES = [{ label: "1 million / second", v: 1e6 }, { label: "1 billion / second", v: 1e9 }];
const sel = "rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm";
const card = "rounded-2xl border border-slate-200 bg-white p-4 md:p-5";

function valueAt(k: GrowthKind, n: number): string {
  const ops = operations(k, n);
  if (Number.isFinite(ops) && ops < 1e12) return formatCount(ops);
  const exact = exactOperations(k, n);
  return exact !== null ? formatBig(exact) : formatCount(ops);
}

const BENCH: { id: Measured; label: string; theory: GrowthKind; sizes: number[]; case: string }[] = [
  { id: "linear-search", label: "Linear search (target missing)", theory: "linear", sizes: [1_000, 10_000, 100_000, 1_000_000], case: "worst case" },
  { id: "binary-search", label: "Binary search (target missing)", theory: "log", sizes: [1_000, 10_000, 100_000, 1_000_000], case: "worst case" },
  { id: "bubble-sort", label: "Bubble sort (reversed input)", theory: "quadratic", sizes: [100, 500, 1_000, 2_000], case: "worst case" },
  { id: "merge-sort", label: "Merge sort (reversed input)", theory: "nlogn", sizes: [1_000, 5_000, 20_000, 50_000], case: "typical" },
];

export function BigOLab() {
  const [visible, setVisible] = useState<GrowthKind[]>(GROWTH.map((g) => g.kind));
  const [upTo, setUpTo] = useState(20);
  const [log, setLog] = useState(true);
  const [n, setN] = useState(20);
  const [rate, setRate] = useState(1e9);
  const [a, setA] = useState<GrowthKind>("quadratic");
  const [b, setB] = useState<GrowthKind>("nlogn");
  const [bench, setBench] = useState(BENCH[0].id);
  const [results, setResults] = useState<{ id: Measured; rows: Measurement[] } | null>(null);
  const toggle = (k: GrowthKind) => setVisible((v) => (v.includes(k) ? v.filter((x) => x !== k) : [...v, k]));
  const cross = useMemo(() => crossover(a, b), [a, b]);
  const benchDef = BENCH.find((x) => x.id === bench)!;
  const shown = results && results.id === bench ? results.rows : null;

  return (
    <div className="space-y-5">
      <section className={card} aria-labelledby="growth">
        <h2 id="growth" className="text-lg font-bold">How the work grows</h2>
        <p className="mt-1 text-sm text-slate-600">Each curve counts basic operations for an input of size n. Switch to the linear scale to see why O(n²) and O(2ⁿ) escape so quickly.</p>
        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2" role="group" aria-label="Curves to show">
          {GROWTH.map((g) => (
            <label key={g.kind} className="flex items-center gap-1.5 text-sm">
              <input type="checkbox" checked={visible.includes(g.kind)} onChange={() => toggle(g.kind)} style={{ accentColor: g.color }} />
              <span className="h-2.5 w-5 rounded-sm" style={{ background: g.color }} aria-hidden />{g.label}
            </label>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-4 text-sm">
          <label className="flex items-center gap-2">Chart up to n = <strong className="w-8 tabular-nums">{upTo}</strong>
            <input type="range" min={5} max={100} value={upTo} onChange={(e) => setUpTo(Number(e.target.value))} className="accent-brand" aria-label="Largest n on the chart" /></label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={log} onChange={(e) => setLog(e.target.checked)} className="accent-brand" /> Logarithmic vertical scale</label>
        </div>
        <div className="mt-3 rounded-xl bg-slate-50 p-2">{visible.length ? <Chart kinds={visible} upTo={upTo} log={log} /> : <p className="grid h-40 place-items-center text-sm text-slate-500">Pick at least one curve.</p>}</div>
        <p className="mt-2 text-xs text-slate-500">O(2ⁿ) stops at n = {growthInfo("exponential").maxN} and O(n!) at n = {growthInfo("factorial").maxN} on the chart. {log ? "" : "On the linear scale the axis fits the polynomial curves, so faster-growing curves leave the top."}</p>
      </section>

      <section className={card} aria-labelledby="calc">
        <h2 id="calc" className="text-lg font-bold">Pick an input size</h2>
        <div className="mt-2 flex flex-wrap items-center gap-4 text-sm">
          <label className="flex items-center gap-2">n = <strong className="w-12 tabular-nums">{n}</strong>
            <input type="range" min={1} max={1000} value={n} onChange={(e) => setN(Number(e.target.value))} className="accent-brand" aria-label="Input size n" /></label>
          <label className="flex items-center gap-2">Computer speed <select className={sel} value={rate} onChange={(e) => setRate(Number(e.target.value))}>{RATES.map((r) => <option key={r.v} value={r.v}>{r.label}</option>)}</select></label>
        </div>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead><tr className="border-b border-slate-200 text-xs text-slate-500"><th className="py-1 pr-3">Class</th><th className="pr-3">Operations at n = {n}</th><th className="pr-3">Time at this speed</th><th>Typical example</th></tr></thead>
            <tbody>{GROWTH.map((g) => (
              <tr key={g.kind} className="border-b border-slate-100 align-top"><td className="py-1.5 pr-3 font-mono font-semibold" style={{ color: g.color }}>{g.label}</td>
                <td className="pr-3 font-mono tabular-nums">{valueAt(g.kind, n)}</td>
                <td className="pr-3">{formatDuration(estimateSeconds(operations(g.kind, n), rate))}</td><td className="text-slate-600">{g.example}</td></tr>
            ))}</tbody>
          </table>
        </div>
      </section>

      <section className={card} aria-labelledby="cmp">
        <h2 id="cmp" className="text-lg font-bold">Side by side</h2>
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          {[["First", a, setA], ["Second", b, setB]].map(([label, val, set]) => (
            <label key={label as string} className="text-xs font-semibold text-slate-600">{label as string} algorithm class
              <select className={`${sel} mt-1 block w-full font-normal`} value={val as GrowthKind} onChange={(e) => (set as (k: GrowthKind) => void)(e.target.value as GrowthKind)}>{GROWTH.map((g) => <option key={g.kind} value={g.kind}>{g.label}</option>)}</select>
            </label>
          ))}
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {[a, b].map((k, i) => (
            <div key={i} className="rounded-xl border border-slate-200 p-3 text-sm"><p className="font-mono font-bold" style={{ color: growthInfo(k).color }}>{growthInfo(k).label}</p>
              <p className="mt-1 font-mono text-lg tabular-nums">{valueAt(k, n)}</p><p className="text-xs text-slate-500">operations at n = {n}, about {formatDuration(estimateSeconds(operations(k, n), rate))}</p></div>
          ))}
        </div>
        <p className="mt-3 text-sm text-slate-700" role="status">
          {a === b ? "Both are the same class, so neither ever overtakes the other." : cross !== null ? `${growthInfo(a).label} permanently costs more than ${growthInfo(b).label} from n = ${cross} onward.` : `${growthInfo(a).label} never permanently overtakes ${growthInfo(b).label} (checked up to n = ${Math.min(growthInfo(a).maxN, growthInfo(b).maxN)}).`}
        </p>
      </section>

      <section className={card} aria-labelledby="bench">
        <h2 id="bench" className="text-lg font-bold">Theory versus the stopwatch</h2>
        <p className="mt-1 max-w-3xl text-sm text-slate-600">Big-O predicts how the <em>count of operations</em> grows. The time those operations take also depends on your processor, memory caches and the JavaScript engine, so measured milliseconds only roughly follow the curve. Run a real algorithm and compare both.</p>
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <label className="text-xs font-semibold text-slate-600">Algorithm<select className={`${sel} mt-1 block font-normal`} value={bench} onChange={(e) => setBench(e.target.value as Measured)}>{BENCH.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select></label>
          <button className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700" onClick={() => setResults({ id: bench, rows: measure(bench, benchDef.sizes) })}>Run benchmark</button>
        </div>
        {shown && (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead><tr className="border-b border-slate-200 text-xs text-slate-500"><th className="py-1 pr-3">n</th><th className="pr-3">Counted operations</th><th className="pr-3">Theory ({growthInfo(benchDef.theory).formula})</th><th className="pr-3">Counted ÷ theory</th><th>Measured time</th></tr></thead>
              <tbody>{shown.map((r) => { const th = operations(benchDef.theory, r.n); return (
                <tr key={r.n} className="border-b border-slate-100 font-mono tabular-nums"><td className="py-1.5 pr-3">{r.n.toLocaleString("en-US")}</td><td className="pr-3">{formatCount(r.ops)}</td><td className="pr-3">{formatCount(th)}</td><td className="pr-3">{th ? (r.ops / th).toFixed(2) : "–"}</td><td>{r.ms !== null && r.ms < 0.01 ? "< 0.01 ms" : `${r.ms?.toFixed(2)} ms`}</td></tr>
              ); })}</tbody>
            </table>
            <p className="mt-2 text-xs text-slate-500">The “counted ÷ theory” column stays near a constant, which is what Big-O means: constant factors are dropped. The time column varies from run to run and from machine to machine.</p>
          </div>
        )}
      </section>
    </div>
  );
}
