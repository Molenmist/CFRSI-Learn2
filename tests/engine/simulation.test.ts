import { describe, expect, it } from "vitest";
import { InputError } from "@/engine/execution/input";
import { fnv1a, randInt, readParams, rng, type SimTrace } from "@/engine/simulation/core";
import { runLoadBalancer, type LbParams } from "@/engine/simulation/balancer";
import { parseAccesses, runCache, type CacheParams } from "@/engine/simulation/cache";
import { parseArrivals, runRateLimiter, type RlParams } from "@/engine/simulation/ratelimit";
import { KEY_SPACE, buildRing, placeKey, runSharding, type ShardParams } from "@/engine/simulation/sharding";
import { parseReplOps, runReplication, type ReplParams } from "@/engine/simulation/replication";
import { runQueue, type QueueParams } from "@/engine/simulation/queue";
import { latencyAt, parseLoad, runScaling, type ScaleParams } from "@/engine/simulation/scaling";
import { btreeHeight, runDbIndex } from "@/engine/simulation/dbindex";
import { percentile, runClientServer, type CsParams } from "@/engine/simulation/clientserver";
import { SIMULATIONS, type SimKey } from "@/engine/simulation/registry";

const seeded = (seed: number) => rng(seed);

describe("core", () => {
  it("rng is deterministic, in [0,1), and seed-sensitive", () => {
    const a = rng(5), b = rng(5), c = rng(6);
    const xs = Array.from({ length: 50 }, () => a()), ys = Array.from({ length: 50 }, () => b()), zs = Array.from({ length: 50 }, () => c());
    expect(xs).toEqual(ys); expect(xs).not.toEqual(zs); expect(xs.every((x) => x >= 0 && x < 1)).toBe(true);
    const r = rng(1); for (let i = 0; i < 500; i++) { const v = randInt(r, 3, 6); expect(v >= 3 && v <= 6 && Number.isInteger(v)).toBe(true); }
  });
  it("fnv1a matches the published test vectors", () => { expect(fnv1a("")).toBe(2166136261); expect(fnv1a("a")).toBe(3826002220); expect(fnv1a("foobar")).toBe(3214735720); });
  it("readParams applies defaults and rejects bad values", () => {
    const spec = SIMULATIONS["load-balancer"].spec;
    expect(readParams(spec, {})).toMatchObject({ algorithm: "round-robin", servers: 3 });
    expect(readParams(spec, { servers: "4" }).servers).toBe(4);
    for (const bad of [{ servers: 1 }, { servers: 7 }, { servers: 2.5 }, { servers: "abc" }, { servers: "" }, { algorithm: "random" }]) expect(() => readParams(spec, bad), JSON.stringify(bad)).toThrow(InputError);
    expect(() => readParams(SIMULATIONS.cache.spec, { accesses: "A ".repeat(200) })).toThrow(InputError);
  });
});

describe("every simulation honours the frame and diagram contract", () => {
  const keys = Object.keys(SIMULATIONS) as SimKey[];
  const check = (t: SimTrace<unknown>, label: string) => {
    expect(t.frames.length, label).toBeGreaterThanOrEqual(3); expect(t.frames.at(-1)!.anchor, label).toBe("done"); expect(t.frames[0].anchor, label).toBe("start");
    for (const f of t.frames) {
      const ids = f.state.nodes.map((n) => n.id);
      expect(new Set(ids).size, `${label}: duplicate node ids`).toBe(ids.length);
      for (const l of f.state.links) { expect(ids, `${label}: link from ${l.from}`).toContain(l.from); expect(ids, `${label}: link to ${l.to}`).toContain(l.to); }
      for (const n of f.state.nodes) if (n.load !== undefined) { expect(n.load, `${label}: ${n.id} load`).toBeGreaterThanOrEqual(0); expect(n.load, `${label}: ${n.id} load`).toBeLessThanOrEqual(1 + 1e-9); }
      expect(f.message.length, label).toBeGreaterThan(0);
    }
  };
  it.each(keys)("%s: defaults are valid and the run is deterministic", (k) => {
    const a = SIMULATIONS[k].run({}), b = SIMULATIONS[k].run({});
    check(a, k); expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });
  it.each(keys)("%s: survives random parameter combinations", (k) => {
    const r = seeded(99); const spec = SIMULATIONS[k].spec;
    for (let i = 0; i < 25; i++) {
      const raw: Record<string, string | number> = {};
      for (const p of spec) if (p.kind === "int") raw[p.key] = randInt(r, p.min, Math.min(p.max, p.key === "rows" ? 5000 : p.max));
      else if (p.kind === "select") raw[p.key] = p.options[randInt(r, 0, p.options.length - 1)].value;
      let t: SimTrace<unknown>;
      try { t = SIMULATIONS[k].run(raw); } catch (e) { expect(e, `${k} ${JSON.stringify(raw)}`).toBeInstanceOf(InputError); continue; } // a combination may be refused with a friendly message, never a crash
      check(t, `${k} ${JSON.stringify(raw)}`);
    }
  });
});

