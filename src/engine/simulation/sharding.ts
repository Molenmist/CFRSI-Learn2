import { SimRecorder, fnv1a, node, pct, randInt, rng, type ParamSpec, type SimState, type SimTrace } from "./core";

export type ShardStrategy = "hash-mod" | "range" | "consistent";
export interface ShardParams { strategy: ShardStrategy; shards: number; keys: number; hot: number; addShard: number; seed: number }
export interface ShardResult { counts: number[]; afterCounts: number[] | null; moved: number; movedFraction: number; imbalance: number; placement: number[] }

export const SHARD_SPEC: ParamSpec[] = [
  { key: "strategy", label: "Sharding strategy", kind: "select", default: "hash-mod", options: [{ value: "hash-mod", label: "Hash mod N" }, { value: "range", label: "Key ranges" }, { value: "consistent", label: "Consistent hashing" }] },
  { key: "shards", label: "Shards", kind: "int", min: 2, max: 8, default: 4 },
  { key: "keys", label: "Keys (rows)", kind: "int", min: 10, max: 400, default: 120 },
  { key: "hot", label: "% of keys clustered in one small key range (hotspot)", kind: "int", min: 0, max: 90, default: 0 },
  { key: "addShard", label: "Add one shard afterwards (1 = yes)", kind: "int", min: 0, max: 1, default: 1 },
  { key: "seed", label: "Random seed", kind: "int", min: 1, max: 9999, default: 3 },
];
export const KEY_SPACE = 10_000;
const VNODES = 40;

/** Consistent-hash ring: each shard owns VNODES points on a 32-bit ring; a key belongs to the first point at or after its hash. */
export function buildRing(shards: number): { point: number; shard: number }[] {
  const ring: { point: number; shard: number }[] = [];
  for (let s = 0; s < shards; s++) for (let v = 0; v < VNODES; v++) ring.push({ point: fnv1a(`shard-${s}#${v}`), shard: s });
  return ring.sort((a, b) => a.point - b.point || a.shard - b.shard);
}
export function placeKey(strategy: ShardStrategy, key: number, shards: number, ring?: { point: number; shard: number }[]): number {
  if (strategy === "hash-mod") return fnv1a(`key-${key}`) % shards;
  if (strategy === "range") return Math.min(shards - 1, Math.floor(key / (KEY_SPACE / shards)));
  const r = ring ?? buildRing(shards), h = fnv1a(`key-${key}`);
  let lo = 0, hi = r.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (r[mid].point < h) lo = mid + 1; else hi = mid; }
  return r[lo % r.length].shard;
}
const count = (placement: number[], n: number) => { const c = Array(n).fill(0) as number[]; for (const s of placement) c[s]++; return c; };
const imbalanceOf = (c: number[]) => { const mean = c.reduce((a, b) => a + b, 0) / c.length; return mean === 0 ? 1 : Math.round((Math.max(...c) / mean) * 100) / 100; };

export function runSharding(p: ShardParams): SimTrace<ShardResult> {
  const r = rng(p.seed), rec = new SimRecorder();
  const keys = Array.from({ length: p.keys }, () => (r() * 100 < p.hot ? randInt(r, 0, KEY_SPACE * 0.05) : randInt(r, 0, KEY_SPACE - 1)));
  const ring = p.strategy === "consistent" ? buildRing(p.shards) : undefined;
  const placement = keys.map((k) => placeKey(p.strategy, k, p.shards, ring));
  const view = (counts: number[], note: string, fresh: number | null, moving = false): SimState => {
    const max = Math.max(1, ...counts);
    return {
      nodes: [node("r", "Router", 0, 0, { sub: p.strategy }), ...counts.map((c, i) => node(`s${i}`, `Shard ${i + 1}`, 1, i, { value: `${c} keys`, load: c / max, status: fresh === i ? "new" : c === max && counts.length > 1 && max > (counts.reduce((a, b) => a + b, 0) / counts.length) * 1.5 ? "hot" : "ok" }))],
      links: counts.map((_, i) => ({ from: "r", to: `s${i}`, active: moving, dashed: !moving })),
      readouts: [{ label: "imbalance (max ÷ mean)", value: String(imbalanceOf(counts)) }, { label: "note", value: note }],
    };
  };
  const start = Array(p.shards).fill(0) as number[];
  rec.frame("start", `Place ${p.keys} keys across ${p.shards} shards with ${p.strategy === "hash-mod" ? "hash(key) mod N" : p.strategy === "range" ? "equal key ranges" : "a consistent-hash ring"}.${p.hot ? ` ${p.hot}% of the keys fall in one narrow range.` : ""}`, { keys: p.keys }, view(start, "empty", null));
  const steps = 5;
  for (let s = 1; s <= steps; s++) {
    const upto = Math.round((p.keys * s) / steps), partial = count(placement.slice(0, upto), p.shards);
    rec.frame("place", `${upto} of ${p.keys} keys placed.`, { placed: upto }, view(partial, `${upto} placed`, null, true));
  }
  const counts = count(placement, p.shards);
  let afterCounts: number[] | null = null, moved = 0;
  if (p.addShard === 1) {
    const n2 = p.shards + 1, ring2 = p.strategy === "consistent" ? buildRing(n2) : undefined;
    const after = keys.map((k) => placeKey(p.strategy, k, n2, ring2));
    moved = after.reduce((m, s, i) => m + (s !== placement[i] ? 1 : 0), 0); afterCounts = count(after, n2);
    rec.frame("add-shard", `A new shard joins (now ${n2}). ${moved} of ${p.keys} keys (${pct(moved, p.keys)}%) must move to a different shard${p.strategy === "hash-mod" ? ", because almost every key's hash mod N changes when N changes" : p.strategy === "consistent" ? ", only the keys the new shard takes over" : ", because every range boundary shifts"}.`, { moved, fraction: pct(moved, p.keys) }, view(afterCounts, `${moved} keys moved`, n2 - 1, true));
  }
  rec.frame("done", `Imbalance before: ${imbalanceOf(counts)} (1.0 is perfectly even)${afterCounts ? `; keys moved when adding a shard: ${pct(moved, p.keys)}%` : ""}.`, { imbalance: imbalanceOf(counts) }, view(afterCounts ?? counts, "final", null));
  return { algorithm: "sharding", frames: rec.frames, result: { counts, afterCounts, moved, movedFraction: p.keys ? moved / p.keys : 0, imbalance: imbalanceOf(counts), placement } };
}
