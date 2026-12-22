import type { ArrayView } from "./array-view";

const H = 180; // px available for the tallest bar

function role(v: ArrayView, i: number): { bar: string; label: string; faded: boolean } {
  const faded = v.faded.includes(i) || (v.active !== null && (i < v.active[0] || i > v.active[1]));
  if (v.found === i) return { bar: "bg-emerald-600 ring-2 ring-emerald-300", label: "found", faded: false };
  if (v.swapped.includes(i)) return { bar: "bg-rose-500", label: "changed", faded };
  if (v.compare.includes(i) || v.current === i) return { bar: "bg-amber-400", label: "comparing", faded: false };
  if (v.pivot === i) return { bar: "bg-violet-500", label: "pivot", faded };
  if (v.sorted.includes(i)) return { bar: "bg-emerald-400", label: "sorted", faded };
  return { bar: "bg-slate-300", label: "unsorted", faded };
}

function scale(min: number, max: number) {
  const span = max - min || 1;
  return (n: number) => 28 + ((n - min) / span) * (H - 28);
}

export function ArrayStage({ view }: { view: ArrayView }) {
  const all = view.labels ? [0] : [...view.array, ...(view.aux ?? [])];
  const min = all.length ? Math.min(...all) : 0, max = all.length ? Math.max(...all) : 0;
  const h = scale(min, max);
  const byIndex: Record<number, string[]> = {};
  for (const [label, idx] of Object.entries(view.markers)) (byIndex[idx] ??= []).push(label);

  if (view.array.length === 0) {
    return <p className="grid h-48 place-items-center rounded-xl bg-slate-50 text-sm text-slate-500">The array is empty. Add some numbers above.</p>;
  }
  const narrow = view.array.length > 14;
  return (
    <div className="overflow-x-auto rounded-xl bg-slate-50 p-3" role="img" aria-label={`Array: ${view.array.join(", ")}`}>
      {view.aux && (
        <div className="mb-2 flex items-end justify-center gap-1" aria-hidden>
          <span className="mr-2 text-xs text-slate-500">copies</span>
          {view.aux.map((n, i) => (
            <span key={i} className={`grid h-7 min-w-8 place-items-center rounded border px-1 text-xs ${view.auxCompare.includes(i) ? "border-amber-500 bg-amber-100 font-bold" : "border-slate-300 bg-white"}`}>{n}</span>
          ))}
        </div>
      )}
      <div className="mx-auto flex w-fit items-end gap-1.5" style={{ height: H + 56 }}>
        {view.array.map((n, i) => {
          const r = role(view, i);
          return (
            <div key={i} className={`flex flex-col items-center justify-end ${narrow ? "w-7" : "w-10 sm:w-12"} ${r.faded ? "opacity-35" : ""} transition-opacity motion-reduce:transition-none`}>
              <span className="mb-1 text-xs font-semibold tabular-nums text-slate-700">{view.labels ? view.labels[i] : n}</span>
              <div className={`w-full rounded-t-md ${r.bar} transition-[height,background-color] duration-300 motion-reduce:transition-none`} style={{ height: view.labels ? 40 : h(n) }} title={`index ${i}: ${n} (${r.label})`} />
              <span className="mt-1 text-[10px] text-slate-400">{i}</span>
              <span className="h-8 text-center text-[10px] font-bold leading-3 text-brand">{(byIndex[i] ?? []).map((l) => <span key={l} className="block">▲{l}</span>)}</span>
            </div>
          );
        })}
      </div>
      <ul className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-[11px] text-slate-600" aria-label="Legend">
        {[["bg-amber-400", "comparing"], ["bg-rose-500", "changed"], ["bg-violet-500", "pivot"], ["bg-emerald-400", "sorted"], ["bg-slate-300", "unsorted"]].map(([c, l]) => (
          <li key={l} className="flex items-center gap-1"><span className={`h-2.5 w-2.5 rounded-sm ${c}`} />{l}</li>
        ))}
      </ul>
    </div>
  );
}