describe("load balancer", () => {
  const lb = (o: Partial<LbParams> = {}) => runLoadBalancer({ algorithm: "round-robin", servers: 3, requests: 18, clients: 6, fail: 0, seed: 7, ...o });
  it("round robin spreads requests evenly for every size", () => {
    for (let n = 2; n <= 6; n++) for (let req = 3; req <= 60; req += 7) { const s = lb({ servers: n, requests: req }).result.served; expect(Math.max(...s) - Math.min(...s), `${n} servers ${req} requests`).toBeLessThanOrEqual(1); }
    expect(lb().result.served).toEqual([6, 6, 6]);
  });
  it("weighted round robin follows the weights exactly over whole cycles", () => expect(lb({ algorithm: "weighted", requests: 60 }).result.served).toEqual([30, 20, 10]));
  it("IP hash is sticky: one client always reaches the same server", () => {
    const a = lb({ algorithm: "ip-hash", requests: 60, clients: 10 }).result.assignments; const by = new Map<number, Set<number | null>>();
    for (const x of a) (by.get(x.client) ?? by.set(x.client, new Set()).get(x.client)!).add(x.server);
    for (const [c, s] of by) expect(s.size, `client ${c}`).toBe(1);
  });
  it("least connections always picks a server with the fewest active requests (checked against an independent replay of the same seed)", () => {
    for (const seed of [1, 2, 3, 4, 5]) for (const fail of [0, 2]) {
      const P = { servers: 3, requests: 40, clients: 5 }, res = lb({ ...P, algorithm: "least-connections", seed, fail }).result, r = rng(seed);
      const items = res.assignments.map((a) => ({ ...a, dur: (randInt(r, 0, P.clients - 1), randInt(r, 2, 7)) }));
      const failAt = fail ? Math.floor(P.requests / 2) : Infinity;
      items.forEach((a, t) => {
        const up = [0, 1, 2].filter((i) => !(fail && t >= failAt && i === fail - 1));
        const active = (s: number) => items.slice(0, t).filter((b) => b.server === s && b.request - 1 + b.dur > t && !(fail && s === fail - 1 && failAt <= t)).length;
        const chosen = a.server!; expect(up, `seed ${seed} t=${t}`).toContain(chosen);
        expect(active(chosen), `seed ${seed} t=${t}`).toBe(Math.min(...up.map(active)));
      });
    }
  });
  it("never sends traffic to a crashed server, and serves everything with one failure", () => {
    for (const algorithm of ["round-robin", "least-connections", "weighted", "ip-hash"] as const) {
      const res = lb({ algorithm, requests: 40, fail: 2 }).result, failAt = 20;
      for (const a of res.assignments) if (a.request - 1 >= failAt) expect(a.server, algorithm).not.toBe(1);
      expect(res.dropped, algorithm).toBe(0); expect(res.served.reduce((x, y) => x + y, 0), algorithm).toBe(40);
    }
  });
  it("conserves requests, is seed-sensitive, and rejects an impossible crash", () => {
    const r = lb({ requests: 33 }).result; expect(r.served.reduce((a, b) => a + b, 0) + r.dropped).toBe(33);
    expect(lb({ seed: 1 }).result.assignments.map((a) => a.client)).not.toEqual(lb({ seed: 2 }).result.assignments.map((a) => a.client));
    expect(() => lb({ servers: 2, fail: 3 })).toThrow(InputError);
  });
});

