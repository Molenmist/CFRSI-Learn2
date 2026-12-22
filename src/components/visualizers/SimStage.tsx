import type { SimNode, SimState } from "@/engine/simulation/core";

const COL_W = 190, ROW_H = 92, BOX_W = 150, BOX_H = 68, PAD = 14;
const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

const TONE: Record<NonNullable<SimNode["status"]>, { fill: string; stroke: string; bar: string }> = {
  ok: { fill: "#ffffff", stroke: "#1679bb", bar: "#278b43" },
  hot: { fill: "#fff7e6", stroke: "#d97706", bar: "#d97706" },
  down: { fill: "#fff1f2", stroke: "#e11d48", bar: "#e11d48" },
  new: { fill: "#eff8ff", stroke: "#0284c7", bar: "#0284c7" },
  idle: { fill: "#f8fafc", stroke: "#94a3b8", bar: "#94a3b8" },
};

/** Draws any SimState: boxes in columns, links between them, a load bar per box, and readouts underneath. Pure rendering, no state. */
export function SimStage({ state, caption }: { state: SimState; caption?: string }) {
  const { nodes, links, readouts } = state;
  if (nodes.length === 0) return null;
  const maxCol = Math.max(...nodes.map((n) => n.col));
  const perCol = new Map<number, number>();
  for (const n of nodes) perCol.set(n.col, (perCol.get(n.col) ?? 0) + 1);
  const maxRows = Math.max(...perCol.values());
  const width = PAD * 2 + maxCol * COL_W + BOX_W, height = PAD * 2 + (maxRows - 1) * ROW_H + BOX_H;
  const pos = (n: SimNode) => ({ x: PAD + n.col * COL_W, y: PAD + n.row * ROW_H + ((maxRows - (perCol.get(n.col) ?? 1)) * ROW_H) / 2 });
  const byId = new Map(nodes.map((n) => [n.id, n]));

  return (
    <figure className="space-y-2 rounded-xl bg-slate-50 p-2">
      <div className="overflow-x-auto">
        <svg viewBox={`0 0 ${width} ${height}`} className="mx-auto block h-auto w-full" style={{ minWidth: Math.min(width, 520), maxWidth: width + 60 }} role="img" aria-label={caption ?? `Diagram: ${nodes.map((n) => n.label).join(", ")}`}>
          <defs>
            {[["a", "#94a3b8"], ["b", "#d97706"]].map(([id, c]) => <marker key={id} id={`sim-${id}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill={c} /></marker>)}
          </defs>
          {links.map((l, i) => {
            const a = byId.get(l.from), b = byId.get(l.to); if (!a || !b) return null;
            const pa = pos(a), pb = pos(b), x1 = pa.x + BOX_W, y1 = pa.y + BOX_H / 2, x2 = pb.x - 3, y2 = pb.y + BOX_H / 2;
            return (
              <g key={i}>
                <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={l.active ? "#d97706" : "#94a3b8"} strokeWidth={l.active ? 3 : 1.5} strokeDasharray={l.dashed ? "5 4" : undefined} markerEnd={`url(#sim-${l.active ? "b" : "a"})`} />
                {l.label && <text x={(x1 + x2) / 2} y={(y1 + y2) / 2 - 5} textAnchor="middle" fontSize="10" fontWeight={700} fill="#b45309">{l.label}</text>}
              </g>
            );
          })}
          {nodes.map((n) => {
            const p = pos(n), t = TONE[n.status ?? "ok"];
            return (
              <g key={n.id}>
                <title>{[n.label, n.sub, n.value].filter((x) => x !== undefined && x !== "").join(" · ")}</title>
                <rect x={p.x} y={p.y} width={BOX_W} height={BOX_H} rx={10} fill={t.fill} stroke={t.stroke} strokeWidth={n.status && n.status !== "ok" ? 2.5 : 1.8} />
                <text x={p.x + 10} y={p.y + 18} fontSize="12" fontWeight={700} fill="#0f172a">{clip(n.label, 20)}</text>
                {n.value !== undefined && <text x={p.x + BOX_W - 10} y={p.y + 18} textAnchor="end" fontSize="12" fontWeight={700} fill={t.stroke}>{clip(String(n.value), 11)}</text>}
                {n.sub && <text x={p.x + 10} y={p.y + 36} fontSize="10" fill="#475569">{clip(n.sub, 27)}</text>}
                {n.load !== undefined && <g><rect x={p.x + 10} y={p.y + BOX_H - 16} width={BOX_W - 20} height={7} rx={3.5} fill="#e2e8f0" /><rect x={p.x + 10} y={p.y + BOX_H - 16} width={Math.max(0, Math.min(1, n.load)) * (BOX_W - 20)} height={7} rx={3.5} fill={t.bar} /></g>}
              </g>
            );
          })}
        </svg>
      </div>
      {readouts.length > 0 && (
        <dl className="flex flex-wrap justify-center gap-x-5 gap-y-1 text-xs">
          {readouts.map((r) => <div key={r.label}><dt className="inline text-slate-500">{r.label} </dt><dd className="inline font-mono font-bold text-slate-800">{r.value}</dd></div>)}
        </dl>
      )}
    </figure>
  );
}
