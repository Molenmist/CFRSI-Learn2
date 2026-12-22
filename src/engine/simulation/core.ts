import { InputError } from "@/engine/execution/input";
import { Recorder } from "@/engine/visualization/recorder";
import type { Trace, Vars } from "@/engine/visualization/types";

/** One drawable box in a simulation diagram. Boxes are laid out in columns, left to right. */
export interface SimNode {
  id: string; label: string; sub?: string; value?: number | string;
  /** 0..1 fill of the load bar (utilisation, queue fullness, cache fullness) */
  load?: number;
  status?: "ok" | "down" | "hot" | "idle" | "new";
  col: number; row: number;
}
export interface SimLink { from: string; to: string; active?: boolean; label?: string; dashed?: boolean }
export interface SimState { nodes: SimNode[]; links: SimLink[]; /** small labelled readouts shown under the diagram */ readouts: { label: string; value: string }[] }
export type SimTrace<R> = Trace<SimState, R>;

/** Deterministic PRNG (mulberry32). Same seed, same sequence, on every machine. */
export function rng(seed: number): () => number {
  let a = (seed >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const randInt = (r: () => number, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));

/** 32-bit FNV-1a: a stable, well-spread string hash used for hash-based routing and sharding. */
export function fnv1a(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}

export class SimRecorder extends Recorder<SimState> {
  frame(anchor: string, message: string, vars: Vars, state: SimState) { this.push(anchor, message, vars, state); }
}
export const node = (id: string, label: string, col: number, row: number, o: Partial<SimNode> = {}): SimNode => ({ id, label, col, row, ...o });

// ───────── parameter specs: the form is generated from these, and input is validated against them ─────────
export type ParamSpec =
  | { key: string; label: string; kind: "int"; min: number; max: number; default: number; help?: string }
  | { key: string; label: string; kind: "select"; options: { value: string; label: string }[]; default: string; help?: string }
  | { key: string; label: string; kind: "text"; default: string; maxLength: number; help?: string };

export type Params = Record<string, number | string>;

export function readParams(spec: ParamSpec[], raw: Record<string, string | number | undefined>): Params {
  const out: Params = {};
  for (const p of spec) {
    const v = raw[p.key] ?? p.default;
    if (p.kind === "int") {
      const n = typeof v === "number" ? v : Number(String(v).trim());
      if (String(v).trim() === "" || !Number.isInteger(n)) throw new InputError(`${p.label} must be a whole number.`);
      if (n < p.min || n > p.max) throw new InputError(`${p.label} must be between ${p.min} and ${p.max}.`);
      out[p.key] = n;
    } else if (p.kind === "select") {
      const s = String(v);
      if (!p.options.some((o) => o.value === s)) throw new InputError(`${p.label}: choose one of ${p.options.map((o) => o.label).join(", ")}.`);
      out[p.key] = s;
    } else {
      const s = String(v).trim();
      if (s.length > p.maxLength) throw new InputError(`${p.label} is too long (at most ${p.maxLength} characters).`);
      out[p.key] = s;
    }
  }
  return out;
}

export const pct = (n: number, d: number) => (d === 0 ? 0 : Math.round((n / d) * 1000) / 10);