describe("cache", () => {
  const c = (accesses: string, o: Partial<CacheParams> = {}) => runCache({ policy: "LRU", strategy: "cache-aside", capacity: 2, ttl: 0, accesses, ...o });
  it("LRU evicts the least recently used; FIFO the oldest; LFU the least frequently used", () => {
    expect(c("A B A C").result.finalKeys.sort()).toEqual(["A", "C"]);
    expect(c("A B A C", { policy: "FIFO" }).result.finalKeys.sort()).toEqual(["B", "C"]);
    expect(c("A A B C", { policy: "LFU" }).result.finalKeys.sort()).toEqual(["A", "C"]);
  });
  it("LRU hit count matches an independent array-based LRU on random sequences", () => {
    const r = seeded(4);
    for (let t = 0; t < 40; t++) {
      const cap = randInt(r, 1, 5), seq = Array.from({ length: 40 }, () => "ABCDEFGH"[randInt(r, 0, 7)]);
      let hits = 0; const lru: string[] = [];
      for (const k of seq) { const i = lru.indexOf(k); if (i >= 0) { hits++; lru.splice(i, 1); } else if (lru.length >= cap) lru.shift(); lru.push(k); }
      expect(c(seq.join(" "), { capacity: cap }).result.hits, `cap ${cap} ${seq.join("")}`).toBe(hits);
    }
  });
  it("hit rate, TTL expiry and capacity", () => {
    expect(c("A A A").result).toMatchObject({ hits: 2, misses: 1, hitRate: 66.7 });
    expect(c("A A", { ttl: 2 }).result.hits).toBe(1);
    const e = c("A B C A", { ttl: 2, capacity: 5 }).result; expect(e.expirations).toBeGreaterThan(0); expect(e.hits).toBe(0);
  });
  it("never holds more entries than its capacity, for any policy and strategy", () => {
    const r = seeded(8);
    for (const policy of ["LRU", "LFU", "FIFO"] as const) for (const strategy of ["cache-aside", "write-through", "write-back"] as const) for (let k = 0; k < 8; k++) {
      const cap = randInt(r, 1, 4), seq = Array.from({ length: 30 }, () => (r() < 0.3 ? "w:" : "") + "ABCDEF"[randInt(r, 0, 5)]).join(" ");
      for (const f of c(seq, { policy, strategy, capacity: cap, ttl: randInt(r, 0, 6) }).frames) expect(f.state.nodes.find((n) => n.id === "cache")!.load!, `${policy} ${strategy}`).toBeLessThanOrEqual(1);
    }
  });
  it("no write is ever lost: after shutdown the database holds the latest version of every written key", () => {
    const r = seeded(21);
    for (const policy of ["LRU", "LFU", "FIFO"] as const) for (const strategy of ["cache-aside", "write-through", "write-back"] as const) for (let k = 0; k < 15; k++) {
      const seq = Array.from({ length: 40 }, () => (r() < 0.4 ? "w:" : "") + "ABCDE"[randInt(r, 0, 4)]).join(" ");
      const res = c(seq, { policy, strategy, capacity: randInt(r, 1, 3), ttl: randInt(r, 0, 5) }).result;
      for (const [key, ver] of Object.entries(res.latest)) expect(res.db[key], `${policy} ${strategy} ${seq} key ${key}`).toBe(ver);
    }
  });
  it("the three write strategies behave differently, as taught", () => {
    const ca = c("A w:A A").result; expect([ca.misses, ca.dbReads, ca.dbWrites]).toEqual([2, 2, 1]);                         // invalidated: the next read must go to the DB
    const wt = c("A w:A A", { strategy: "write-through" }).result; expect([wt.misses, wt.hits, wt.dbWrites]).toEqual([1, 1, 1]); // cache stays fresh
    expect(c("w:A w:A w:A", { strategy: "write-through" }).result.dbWrites).toBe(3);
    expect(c("w:A w:A w:A", { strategy: "write-back" }).result.dbWrites).toBe(1);                                              // batched into one write
    expect(c("w:A w:B", { strategy: "write-back", capacity: 1 }).result.dbWrites).toBe(2);                                     // dirty entry flushed on eviction
  });
  it("validates the access list", () => {
    expect(parseAccesses("A w:B c1")).toEqual([{ key: "A", write: false }, { key: "B", write: true }, { key: "c1", write: false }]);
    for (const bad of ["", "   ", "A-B", "w:", "TOOLONGKEY", "A ".repeat(61)]) expect(() => parseAccesses(bad), bad.slice(0, 12)).toThrow(InputError);
  });
});

