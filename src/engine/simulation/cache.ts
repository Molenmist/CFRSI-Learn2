import { InputError } from "@/engine/execution/input";
import { SimRecorder, node, pct, type ParamSpec, type SimState, type SimTrace } from "./core";

export type EvictionPolicy = "LRU" | "LFU" | "FIFO";
export type WriteStrategy = "cache-aside" | "write-through" | "write-back";
export interface CacheParams { policy: EvictionPolicy; strategy: WriteStrategy; capacity: number; ttl: number; accesses: string }
export interface CacheResult { hits: number; misses: number; evictions: number; expirations: number; dbReads: number; dbWrites: number; hitRate: number; finalKeys: string[]; db: Record<string, number>; latest: Record<string, number> }

export const CACHE_SPEC: ParamSpec[] = [
  { key: "policy", label: "Eviction policy", kind: "select", default: "LRU", options: [{ value: "LRU", label: "LRU (least recently used)" }, { value: "LFU", label: "LFU (least frequently used)" }, { value: "FIFO", label: "FIFO (oldest first)" }] },
  { key: "strategy", label: "Write strategy", kind: "select", default: "cache-aside", options: [{ value: "cache-aside", label: "Cache-aside" }, { value: "write-through", label: "Write-through" }, { value: "write-back", label: "Write-back" }] },
  { key: "capacity", label: "Cache capacity (entries)", kind: "int", min: 1, max: 8, default: 3 },
  { key: "ttl", label: "TTL in steps (0 = never expires)", kind: "int", min: 0, max: 30, default: 0 },
  { key: "accesses", label: "Accesses (KEY reads, w:KEY writes)", kind: "text", default: "A B C A D A B w:C C E A", maxLength: 300 },
];
const MAX_OPS = 60;
export function parseAccesses(text: string): { key: string; write: boolean }[] {
  const toks = text.split(/[\s,;]+/).filter(Boolean);
  if (toks.length === 0) throw new InputError("Enter at least one access, like: A B C A");
  if (toks.length > MAX_OPS) throw new InputError(`Use at most ${MAX_OPS} accesses.`);
  return toks.map((t) => {
    const m = /^(w:)?([A-Za-z0-9]{1,6})$/.exec(t);
    if (!m) throw new InputError(`“${t}” is not a valid access. Use a key like A, or w:A to write it.`);
    return { key: m[2], write: !!m[1] };
  });
}

interface Entry { ver: number; last: number; freq: number; ins: number; exp: number | null; dirty: boolean }

