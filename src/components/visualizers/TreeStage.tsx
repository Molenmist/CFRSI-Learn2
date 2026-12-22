import type { TreeState } from "@/engine/execution/tree";

const SP = 46, VS = 64, R = 18, PAD = 28;

function colors(s: TreeState, id: number) {
  if (s.found === id) return { fill: "#9bdeae", stroke: "#1f6f36", w: 3 };
  if (s.created === id) return { fill: "#bae6fd", stroke: "#0284c7", w: 3 };
  if (s.removed === id) return { fill: "#fecdd3", stroke: "#e11d48", w: 3 };
  if (s.rotated.includes(id)) return { fill: "#ddd6fe", stroke: "#7c3aed", w: 3 };
  if (s.current === id) return { fill: "#fde68a", stroke: "#d97706", w: 3 };
  if (s.visited.includes(id)) return { fill: "#a7f3d0", stroke: "#1f6f36", w: 2 };
  if (s.path.includes(id)) return { fill: "#fef3c7", stroke: "#f59e0b", w: 2 };
  return { fill: "#ffffff", stroke: "#64748b", w: 2 };
}

export function TreeStage({ state }: { state: TreeState }) {
  const byId = new Map(state.nodes.map((n) => [n.id, n]));
  const pos = new Map<number, { x: number; y: number }>();
  let idx = 0, maxDepth = 0;
  const place = (id: number, depth: number) => {
    const n = byId.get(id)!; maxDepth = Math.max(maxDepth, depth);
    if (n.left !== null) place(n.left, depth + 1);
    pos.set(id, { x: idx++, y: depth });
    if (n.right !== null) place(n.right, depth + 1);
  };
  if (state.root !== null) place(state.root, 0);
  const X = (i: number) => PAD + i * SP, Y = (d: number) => PAD + d * VS;
  const width = Math.max(300, PAD * 2 + Math.max(0, idx - 1) * SP), height = PAD * 2 + maxDepth * VS + 14;
  const h = (id: number | null) => (id === null ? 0 : byId.get(id)!.height);

  return (
    <div className="space-y-2 rounded-xl bg-slate-50 p-2">
      {state.root === null ? (
        <p className="grid h-32 place-items-center text-sm text-slate-600" role="img" aria-label="Empty tree">The tree is empty.</p>
      ) : (
        <div className="overflow-x-auto">
          <svg width={width} height={height} className="mx-auto block" role="img" aria-label={`Tree with ${state.nodes.length} nodes, root ${byId.get(state.root)!.value}`}>
            {state.nodes.map((n) => [n.left, n.right].map((c, k) => {
              if (c === null || !pos.has(n.id) || !pos.has(c)) return null;
              const a = pos.get(n.id)!, b = pos.get(c)!;
              return <line key={`${n.id}-${k}`} x1={X(a.x)} y1={Y(a.y)} x2={X(b.x)} y2={Y(b.y)} stroke={state.path.includes(n.id) && state.path.includes(c) ? "#f59e0b" : "#94a3b8"} strokeWidth={2} />;
            }))}
            {state.nodes.map((n) => {
              const p = pos.get(n.id); if (!p) return null;
              const c = colors(state, n.id), bf = h(n.left) - h(n.right);
              return (
                <g key={n.id} className="transition-opacity motion-reduce:transition-none">
                  <circle cx={X(p.x)} cy={Y(p.y)} r={R} fill={c.fill} stroke={c.stroke} strokeWidth={c.w} />
                  <text x={X(p.x)} y={Y(p.y) + 5} textAnchor="middle" fontSize="13" fontWeight={700} fill="#0f172a">{n.value}</text>
                  {state.showHeight && <text x={X(p.x)} y={Y(p.y) + R + 12} textAnchor="middle" fontSize="9" fill={Math.abs(bf) > 1 ? "#e11d48" : "#475569"}>h{n.height} · bf {bf > 0 ? `+${bf}` : bf}</text>}
                </g>
              );
            })}
          </svg>
        </div>
      )}
      {state.array && state.array.length > 0 && (
        <div className="flex flex-wrap items-center justify-center gap-1" aria-label={`Array form: ${state.array.join(", ")}`}>
          <span className="mr-1 text-[11px] text-slate-500">array</span>
          {state.array.map((v, i) => <span key={i} className={`grid h-8 min-w-8 place-items-center rounded border px-1 text-xs font-bold ${state.current === i + 1 ? "border-amber-500 bg-amber-200" : "border-slate-300 bg-white"}`} title={`index ${i}`}>{v}</span>)}
        </div>
      )}
      {(state.queue.length > 0 || state.output.length > 0) && (
        <dl className="flex flex-wrap justify-center gap-x-6 gap-y-1 text-xs">
          {state.queue.length > 0 && <div><dt className="inline text-slate-500">queue </dt><dd className="inline font-mono font-bold">[{state.queue.join(", ")}]</dd></div>}
          {state.output.length > 0 && <div><dt className="inline text-slate-500">output so far </dt><dd className="inline font-mono font-bold">{state.output.join(", ")}</dd></div>}
        </dl>
      )}
      <ul className="flex flex-wrap justify-center gap-x-3 gap-y-1 text-[11px] text-slate-600" aria-label="Legend">
        {[["#fde68a", "current"], ["#fef3c7", "on the path"], ["#a7f3d0", "visited"], ["#bae6fd", "new"], ["#ddd6fe", "rotated / swapped"], ["#fecdd3", "being removed"]].map(([c, l]) => <li key={l} className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full border border-slate-400" style={{ background: c }} />{l}</li>)}
      </ul>
    </div>
  );
}