describe("rate limiter", () => {
  const rl = (arrivals: string, o: Partial<RlParams> = {}) => runRateLimiter({ algorithm: "token-bucket", limit: 5, window: 5, arrivals, ...o });
  const burst = (n: number, t: number) => Array(n).fill(t).join(",");
  it("token bucket allows a burst up to its size, then refills steadily", () => {
    const res = rl(`${burst(8, 0)},3`).result; expect(res.allowed.slice(0, 8).filter(Boolean).length).toBe(5); expect(res.allowed[8]).toBe(true);   // 3 ticks refill 3 tokens
    expect(rl(`${burst(6, 0)},1`).result.allowed.at(-1)).toBe(true);
    expect(rl(burst(6, 0)).result.allowed.at(-1)).toBe(false);
  });
  it("fixed window allows a double burst across a window boundary; the sliding window does not", () => {
    const arr = `${burst(5, 9)},${burst(5, 10)}`;
    expect(rl(arr, { algorithm: "fixed-window", limit: 5, window: 10 }).result.allowedCount).toBe(10);
    expect(rl(arr, { algorithm: "sliding-window", limit: 5, window: 10 }).result.allowedCount).toBe(5);
  });
  it("sliding window never exceeds the limit in any window; fixed window never exceeds it per window; token bucket respects its rate", () => {
    const r = seeded(31);
    for (let n = 0; n < 40; n++) {
      const limit = randInt(r, 1, 8), window = randInt(r, 1, 12); let t = 0; const times = Array.from({ length: 50 }, () => (t += r() < 0.6 ? 0 : randInt(r, 1, 4)));
      const arr = times.join(",");
      const s = rl(arr, { algorithm: "sliding-window", limit, window }).result, f = rl(arr, { algorithm: "fixed-window", limit, window }).result, b = rl(arr, { algorithm: "token-bucket", limit, window }).result;
      const okT = (res: typeof s) => times.filter((_, i) => res.allowed[i]);
      const ts = okT(s); for (const x of ts) expect(ts.filter((y) => y > x - window && y <= x).length).toBeLessThanOrEqual(limit);
      const byWin = new Map<number, number>(); for (const x of okT(f)) byWin.set(Math.floor(x / window), (byWin.get(Math.floor(x / window)) ?? 0) + 1); for (const v of byWin.values()) expect(v).toBeLessThanOrEqual(limit);
      const tb = okT(b); for (let i = 0; i < tb.length; i++) for (let j = i; j < tb.length; j++) expect(j - i + 1).toBeLessThanOrEqual(limit + (tb[j] - tb[i]) * (limit / window) + 1e-9);
      for (const res of [s, f, b]) expect(res.allowedCount + res.deniedCount).toBe(50);
    }
  });
  it("denies nothing when traffic stays under the limit", () => { for (const algorithm of ["token-bucket", "fixed-window", "sliding-window"] as const) expect(rl("0,10,20,30,40", { algorithm }).result.deniedCount, algorithm).toBe(0); });
  it("validates arrival ticks", () => {
    expect(parseArrivals("0, 0 1;5")).toEqual([0, 0, 1, 5]);
    for (const bad of ["", "5,3", "1.5", "-1", "a", "501", Array(81).fill(1).join(",")]) expect(() => parseArrivals(bad), bad.slice(0, 10)).toThrow(InputError);
  });
});

