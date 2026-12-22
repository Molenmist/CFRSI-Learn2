import { InputError } from "@/engine/execution/input";
import { SimRecorder, node, type ParamSpec, type SimState, type SimTrace } from "./core";

export type ReplicationMode = "async" | "sync";
export interface ReplParams { mode: ReplicationMode; followers: number; lag: number; ops: string }
export interface ReplResult { acknowledged: number; lost: number; reads: number; staleReads: number; writeLatency: number; leaderVersion: number; followerVersions: number[]; failovers: number; outage: boolean }

export const REPL_SPEC: ParamSpec[] = [
  { key: "mode", label: "Replication", kind: "select", default: "async", options: [{ value: "async", label: "Asynchronous (fast writes)" }, { value: "sync", label: "Synchronous (wait for followers)" }] },
  { key: "followers", label: "Followers", kind: "int", min: 1, max: 3, default: 2 },
  { key: "lag", label: "Replication lag (ticks)", kind: "int", min: 1, max: 6, default: 3 },
  { key: "ops", label: "Operations: w write, r1 read follower 1, rL read leader, t wait, FAIL leader crash", kind: "text", default: "w w r1 w rL r2 t t r1 w FAIL r1", maxLength: 200 },
];
export function parseReplOps(text: string, followers: number): string[] {
  const toks = text.split(/[\s,;]+/).filter(Boolean);
  if (toks.length === 0) throw new InputError("Enter at least one operation, like: w r1");
  if (toks.length > 50) throw new InputError("Use at most 50 operations.");
  return toks.map((t) => {
    const u = t.toUpperCase();
    if (u === "W" || u === "T" || u === "FAIL" || u === "RL") return u;
    const m = /^R([1-9])$/.exec(u);
    if (m && Number(m[1]) <= followers) return u;
    throw new InputError(`“${t}” is not an operation here. Use w, rL, r1..r${followers}, t or FAIL.`);
  });
}

