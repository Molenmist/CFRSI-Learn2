import type { ListState } from "@/engine/execution/linear";

const NODE_W = 54, NODE_H = 36, GAP = 40, TOP = 70, LEFT = 24;

export function ListStage({ state }: { state: ListState }) {
  const { nodes, head, tail, pointers, highlight, changed } = state;
  const pos = new Map(nodes.map((n, i) => [n.id, i]));
  const xOf = (i: number) => LEFT + i * (NODE_W + GAP);
  const width = Math.max(320, LEFT * 2 + nodes.length * (NODE_W + GAP) + 30);
  const height = TOP + NODE_H + 72;
  const cy = TOP + NODE_H / 2;
  const labelsAt: Record<number, string[]> = {};
  for (const [label, id] of Object.entries(pointers)) { const i = pos.get(id); if (i !== undefined) (labelsAt[i] ??= []).push(label); }

  if (nodes.length === 0) {
    return <p className="grid h-40 place-items-center rounded-xl bg-slate-50 text-sm text-slate-600" role="img" aria-label="Empty list">head → <span className="font-mono font-bold">null</span> (the list is empty)</p>;
  }
  return (
    <div className="overflow-x-auto rounded-xl bg-slate-50 p-2">
      <svg width={width} height={height} className="mx-auto block" role="img" aria-label={`Linked list: ${nodes.map((n) => n.value).join(" then ")}`}>
        <defs>
          {[["ar", "#64748b"], ["ar-hot", "#e11d48"]].map(([id, c]) => <marker key={id} id={id} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill={c} /></marker>)}
        </defs>
        {nodes.map((n, i) => {
          const x = xOf(i), hot = changed.includes(n.id), j = n.next === null ? null : pos.get(n.next) ?? null;
          const stroke = hot ? "#e11d48" : "#64748b", mk = hot ? "url(#ar-hot)" : "url(#ar)";
          let arrow: React.ReactNode = null;
          if (n.next === null) arrow = <g><line x1={x + NODE_W} y1={cy} x2={x + NODE_W + 24} y2={cy} stroke={stroke} strokeWidth={2} markerEnd={mk} /><text x={x + NODE_W + 28} y={cy + 4} fontSize="11" fill="#64748b" fontFamily="monospace">null</text></g>;
          else if (j === i + 1) arrow = <line x1={x + NODE_W} y1={cy} x2={xOf(j) - 2} y2={cy} stroke={stroke} strokeWidth={2} markerEnd={mk} />;
          else if (j !== null) {
            const x2 = xOf(j) + NODE_W / 2, x1 = x + NODE_W / 2, up = j < i, y0 = up ? TOP + NODE_H : TOP, yc = up ? TOP + NODE_H + 34 : TOP - 34;
            arrow = <path d={`M ${x1} ${y0} Q ${(x1 + x2) / 2} ${yc + (up ? 24 : -24)} ${x2} ${y0}`} fill="none" stroke={stroke} strokeWidth={2} markerEnd={mk} />;
          }
          const lit = highlight.includes(n.id);
          return (
            <g key={n.id}>
              <rect x={x} y={TOP} width={NODE_W} height={NODE_H} rx={8} fill={lit ? "#fde68a" : "#d1fae5"} stroke={lit ? "#d97706" : "#1f6f36"} strokeWidth={2} />
              <text x={x + NODE_W / 2} y={cy + 5} textAnchor="middle" fontSize="14" fontWeight={700} fill="#0f172a">{n.value}</text>
              {arrow}
              <g fontSize="10" fontWeight={700} fill="#126196" textAnchor="middle">
                {n.id === head && <text x={x + NODE_W / 2} y={TOP - 30}>head ▼</text>}
                {n.id === tail && <text x={x + NODE_W / 2} y={TOP - 16}>tail ▼</text>}
                {(labelsAt[i] ?? []).map((l, k) => <text key={l} x={x + NODE_W / 2} y={TOP + NODE_H + 16 + k * 12}>▲ {l}</text>)}
              </g>
            </g>
          );
        })}
      </svg>
      <p className="px-2 pb-1 text-center text-[11px] text-slate-500"><span className="text-rose-600">Red arrows</span> were just changed. <span className="text-amber-700">Amber nodes</span> are being visited.</p>
    </div>
  );
}