describe("sharding", () => {
  const sh = (o: Partial<ShardParams> = {}) => runSharding({ strategy: "hash-mod", shards: 4, keys: 120, hot: 0, addShard: 1, seed: 3, ...o });
  const keysOf = (p: { keys: number; hot: number; seed: number }) => { const r = rng(p.seed); return Array.from({ length: p.keys }, () => (r() * 100 < p.hot ? randInt(r, 0, KEY_SPACE * 0.05) : randInt(r, 0, KEY_SPACE - 1))); };
  it("places every key exactly once, in a valid shard", () => {
    for (const strategy of ["hash-mod", "range", "consistent"] as const) for (const shards of [2, 5, 8]) { const r = sh({ strategy, shards, keys: 200 }).result; expect(r.placement.length).toBe(200); expect(r.counts.reduce((a, b) => a + b, 0)).toBe(200); expect(r.placement.every((s) => s >= 0 && s < shards)).toBe(true); }
  });
  it("hash-mod moves exactly the keys whose residue changes (independent count), and consistent hashing moves far fewer", () => {
    const P = { keys: 300, hot: 0, seed: 3 }; const ks = keysOf(P);
    const expected = ks.filter((k) => fnv1a(`key-${k}`) % 4 !== fnv1a(`key-${k}`) % 5).length;
    expect(sh({ ...P }).result.moved).toBe(expected);
    const mod = sh({ ...P }).result.movedFraction, ch = sh({ ...P, strategy: "consistent" }).result.movedFraction;
    expect(mod).toBeGreaterThan(0.6); expect(ch).toBeLessThan(0.35); expect(ch).toBeLessThan(mod / 2);
  });
  it("with consistent hashing, keys only ever move TO the new shard, never between old shards", () => {
    for (const shards of [2, 3, 5, 7]) { const ks = keysOf({ keys: 300, hot: 20, seed: 9 }), a = buildRing(shards), b = buildRing(shards + 1);
      for (const k of ks) { const before = placeKey("consistent", k, shards, a), after = placeKey("consistent", k, shards + 1, b); if (before !== after) expect(after, `${shards} shards, key ${k}`).toBe(shards); } }
  });
  it("range sharding puts hotspots on one shard; hashing spreads them", () => {
    expect(sh({ strategy: "range", hot: 70, keys: 400 }).result.imbalance).toBeGreaterThan(2);
    expect(sh({ strategy: "hash-mod", hot: 70, keys: 400 }).result.imbalance).toBeLessThan(1.4);
    expect(placeKey("range", 0, 4)).toBe(0); expect(placeKey("range", KEY_SPACE - 1, 4)).toBe(3); expect(placeKey("range", 2500, 4)).toBe(1);
  });
  it("the ring is sorted and has the expected number of points; skipping the new shard reports zero moves", () => {
    const ring = buildRing(3); expect(ring.length).toBe(120); for (let i = 1; i < ring.length; i++) expect(ring[i].point).toBeGreaterThanOrEqual(ring[i - 1].point);
    const r = sh({ addShard: 0 }).result; expect([r.moved, r.afterCounts]).toEqual([0, null]);
  });
});