export function runReplication(p: ReplParams): SimTrace<ReplResult> {
  const ops = parseReplOps(p.ops, p.followers), rec = new SimRecorder();
  let tick = 0, leaderVer = 0, acknowledged = 0, lost = 0, reads = 0, stale = 0, latency = 0, failovers = 0, hasLeader = true;
  let applied: number[] = Array(p.followers).fill(0);
  let alive: boolean[] = Array(p.followers).fill(true);
  let pending: { ver: number; at: number }[][] = Array.from({ length: p.followers }, () => []);
  let leaderTag = "Leader", note: string | null = null, active: string | null = null;

  const applyDue = () => { pending.forEach((q, i) => { while (q.length && q[0].at <= tick) { applied[i] = Math.max(applied[i], q.shift()!.ver); } }); };
  const state = (): SimState => ({
    nodes: [
      node("app", "Application", 0, 0, { sub: note ?? undefined }),
      node("L", leaderTag, 1, 0, { value: hasLeader ? `v${leaderVer}` : "DOWN", status: hasLeader ? "ok" : "down", sub: hasLeader ? "accepts writes" : "crashed" }),
      ...applied.map((v, i) => node(`F${i}`, `Follower ${i + 1}`, 2, i, { value: alive[i] ? `v${v}` : "—", sub: !alive[i] ? "promoted / gone" : v < leaderVer ? `behind by ${leaderVer - v}` : "in sync", status: !alive[i] ? "down" : v < leaderVer ? "hot" : "ok", load: leaderVer ? v / leaderVer : 1 })),
    ],
    links: [{ from: "app", to: "L", active: active === "L" }, ...applied.map((_, i) => ({ from: "L", to: `F${i}`, dashed: p.mode === "async", active: active === `F${i}` }))],
    readouts: [{ label: "tick", value: String(tick) }, { label: "acknowledged writes", value: String(acknowledged) }, { label: "lost writes", value: String(lost) }, { label: "stale reads", value: `${stale}/${reads}` }],
  });
  rec.frame("start", `One leader and ${p.followers} follower${p.followers > 1 ? "s" : ""}, ${p.mode} replication, lag ${p.lag} tick${p.lag > 1 ? "s" : ""}.`, {}, state());

  for (const op of ops) {
    tick++; applyDue(); active = null; note = null;
    if (op === "W") {
      if (!hasLeader) { note = "write failed"; rec.frame("write-fail", "Write refused: there is no leader.", {}, state()); continue; }
      leaderVer++; acknowledged++; active = "L";
      if (p.mode === "sync") { latency += p.lag; tick += p.lag; applied = applied.map((v, i) => (alive[i] ? leaderVer : v)); applyDue(); pending = pending.map(() => []); rec.count("syncWrites"); rec.frame("write-sync", `Write v${leaderVer}: the leader waited ${p.lag} tick${p.lag > 1 ? "s" : ""} for every follower to confirm before answering. Slow, but no acknowledged write can be lost.`, { version: leaderVer }, state()); }
      else { pending.forEach((q, i) => { if (alive[i]) q.push({ ver: leaderVer, at: tick + p.lag }); }); rec.count("asyncWrites"); rec.frame("write-async", `Write v${leaderVer}: the leader answered immediately. Followers will receive it in ${p.lag} tick${p.lag > 1 ? "s" : ""}.`, { version: leaderVer }, state()); }
    } else if (op === "T") { rec.frame("wait", "Time passes; followers catch up on what they have been sent.", {}, state()); }
    else if (op === "RL") {
      reads++; active = "L";
      if (!hasLeader) { note = "read failed"; rec.frame("read-fail", "Read refused: there is no leader.", {}, state()); continue; }
      rec.frame("read-leader", `Read from the leader: v${leaderVer}, always current.`, { version: leaderVer }, state());
    } else if (op === "FAIL") {
      if (!hasLeader) { rec.frame("fail-noop", "There is no leader left to crash.", {}, state()); continue; }
      hasLeader = false; leaderTag = "Old leader";
      const candidates = alive.map((a, i) => (a ? i : -1)).filter((i) => i >= 0);
      rec.frame("crash", `The leader crashes while at v${leaderVer}.`, { version: leaderVer }, state());
      if (candidates.length === 0) { note = "total outage"; rec.frame("outage", "No follower is left to promote: total outage.", {}, state()); continue; }
      const best = candidates.reduce((b, i) => (applied[i] > applied[b] ? i : b), candidates[0]);
      const lostNow = leaderVer - applied[best]; lost += lostNow; failovers++;
      leaderVer = applied[best]; alive[best] = false; leaderTag = `Leader (was follower ${best + 1})`; hasLeader = true; pending = pending.map(() => []); active = "L"; rec.count("failovers");
      applied = applied.map((v, i) => (alive[i] ? Math.min(v, leaderVer) : v));
      rec.frame("failover", `Follower ${best + 1} is promoted because it has the newest data (v${leaderVer}). ${lostNow > 0 ? `${lostNow} write${lostNow > 1 ? "s" : ""} the old leader had already acknowledged ${lostNow > 1 ? "were" : "was"} never replicated and ${lostNow > 1 ? "are" : "is"} LOST.` : "No acknowledged write was lost."}`, { promoted: best + 1, lost: lostNow }, state());
    } else {
      const i = Number(op[1]) - 1; reads++; active = `F${i}`;
      if (!alive[i]) { note = "that follower is gone"; rec.frame("read-fail", `Follower ${i + 1} is no longer a follower (it was promoted).`, {}, state()); reads--; continue; }
      const behind = leaderVer - applied[i];
      if (behind > 0) stale++;
      rec.frame(behind > 0 ? "read-stale" : "read-follower", behind > 0 ? `Read from follower ${i + 1}: v${applied[i]}, but the leader is at v${leaderVer}. This read is STALE by ${behind}.` : `Read from follower ${i + 1}: v${applied[i]}, up to date.`, { version: applied[i], leader: leaderVer }, state());
    }
  }
  applyDue();
  rec.frame("done", `Acknowledged ${acknowledged} writes, lost ${lost}; ${stale} of ${reads} reads were stale; total write wait ${latency} tick${latency === 1 ? "" : "s"}.`, { acknowledged, lost }, state());
  return { algorithm: "replication", frames: rec.frames, result: { acknowledged, lost, reads, staleReads: stale, writeLatency: latency, leaderVersion: leaderVer, followerVersions: [...applied], failovers, outage: !hasLeader } };
}
