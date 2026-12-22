"use client";
import { useMemo, useState } from "react";
import { ALGORITHM_LESSONS, getAlgorithmLesson, type AlgoRun, type AlgorithmLesson } from "@/content/dsa/algorithms";
import { MAX_CAPACITY } from "@/engine/execution/linear";
import { InputError, MAX_VIS_ARRAY, parseNumberList } from "@/engine/execution/input";
import { TraceLimitError } from "@/engine/visualization/recorder";
import { useTimeline } from "@/hooks/useTimeline";
import { ArrayStage } from "@/components/visualizers/ArrayStage";
import { ListStage } from "@/components/visualizers/ListStage";
import { GraphStage } from "@/components/visualizers/GraphStage";
import { TreeStage } from "@/components/visualizers/TreeStage";
import { SlotsStage } from "@/components/visualizers/SlotsStage";
import { searchView, sortView } from "@/components/visualizers/array-view";
import { CodePanel } from "@/components/code/CodePanel";
import { PlaybackControls } from "./PlaybackControls";
import { VariableInspector } from "./VariableInspector";

function Stage({ run, index }: { run: AlgoRun; index: number }) {
  switch (run.kind) {
    case "sort": case "array": return <ArrayStage view={sortView(run.trace.frames[index].state)} />;
    case "search": return <ArrayStage view={searchView(run.trace.frames[index].state)} />;
    case "slots": return <SlotsStage state={run.trace.frames[index].state} />;
    case "list": return <ListStage state={run.trace.frames[index].state} />;
    case "tree": return <TreeStage state={run.trace.frames[index].state} />;
    case "heap": return <TreeStage state={run.trace.frames[index].state} />;
    case "graph": return <GraphStage state={run.trace.frames[index].state} />;
  }
}

function Player({ run, listing }: { run: AlgoRun; listing: AlgorithmLesson["listing"] }) {
  const { state, dispatch, onKeyDown } = useTimeline(run.trace.frames.length);
  const frame = run.trace.frames[state.index];
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]" onKeyDown={onKeyDown}>
      <div className="space-y-3 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-brand" tabIndex={0} aria-label="Visualization. Space plays or pauses, arrow keys step, R resets.">
        <Stage run={run} index={state.index} />
        <p className="min-h-12 rounded-xl border border-brand-200 bg-brand-50 p-3 text-sm text-brand-950" role="status" aria-live="polite"><span className="font-semibold">Step {state.index + 1}: </span>{frame.message}</p>
        <PlaybackControls state={state} dispatch={dispatch} />
        <VariableInspector vars={frame.vars} stats={frame.stats} />
      </div>
      <CodePanel listing={listing} anchor={frame.anchor} />
    </div>
  );
}

const randomList = () => Array.from({ length: 8 }, () => Math.floor(Math.random() * 90) + 5);
const field = "mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal text-slate-900";
const ghost = "rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50";