describe("replication", () => {
  const rp = (ops: string, o: Partial<ReplParams> = {}) => runReplication({ mode: "async", followers: 2, lag: 3, ops, ...o });
  it("synchronous replication never loses an acknowledged write, whatever the failures (random operation sequences)", () => {
    const r = seeded(14);
    for (let t = 0; t < 60; t++) { const ops = Array.from({ length: 25 }, () => ["w", "w", "w", "r1", "rL", "t", "FAIL"][randInt(r, 0, 6)]).join(" "); const res = rp(ops, { mode: "sync", followers: randInt(r, 1, 3), lag: randInt(r, 1, 5) }).result; expect(res.lost, ops).toBe(0); }
  });
  it("asynchronous replication can lose writes the leader already acknowledged", () => {
    expect(rp("w FAIL").result).toMatchObject({ acknowledged: 1, lost: 1 });
    expect(rp("w t t t FAIL").result.lost).toBe(0);                               // given time to replicate first
    expect(rp("w t t t w FAIL").result.lost).toBe(1);
  });
  it("followers can serve stale reads under async replication, but not under sync", () => {
    expect(rp("w r1").result).toMatchObject({ reads: 1, staleReads: 1 });
    expect(rp("w r1", { mode: "sync" }).result.staleReads).toBe(0);
    expect(rp("w rL").result.staleReads).toBe(0);                                   // the leader is always current
  });
  it("without a failure, followers converge on the leader's version given enough time", () => {
    const res = rp("w w w t t t t t t", { followers: 3, lag: 2 }).result; expect(res.followerVersions).toEqual([3, 3, 3]); expect(res.leaderVersion).toBe(3);
  });
  it("sync writes cost lag ticks each; async writes are immediate", () => {
    expect(rp("w w w", { mode: "sync", lag: 4 }).result.writeLatency).toBe(12); expect(rp("w w w").result.writeLatency).toBe(0);
  });
  it("failover promotes the freshest follower and the new leader is never ahead of what it had applied", () => {
    const r = rp("w t t t w t FAIL").result; expect(r.failovers).toBe(1); expect(r.leaderVersion).toBeLessThanOrEqual(2);
    const t = rp("w w FAIL", { followers: 2, lag: 1 }); expect(t.frames.find((f) => f.anchor === "failover")!.message).toContain("promoted");
  });
  it("handles total outage, a second failover with no candidates, and writes after the leader is gone", () => {
    const one = rp("w FAIL FAIL w", { followers: 1 }).result; expect(one.outage).toBe(true);
    const frames = rp("FAIL FAIL w", { followers: 1 }).frames.map((f) => f.anchor); expect(frames).toContain("outage"); expect(frames).toContain("write-fail");
    expect(rp("FAIL r1 r2").frames.some((f) => f.anchor === "read-fail")).toBe(true);
  });
  it("replicas never get ahead of the leader", () => {
    const r = seeded(77); for (let t = 0; t < 40; t++) { const ops = Array.from({ length: 20 }, () => ["w", "t", "r1", "FAIL"][randInt(r, 0, 3)]).join(" "); const res = rp(ops, { mode: r() < 0.5 ? "sync" : "async" }).result; for (const v of res.followerVersions) expect(v, ops).toBeLessThanOrEqual(res.leaderVersion); }
  });
  it("validates operations", () => {
    expect(parseReplOps("w, r1 RL t fail", 2)).toEqual(["W", "R1", "RL", "T", "FAIL"]);
    for (const bad of ["", "r3", "r0", "x", "w;;q", Array(51).fill("w").join(" ")]) expect(() => parseReplOps(bad, 2), bad.slice(0, 10)).toThrow(InputError);
  });
});

