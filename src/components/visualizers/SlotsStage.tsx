import type { SlotsState } from "@/engine/execution/linear";

const cellBase = "grid place-items-center rounded-lg border-2 text-sm font-bold tabular-nums transition-colors duration-300 motion-reduce:transition-none";

export function SlotsStage({ state }: { state: SlotsState }) {
  const { kind, slots, pointers, focus, event, capacity } = state;
  const byIndex: Record<number, string[]> = {};
  for (const [label, i] of Object.entries(pointers)) (byIndex[i] ??= []).push(label);
  const cell = (v: number | null, i: number, size: string) => {
    const live = v !== null;
    const isFocus = focus === i;
    const tone = isFocus ? "border-amber-500 bg-amber-200 text-amber-950" : live ? "border-brand bg-emerald-100 text-emerald-950" : "border-dashed border-slate-300 bg-white text-slate-300";
    return <div className={`${cellBase} ${size} ${tone}`} title={`index ${i}: ${live ? v : "empty"}`}>{live ? v : ""}</div>;
  };
  const vertical = kind === "stack";
  return (
    <div className="rounded-xl bg-slate-50 p-3" role="img" aria-label={`${kind} with ${state.size} of ${capacity} slots used: ${slots.map((s) => (s === null ? "empty" : s)).join(", ")}`}>
      {event !== "ok" && (
        <p role="alert" className="mb-3 rounded-lg border border-rose-300 bg-rose-100 px-3 py-2 text-center text-sm font-bold text-rose-900">
          {event === "overflow" ? "OVERFLOW: no room for another value" : "UNDERFLOW: nothing to remove"}
        </p>
      )}
      {vertical ? (
        <div className="mx-auto flex w-fit flex-col-reverse gap-1.5">
          {slots.map((v, i) => (
            <div key={i} className="flex items-center gap-3">
              <span className="w-6 text-right text-[10px] text-slate-400">{i}</span>
              {cell(v, i, "h-10 w-28")}
              <span className="w-12 text-xs font-bold text-brand">{(byIndex[i] ?? []).map((l) => `◀ ${l}`).join(" ")}</span>
            </div>
          ))}
          <p className="text-center text-[10px] uppercase tracking-wide text-slate-400">bottom</p>
        </div>
      ) : (
        <div className="overflow-x-auto pb-1">
          <div className="mx-auto flex w-fit gap-1.5">
            {slots.map((v, i) => (
              <div key={i} className="flex w-12 flex-col items-center gap-1">
                {cell(v, i, "h-12 w-12")}
                <span className="text-[10px] text-slate-400">{i}</span>
                <span className="h-8 text-center text-[10px] font-bold leading-3 text-brand">{(byIndex[i] ?? []).map((l) => <span key={l} className="block">▲ {l}</span>)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
      <p className="mt-2 text-center text-xs text-slate-600">
        {state.size} / {capacity} used{state.outputs.length > 0 && <> · returned so far: <strong className="font-mono">{state.outputs.join(", ")}</strong></>}
      </p>
    </div>
  );
}
