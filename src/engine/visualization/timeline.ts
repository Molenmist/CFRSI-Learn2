/**
 * Playback model shared by every visualizer. Pure functions, no timers, so it is fully testable.
 * The React hook (src/hooks/useTimeline.ts) only adds the interval and keyboard wiring.
 */
export interface Playback {
  index: number;
  length: number;
  playing: boolean;
  speed: number;
}

export const SPEEDS = [0.25, 0.5, 1, 2, 4] as const;
const BASE_INTERVAL_MS = 900;

export function createPlayback(length: number, speed = 1): Playback {
  const len = Math.max(0, Math.floor(length));
  return { index: 0, length: len, playing: false, speed: SPEEDS.includes(speed as (typeof SPEEDS)[number]) ? speed : 1 };
}

const lastIndex = (p: Playback) => Math.max(0, p.length - 1);
const clamp = (p: Playback, i: number) => Math.min(Math.max(0, Math.trunc(i)), lastIndex(p));

export const atStart = (p: Playback) => p.index <= 0;
export const atEnd = (p: Playback) => p.index >= lastIndex(p);
export const intervalMs = (p: Playback) => Math.round(BASE_INTERVAL_MS / p.speed);

/** Progress as 0..1. A single-frame trace counts as complete. */
export function progress(p: Playback): number {
  return p.length <= 1 ? 1 : p.index / (p.length - 1);
}

export function seek(p: Playback, i: number): Playback {
  const index = Number.isFinite(i) ? clamp(p, i) : p.index;
  return { ...p, index, playing: p.playing && index < lastIndex(p) };
}
export const next = (p: Playback): Playback => ({ ...seek(p, p.index + 1) });
export const prev = (p: Playback): Playback => ({ ...seek(p, p.index - 1) });
export const reset = (p: Playback): Playback => ({ ...p, index: 0, playing: false });
export const pause = (p: Playback): Playback => ({ ...p, playing: false });

/** Pressing play at the end restarts from the beginning, like a media player. */
export function play(p: Playback): Playback {
  if (p.length <= 1) return { ...p, playing: false };
  return { ...p, index: atEnd(p) ? 0 : p.index, playing: true };
}

export const togglePlay = (p: Playback): Playback => (p.playing ? pause(p) : play(p));

export function setSpeed(p: Playback, speed: number): Playback {
  return SPEEDS.includes(speed as (typeof SPEEDS)[number]) ? { ...p, speed } : p;
}

/** Advance one tick while playing; stops by itself on the last frame. */
export function tick(p: Playback): Playback {
  if (!p.playing) return p;
  const n = seek(p, p.index + 1);
  return atEnd(n) ? { ...n, playing: false } : n;
}

/** Swap in a new trace length (input changed), keeping nothing stale. */
export function withLength(p: Playback, length: number): Playback {
  return { ...createPlayback(length, p.speed) };
}