export function AlgorithmLab({ slug }: { slug: string }) {
  const lesson = getAlgorithmLesson(slug) ?? ALGORITHM_LESSONS[0];
  const arr: NonNullable<AlgorithmLesson["inputs"]> | null = lesson.kind === "array" ? lesson.inputs ?? {} : null;
  const isOps = arr ? !!arr.ops : ["slots", "list", "tree", "heap", "graph"].includes(lesson.kind);
  const usesNumbers = arr ? arr.numbers !== false : !["slots", "tree", "graph"].includes(lesson.kind);
  const targetLabel = lesson.kind === "search" ? "Target" : arr?.target;
  const wordLabel = arr?.text;
  const initial = { word: lesson.defaultText ?? "",  graph: lesson.defaultGraph ?? "", start: lesson.defaultStart ?? "", text: lesson.defaultInput.join(", "), target: String(lesson.defaultTarget), ops: lesson.defaultOps, cap: String(lesson.defaultCapacity) };
  const [form, setForm] = useState(initial);
  const [applied, setApplied] = useState(initial);
  const [formError, setFormError] = useState<string | null>(null);
  const [runId, setRunId] = useState(0);
  const set = (k: keyof typeof initial) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const result = useMemo(() => {
    try {
      const run = lesson.run({ numbers: parseNumberList(applied.text), target: Number(applied.target), ops: applied.ops, capacity: Number(applied.cap), graph: applied.graph, start: applied.start, text: applied.word });
      return { run, error: null as string | null, needsSort: false };
    } catch (e) {
      if (e instanceof InputError || e instanceof TraceLimitError) return { run: null, error: e.message, needsSort: /sorted/.test(e.message) };
      throw e;
    }
  }, [lesson, applied]);

  const apply = (next = form) => {
    if (targetLabel && (next.target.trim() === "" || !Number.isFinite(Number(next.target)))) { setFormError(`${targetLabel} must be a number.`); return; }
    if (lesson.kind === "slots" && (next.cap.trim() === "" || !Number.isFinite(Number(next.cap)))) { setFormError("Capacity must be a number."); return; }
    setFormError(null); setApplied(next); setRunId((n) => n + 1);
  };
  const setAndApply = (patch: Partial<typeof initial>) => { const n = { ...form, ...patch }; setForm(n); apply(n); };
  const reset = () => { setForm(initial); apply(initial); };

  return (
    <section aria-labelledby="lab-title" className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 md:p-5">
      <h2 id="lab-title" className="text-lg font-bold">Try it</h2>
      <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); apply(); }}>
        {usesNumbers && (
          <label className="min-w-56 flex-1 text-xs font-semibold text-slate-600">{typeof arr?.numbers === "string" ? arr.numbers : lesson.kind === "list" ? `Starting list (up to 12 numbers)` : lesson.kind === "heap" ? "Starting values (up to 15)" : `Numbers (up to ${MAX_VIS_ARRAY}, separated by commas)`}
            <input value={form.text} onChange={set("text")} className={field} inputMode="numeric" />
          </label>
        )}
        {wordLabel && <label className="min-w-48 flex-1 text-xs font-semibold text-slate-600">{wordLabel}<input value={form.word} onChange={set("word")} className={`${field} font-mono`} spellCheck={false} maxLength={40} /></label>}
        {targetLabel && <label className={lesson.kind === "search" ? "w-28 text-xs font-semibold text-slate-600" : "w-44 text-xs font-semibold text-slate-600"}>{targetLabel}<input value={form.target} onChange={set("target")} className={field} inputMode="numeric" /></label>}
        {lesson.kind === "slots" && <label className="w-28 text-xs font-semibold text-slate-600">Capacity (1–{MAX_CAPACITY})<input value={form.cap} onChange={set("cap")} className={field} inputMode="numeric" /></label>}
        {lesson.kind === "graph" && <label className="min-w-72 flex-[2] text-xs font-semibold text-slate-600">Edges: {lesson.graphHelp}<input value={form.graph} onChange={set("graph")} className={`${field} font-mono`} spellCheck={false} /></label>}
        {lesson.kind === "graph" && lesson.needsStart && <label className="w-24 text-xs font-semibold text-slate-600">Start node<input value={form.start} onChange={set("start")} className={`${field} font-mono`} spellCheck={false} /></label>}
        {isOps && lesson.kind !== "graph" && <label className="min-w-72 flex-[2] text-xs font-semibold text-slate-600">Operations: {lesson.opsHelp}<input value={form.ops} onChange={set("ops")} className={`${field} font-mono`} spellCheck={false} /></label>}
        <button type="submit" className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700">Run</button>
        {!isOps && <button type="button" className={ghost} onClick={() => setAndApply({ text: (lesson.needsSorted ? randomList().sort((a, b) => a - b) : randomList()).join(", ") })}>Random</button>}
        {isOps && <button type="button" className={ghost} onClick={reset}>Reset example</button>}
        {lesson.needsSorted && <button type="button" className={ghost} onClick={() => { try { setAndApply({ text: parseNumberList(form.text).sort((a, b) => a - b).join(", ") }); } catch (e) { setFormError(e instanceof Error ? e.message : "Invalid input."); } }}>Sort my input</button>}
      </form>
      {(formError || result.error) && (
        <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900">{formError ?? result.error}{result.needsSort && " Use “Sort my input” to fix it."}</p>
      )}
      {result.run && <Player key={runId} run={result.run} listing={lesson.listing} />}
    </section>
  );
}