export function runCache(p: CacheParams): SimTrace<CacheResult> {
  const ops = parseAccesses(p.accesses), rec = new SimRecorder();
  const cache = new Map<string, Entry>(), db: Record<string, number> = {}, latest: Record<string, number> = {};
  let hits = 0, misses = 0, evictions = 0, expirations = 0, dbReads = 0, dbWrites = 0, clock = 0, last: { key: string; kind: string } | null = null;
  const dbVer = (k: string) => (db[k] ??= 1);

  const state = (): SimState => ({
    nodes: [
      node("app", "Application", 0, 0, { sub: last ? `${last.kind} ${last.key}` : undefined }),
      node("cache", `Cache (${p.policy})`, 1, 0, { sub: [...cache.keys()].map((k) => `${k}${cache.get(k)!.dirty ? "*" : ""}`).join(" ") || "empty", load: cache.size / p.capacity, value: `${cache.size}/${p.capacity}` }),
      node("db", "Database", 2, 0, { sub: Object.keys(db).map((k) => `${k}:v${db[k]}`).join(" ") || "—" }),
    ],
    links: [{ from: "app", to: "cache", active: last !== null }, { from: "cache", to: "db", active: last?.kind === "miss" || last?.kind === "write-db" || last?.kind === "flush" }],
    readouts: [{ label: "hit rate", value: `${pct(hits, hits + misses)}%` }, { label: "DB reads", value: String(dbReads) }, { label: "DB writes", value: String(dbWrites) }, { label: "* = dirty", value: "not yet in DB" }],
  });
  const flush = (k: string, why: string) => {
    const e = cache.get(k); if (!e || !e.dirty) return;
    db[k] = e.ver; e.dirty = false; dbWrites++; last = { key: k, kind: "flush" };
    rec.frame("flush", `Write ${k} (v${e.ver}) back to the database ${why}.`, { key: k, version: e.ver }, state());
  };
  const victim = (): string => [...cache.entries()].reduce((best, cur) => {
    const [, a] = best, [, b] = cur;
    const key = p.policy === "LRU" ? a.last - b.last : p.policy === "LFU" ? (a.freq - b.freq) || (a.last - b.last) : a.ins - b.ins;
    return key <= 0 ? best : cur;
  })[0];
  const insert = (k: string, ver: number, dirty: boolean) => {
    if (!cache.has(k) && cache.size >= p.capacity) {
      const v = victim(); flush(v, "before evicting it"); cache.delete(v); evictions++; rec.count("evictions"); last = { key: v, kind: "evict" };
      rec.frame("evict", `Cache is full: evict ${v} (${p.policy === "LRU" ? "least recently used" : p.policy === "LFU" ? "least frequently used" : "oldest"}).`, { evicted: v }, state());
    }
    const prev = cache.get(k);
    cache.set(k, { ver, last: clock, freq: (prev?.freq ?? 0) + 1, ins: prev?.ins ?? clock, exp: p.ttl > 0 ? clock + p.ttl : null, dirty });
  };

  rec.frame("start", `Empty cache of ${p.capacity}, using ${p.policy} eviction and ${p.strategy} writes${p.ttl ? `, TTL ${p.ttl} steps` : ""}.`, {}, state());
  for (const op of ops) {
    clock++;
    let e = cache.get(op.key);
    if (e && e.exp !== null && clock >= e.exp) {
      flush(op.key, "because it is expiring"); cache.delete(op.key); expirations++; rec.count("expirations"); last = { key: op.key, kind: "expire" };
      rec.frame("expire", `${op.key} outlived its TTL and is removed from the cache.`, { key: op.key }, state()); e = undefined;
    }
    if (!op.write) {
      if (e) { e.last = clock; e.freq++; hits++; rec.count("hits"); last = { key: op.key, kind: "hit" }; rec.frame("hit", `Read ${op.key}: cache hit (v${e.ver}).`, { key: op.key, version: e.ver }, state()); }
      else { misses++; dbReads++; rec.count("misses"); const v = dbVer(op.key); last = { key: op.key, kind: "miss" }; rec.frame("miss", `Read ${op.key}: cache miss, so read it from the database (v${v}).`, { key: op.key, version: v }, state()); insert(op.key, v, false); rec.frame("fill", `Store ${op.key} in the cache for next time.`, { key: op.key }, state()); }
    } else {
      const v = (latest[op.key] ?? dbVer(op.key)) + 1; latest[op.key] = v;
      if (p.strategy === "cache-aside") { db[op.key] = v; dbWrites++; cache.delete(op.key); last = { key: op.key, kind: "write-db" }; rec.frame("write-db", `Write ${op.key} (v${v}) to the database and invalidate its cache entry, so the next read fetches the fresh value.`, { key: op.key, version: v }, state()); }
      else if (p.strategy === "write-through") { db[op.key] = v; dbWrites++; insert(op.key, v, false); last = { key: op.key, kind: "write-db" }; rec.frame("write-through", `Write ${op.key} (v${v}) to the cache and the database together.`, { key: op.key, version: v }, state()); }
      else { insert(op.key, v, true); last = { key: op.key, kind: "write-cache" }; rec.frame("write-back", `Write ${op.key} (v${v}) to the cache only. It is marked dirty (*) and reaches the database later.`, { key: op.key, version: v }, state()); }
    }
  }
  for (const k of [...cache.keys()]) flush(k, "at shutdown");
  const rate = pct(hits, hits + misses);
  rec.frame("done", `Done: ${hits} hits and ${misses} misses (${rate}% hit rate), ${dbReads} DB reads, ${dbWrites} DB writes.`, { hitRate: rate }, state());
  return { algorithm: "cache", frames: rec.frames, result: { hits, misses, evictions, expirations, dbReads, dbWrites, hitRate: rate, finalKeys: [...cache.keys()], db: { ...db }, latest: { ...latest } } };
}
