import type { GEdge, GraphState, Pair } from "@/engine/execution/graph";

const W = 420, H = 320, CX = W / 2, CY = H / 2, NR = 19;
const same = (a: Pair | GEdge, b: Pair, directed: boolean) => {
  const [f, t] = Array.isArray(a) ? a : [a.from, a.to];
  return directed ? f === b[0] && t === b[1] : (f === b[0] && t === b[1]) || (f === b[1] && t === b[0]);
};
const show = (v: number | null | undefined) => (v === null || v === undefined ? "∞" : String(v));

export function GraphStage({ state }: { state: GraphState }) {
  const { nodes, edges, directed } = state;
  const n = nodes.length, rad = n <= 1 ? 0 : Math.min(125, 55 + n * 12);
  const pos = new Map(nodes.map((id, i) => { const a = -Math.PI / 2 + (2 * Math.PI * i) / Math.max(n, 1); return [id, { x: CX + rad * Math.cos(a), y: CY + rad * Math.sin(a) }]; }));
  const weighted = edges.some((e) => e.weight !== null);
  const style = (e: GEdge) => {
    if (state.active && same(e, state.active, directed)) return { stroke: "#d97706", w: 4, dash: undefined, mk: "amber" };
    if (state.chosen.some((c) => same(e, c, directed))) return { stroke: "#1f6f36", w: 4, dash: undefined, mk: "green" };
    if (state.rejected.some((c) => same(e, c, directed))) return { stroke: "#e11d48", w: 2, dash: "5 4", mk: "red" };
    return { stroke: "#94a3b8", w: 2, dash: undefined, mk: "gray" };
  };
  const markers: [string, string][] = [["gray", "#94a3b8"], ["amber", "#d97706"], ["green", "#1f6f36"], ["red", "#e11d48"]];
  return (
    <div className="space-y-2 rounded-xl bg-slate-50 p-2">
      <svg viewBox={`0 0 ${W} ${H}`} className="mx-auto block w-full max-w-[460px]" role="img" aria-label={`Graph with ${n} nodes and ${edges.length} edges`}>
        <defs>{markers.map(([id, c]) => <marker key={id} id={`g-${id}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill={c} /></marker>)}</defs>
        {edges.map((e) => {
          const a = pos.get(e.from)!, b = pos.get(e.to)!, dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len;
          const s = style(e), x1 = a.x + ux * NR, y1 = a.y + uy * NR, x2 = b.x - ux * (NR + (directed ? 4 : 0)), y2 = b.y - uy * (NR + (directed ? 4 : 0));
          return (
            <g key={`${e.from}${e.to}`}>
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={s.stroke} strokeWidth={s.w} strokeDasharray={s.dash} markerEnd={directed ? `url(#g-${s.mk})` : undefined} />
              {weighted && e.weight !== null && <g><rect x={(a.x + b.x) / 2 - 11} y={(a.y + b.y) / 2 - 9} width={22} height={18} rx={4} fill="#fff" opacity={0.92} /><text x={(a.x + b.x) / 2} y={(a.y + b.y) / 2 + 4} textAnchor="middle" fontSize="11" fontWeight={700} fill="#334155">{e.weight}</text></g>}
            </g>
          );
        })}
        {nodes.map((id) => {
          const p = pos.get(id)!, cur = state.current === id, seen = state.visited.includes(id);
          return (
            <g key={id}>
              <circle cx={p.x} cy={p.y} r={NR} fill={cur ? "#fde68a" : seen ? "#a7f3d0" : "#fff"} stroke={cur ? "#d97706" : seen ? "#1f6f36" : "#64748b"} strokeWidth={cur ? 3 : 2} />
              <text x={p.x} y={p.y + 5} textAnchor="middle" fontSize="13" fontWeight={700} fill="#0f172a">{id}</text>
            </g>
          );
        })}
      </svg>
      {state.table && (
        <div className="overflow-x-auto">
          <table className="mx-auto text-center text-xs" aria-label={`${state.tableLabel} table`}>
            <thead><tr><th className="px-2 text-left font-normal text-slate-500">node</th>{nodes.map((id) => <th key={id} className="min-w-9 px-1.5">{id}</th>)}</tr></thead>
            <tbody>
              <tr className="font-mono font-bold"><td className="px-2 text-left font-sans font-normal text-slate-500">{state.tableLabel}</td>{nodes.map((id) => <td key={id} className={`px-1.5 ${state.current === id ? "bg-amber-100" : ""}`}>{show(state.table![id])}</td>)}</tr>
              {state.pred && <tr className="font-mono"><td className="px-2 text-left font-sans font-normal text-slate-500">pred</td>{nodes.map((id) => <td key={id} className="px-1.5 text-slate-600">{state.pred![id] ?? "–"}</td>)}</tr>}
            </tbody>
          </table>
        </div>
      )}
      <dl className="flex flex-wrap justify-center gap-x-6 gap-y-1 text-xs">
        {state.frontierLabel && <div><dt className="inline text-slate-500">{state.frontierLabel} </dt><dd className="inline font-mono font-bold">[{state.frontier.join(", ")}]</dd></div>}
        {state.order.length > 0 && <div><dt className="inline text-slate-500">order </dt><dd className="inline font-mono font-bold">{state.order.join(" → ")}</dd></div>}
      </dl>
      <ul className="flex flex-wrap justify-center gap-x-3 gap-y-1 text-[11px] text-slate-600" aria-label="Legend">
        <li><span className="mr-1 inline-block h-1 w-4 bg-amber-600 align-middle" />edge being examined</li>
        <li><span className="mr-1 inline-block h-1 w-4 bg-emerald-700 align-middle" />tree / path / chosen</li>
        {state.rejected.length > 0 && <li><span className="mr-1 inline-block h-0 w-4 border-t-2 border-dashed border-rose-600 align-middle" />rejected</li>}
        <li><span className="mr-1 inline-block h-2.5 w-2.5 rounded-full border border-emerald-700 bg-emerald-200 align-middle" />visited</li>
      </ul>
    </div>
  );
}
