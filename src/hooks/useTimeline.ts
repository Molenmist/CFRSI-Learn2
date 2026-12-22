"use client";
import { useCallback, useEffect, useReducer } from "react";
import * as T from "@/engine/visualization/timeline";

type Action =
  | { type: "next" } | { type: "prev" } | { type: "reset" } | { type: "toggle" } | { type: "pause" }
  | { type: "tick" } | { type: "seek"; index: number } | { type: "speed"; speed: number } | { type: "end" };

function reducer(p: T.Playback, a: Action): T.Playback {
  switch (a.type) {
    case "next": return T.next(p);
    case "prev": return T.prev(p);
    case "reset": return T.reset(p);
    case "toggle": return T.togglePlay(p);
    case "pause": return T.pause(p);
    case "tick": return T.tick(p);
    case "seek": return T.seek(p, a.index);
    case "speed": return T.setSpeed(p, a.speed);
    case "end": return T.seek(T.pause(p), p.length - 1);
  }
}

/** Playback state + timer for a trace of `length` frames. Remount (change `key`) to load a new trace. */
export function useTimeline(length: number) {
  const [state, dispatch] = useReducer(reducer, length, (n) => T.createPlayback(n));
  useEffect(() => {
    if (!state.playing) return;
    const id = window.setInterval(() => dispatch({ type: "tick" }), T.intervalMs(state));
    return () => window.clearInterval(id);
  }, [state.playing, state.speed, state]);

  /** Keyboard: Space play/pause, ←/→ step, Home/R reset, End last frame, +/- speed. */
  const onKeyDown = useCallback((e: React.KeyboardEvent) => {
    const t = e.target as HTMLElement;
    if (t.closest("input, select, textarea")) return;
    const isButton = t.tagName === "BUTTON";
    switch (e.key) {
      case " ": if (isButton) return; e.preventDefault(); dispatch({ type: "toggle" }); break;
      case "ArrowRight": e.preventDefault(); dispatch({ type: "next" }); break;
      case "ArrowLeft": e.preventDefault(); dispatch({ type: "prev" }); break;
      case "Home": case "r": case "R": e.preventDefault(); dispatch({ type: "reset" }); break;
      case "End": e.preventDefault(); dispatch({ type: "end" }); break;
      case "+": case "=": e.preventDefault(); dispatch({ type: "speed", speed: T.SPEEDS[Math.min(T.SPEEDS.length - 1, T.SPEEDS.indexOf(state.speed as 1) + 1)] }); break;
      case "-": e.preventDefault(); dispatch({ type: "speed", speed: T.SPEEDS[Math.max(0, T.SPEEDS.indexOf(state.speed as 1) - 1)] }); break;
    }
  }, [state.speed]);

  return { state, dispatch, onKeyDown };
}