describe("message queue", () => {
  const q = (o: Partial<QueueParams> = {}) => runQueue({ producerRate: 6, consumerRate: 2, consumers: 2, limit: 40, ticks: 25, spikeTick: 0, spikeSize: 0, ...o }).result;
  it("conserves messages: produced = consumed + dropped + still waiting", () => {
    const r = seeded(5);
    for (let t = 0; t < 60; t++) { const res = q({ producerRate: randInt(r, 0, 30), consumerRate: randInt(r, 1, 8), consumers: randInt(r, 1, 6), limit: randInt(r, 5, 100), ticks: randInt(r, 3, 40), spikeTick: 0 }); expect(res.produced).toBe(res.consumed + res.dropped + res.depthEnd); expect(res.maxDepth).toBeLessThanOrEqual(100); }
  });
  it("stays empty when consumers keep up, and the backlog grows linearly when they do not", () => {
    const ok = q({ producerRate: 4, consumerRate: 2, consumers: 2 }); expect([ok.depthEnd, ok.dropped, ok.avgWait]).toEqual([0, 0, 0]);
    expect(q({ producerRate: 10, limit: 500, ticks: 10 }).depthEnd).toBe(60);             // (10 − 4) × 10
  });
  it("drops messages once the queue is full and never exceeds its capacity", () => {
    const r = q({ producerRate: 10, limit: 20, ticks: 20 }); expect(r.dropped).toBeGreaterThan(0); expect(r.maxDepth).toBe(20);
    for (const f of runQueue({ producerRate: 10, consumerRate: 2, consumers: 2, limit: 20, ticks: 20, spikeTick: 0, spikeSize: 0 }).frames) expect(f.state.nodes.find((n) => n.id === "q")!.load!).toBeLessThanOrEqual(1);
  });
  it("absorbs a spike and then drains it", () => {
    const r = q({ producerRate: 1, spikeTick: 3, spikeSize: 100, limit: 500, ticks: 40 }); expect(r.maxDepth).toBeGreaterThan(90); expect(r.depthEnd).toBe(0); expect(r.avgWait).toBeGreaterThan(1);
  });
  it("wait time is FIFO-correct: a lone backlog of N waits about N / capacity ticks", () => {
    const r = q({ producerRate: 0, spikeTick: 1, spikeSize: 20, consumerRate: 2, consumers: 1, ticks: 20, limit: 100 }); expect(r.consumed).toBe(20); expect(r.avgWait).toBeCloseTo(4.5, 5);
  });
  it("rejects a spike outside the simulated period", () => expect(() => runQueue({ producerRate: 1, consumerRate: 1, consumers: 1, limit: 10, ticks: 5, spikeTick: 9, spikeSize: 1 })).toThrow(InputError));
});

describe("horizontal scaling", () => {
  const sc = (o: Partial<ScaleParams> = {}) => runScaling({ load: "100,150,300,600,900,900,600,300,150,100", capacity: 200, baseLatency: 50, servers: 2, autoscale: 0, min: 1, max: 8, target: 60, ...o }).result;
  it("latency model: base when idle, doubles at 50%, rises monotonically, capped when saturated", () => {
    expect(latencyAt(50, 0)).toBe(50); expect(latencyAt(50, 0.5)).toBe(100); expect(latencyAt(50, 1)).toBe(1000); expect(latencyAt(50, 5)).toBe(1000);
    let prev = 0; for (let u = 0; u < 0.99; u += 0.01) { const l = latencyAt(50, u); expect(l).toBeGreaterThanOrEqual(prev); prev = l; }
  });
  it("a fixed fleet drops exactly the load above its capacity", () => {
    const r = sc({ load: "100,1000,100" }); expect(r.dropped).toEqual([0, 600, 0]); expect(r.totalDropped).toBe(600);
  });
  it("autoscaling stays within its bounds and beats a fixed fleet on dropped load and peak latency", () => {
    const fixed = sc(), auto = sc({ autoscale: 1 });
    for (const s of auto.servers) { expect(s).toBeGreaterThanOrEqual(1); expect(s).toBeLessThanOrEqual(8); }
    expect(auto.totalDropped).toBeLessThan(fixed.totalDropped); expect(Math.max(...auto.servers)).toBeGreaterThan(2);
  });
  it("is reactive: the first tick still runs on the starting fleet, and the fleet shrinks again when load falls", () => {
    const r = sc({ load: "100,1000,1000,1000,100,100,100,100,100,100,100,100", autoscale: 1, servers: 1, max: 10 });
    expect(r.servers[0]).toBe(1); expect(r.servers[1]).toBe(1);                          // a spike is first absorbed by the old fleet (one tick to start servers)
    expect(r.servers[2]).toBeGreaterThan(1); expect(r.servers.at(-1)).toBeLessThan(Math.max(...r.servers));
  });
  it("never exceeds the maximum even if load needs more", () => { const r = sc({ load: "100,9000,9000,9000", autoscale: 1, max: 4, servers: 1 }); expect(Math.max(...r.servers)).toBe(4); expect(r.totalDropped).toBeGreaterThan(0); });
  it("validates input", () => { expect(parseLoad("1, 2;3")).toEqual([1, 2, 3]); for (const bad of ["", "5", "1,x", "1,-2", "1,1.5", Array(61).fill(1).join(",")]) expect(() => parseLoad(bad), bad.slice(0, 8)).toThrow(InputError); expect(() => sc({ min: 5, max: 2 })).toThrow(InputError); });
});

