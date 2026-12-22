"use client";
import { Pause, Play, RotateCcw, SkipBack, SkipForward, StepBack, StepForward } from "lucide-react";
import type { Dispatch } from "react";
import { SPEEDS, atEnd, atStart, type Playback } from "@/engine/visualization/timeline";

type D = Dispatch<{ type: "next" } | { type: "prev" } | { type: "reset" } | { type: "toggle" } | { type: "seek"; index: number } | { type: "speed"; speed: number } | { type: "end" }>;
const btn = "grid h-9 w-9 place-items-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-40";

export function PlaybackControls({ state, dispatch }: { state: Playback; dispatch: D }) {
  const last = Math.max(0, state.length - 1);
  return (
    <div className="space-y-3" role="group" aria-label="Playback controls">
      <div className="flex flex-wrap items-center gap-2">
        <button className={btn} aria-label="Reset to first step" title="Reset (R)" onClick={() => dispatch({ type: "reset" })}><RotateCcw size={16} /></button>
        <button className={btn} aria-label="Previous step" title="Previous (←)" disabled={atStart(state)} onClick={() => dispatch({ type: "prev" })}><StepBack size={16} /></button>
        <button className="flex h-9 items-center gap-2 rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-40" aria-pressed={state.playing} disabled={state.length <= 1} onClick={() => dispatch({ type: "toggle" })} title="Play / pause (Space)">
          {state.playing ? <><Pause size={16} /> Pause</> : <><Play size={16} /> {atEnd(state) && state.length > 1 ? "Replay" : "Play"}</>}
        </button>
        <button className={btn} aria-label="Next step" title="Next (→)" disabled={atEnd(state)} onClick={() => dispatch({ type: "next" })}><StepForward size={16} /></button>
        <button className={btn} aria-label="Jump to last step" title="Last (End)" disabled={atEnd(state)} onClick={() => dispatch({ type: "end" })}><SkipForward size={16} /></button>
        <label className="ml-auto flex items-center gap-2 text-xs text-slate-600">Speed
          <select value={state.speed} onChange={(e) => dispatch({ type: "speed", speed: Number(e.target.value) })} className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm">
            {SPEEDS.map((s) => <option key={s} value={s}>{s}×</option>)}
          </select>
        </label>
      </div>
      <div className="flex items-center gap-3">
        <SkipBack size={14} className="text-slate-400" aria-hidden />
        <input type="range" min={0} max={last} value={state.index} onChange={(e) => dispatch({ type: "seek", index: Number(e.target.value) })} aria-label="Step progress" aria-valuetext={`Step ${state.index + 1} of ${state.length}`} className="h-2 flex-1 accent-brand" />
        <span className="w-20 text-right text-xs tabular-nums text-slate-600">Step {Math.min(state.index + 1, state.length)} / {state.length}</span>
      </div>
    </div>
  );
}
