import type { Frame, Vars } from "./types";

export const MAX_FRAMES = 6000;

export class TraceLimitError extends Error {
  constructor() {
    super(`Trace exceeded ${MAX_FRAMES} frames. Use a smaller input.`);
    this.name = "TraceLimitError";
  }
}

/** Collects frames. Counters live here so every frame carries the totals so far. */
export class Recorder<S> {
  readonly frames: Frame<S>[] = [];
  private readonly counters: Record<string, number> = {};

  count(key: string, by = 1): void {
    this.counters[key] = (this.counters[key] ?? 0) + by;
  }

  get(key: string): number {
    return this.counters[key] ?? 0;
  }

  push(anchor: string, message: string, vars: Vars, state: S): void {
    if (this.frames.length >= MAX_FRAMES) throw new TraceLimitError();
    this.frames.push({
      anchor,
      message,
      vars: structuredClone(vars),
      stats: { ...this.counters },
      state: structuredClone(state),
    });
  }
}