describe("database index", () => {
  const ix = (o: Record<string, number | string> = {}) => runDbIndex({ rows: 1_000_000, query: "point", indexed: 1, matches: 50, fanout: 100, ...o } as never).result;
  it("B-tree height is the number of levels needed for the rows", () => { expect(btreeHeight(100, 100)).toBe(1); expect(btreeHeight(101, 100)).toBe(2); expect(btreeHeight(10_000, 100)).toBe(2); expect(btreeHeight(1_000_000, 100)).toBe(3); expect(btreeHeight(100_000_000, 100)).toBe(4); });
  it("an index turns an O(n) scan into O(log n)", () => {
    const i = ix(), s = ix({ indexed: 0 }); expect([i.examined, i.height, i.strategy]).toEqual([4, 3, "index seek"]); expect([s.examined, s.strategy]).toEqual([1_000_000, "table scan"]); expect(i.speedup).toBe(250000);
  });
  it("range queries read the height plus the matching rows, capped at the table size", () => { expect(ix({ query: "range", matches: 50 }).examined).toBe(53); expect(ix({ query: "range", rows: 100, matches: 100_000 }).examined).toBe(1 + 100); });
  it("indexes cost writes; unindexed tables do not pay it", () => { expect(ix().writeCost).toBe(3); expect(ix({ indexed: 0 }).writeCost).toBe(0); });
  it("an index never makes a point lookup touch more rows than a scan once the table is non-trivial", () => { for (const rows of [100, 1000, 50_000, 10_000_000]) expect(ix({ rows }).examined).toBeLessThanOrEqual(ix({ rows, indexed: 0 }).examined); });
});

describe("client-server", () => {
  const cs = (o: Partial<CsParams> = {}) => runClientServer({ workers: 2, serviceMs: 100, networkMs: 40, clients: 6, requestsPerClient: 3, ...o }).result;
  it("with no contention every request takes 2 × network + service", () => {
    const one = cs({ clients: 1, workers: 1 }); expect(new Set(one.latencies)).toEqual(new Set([180])); expect(one.avgQueueWait).toBe(0);
    const plenty = cs({ clients: 4, workers: 4 }); expect(new Set(plenty.latencies)).toEqual(new Set([180])); expect(plenty.utilization).toBeLessThanOrEqual(1);
  });
  it("one worker serialises requests: latencies stack up in steps of the service time", () => {
    const r = cs({ workers: 1, clients: 3, requestsPerClient: 1, networkMs: 0 }); expect([...r.latencies].sort((a, b) => a - b)).toEqual([100, 200, 300]); expect([r.p50, r.p95, r.max]).toEqual([200, 300, 300]);
  });
  it("latency is never below the physical minimum, and throughput never beats worker capacity", () => {
    const r = seeded(6);
    for (let t = 0; t < 40; t++) { const p = { workers: randInt(r, 1, 8), serviceMs: randInt(r, 5, 400), networkMs: randInt(r, 0, 200), clients: randInt(r, 1, 30), requestsPerClient: randInt(r, 1, 5) }, res = cs(p);
      for (const l of res.latencies) expect(l).toBeGreaterThanOrEqual(2 * p.networkMs + p.serviceMs);
      expect(res.throughput).toBeLessThanOrEqual((p.workers * 1000) / p.serviceMs + 0.1); expect(res.utilization).toBeLessThanOrEqual(1 + 1e-9); expect(res.latencies.length).toBe(p.clients * p.requestsPerClient); }
  });
  it("more workers never make the slowest request slower", () => { const a = cs({ workers: 1 }), b = cs({ workers: 4 }); expect(b.max).toBeLessThanOrEqual(a.max); expect(b.throughput).toBeGreaterThanOrEqual(a.throughput); });
  it("percentile uses the nearest-rank method", () => { const s = [10, 20, 30, 40, 50]; expect([percentile(s, 0.5), percentile(s, 0.95), percentile(s, 1), percentile([], 0.5)]).toEqual([30, 50, 50, 0]); });
});
