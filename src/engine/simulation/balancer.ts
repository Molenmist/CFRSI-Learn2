import { InputError } from "@/engine/execution/input";
import { SimRecorder, fnv1a, node, randInt, rng, type ParamSpec, type SimState, type SimTrace } from "./core";

export type LbAlgorithm = "round-robin" | "least-connections" | "weighted" | "ip-hash";
export interface LbParams { algorithm: LbAlgorithm; servers: number; requests: number; clients: number; fail: number; seed: number }
export interface LbResult { served: number[]; dropped: number; lostInFlight: number; assignments: { request: number; client: number; server: number | null }[] }

export const LB_SPEC: ParamSpec[] = [
  { key: "algorithm", label: "Algorithm", kind: "select", default: "round-robin", options: [{ value: "round-robin", label: "Round robin" }, { value: "least-connections", label: "Least connections" }, { value: "weighted", label: "Weighted round robin" }, { value: "ip-hash", label: "IP hash (sticky)" }] },
  { key: "servers", label: "Servers", kind: "int", min: 2, max: 6, default: 3 },
  { key: "requests", label: "Requests", kind: "int", min: 3, max: 60, default: 18 },
  { key: "clients", label: "Distinct clients", kind: "int", min: 1, max: 20, default: 6 },
  { key: "fail", label: "Server that crashes halfway (0 = none)", kind: "int", min: 0, max: 6, default: 0 },
  { key: "seed", label: "Random seed", kind: "int", min: 1, max: 9999, default: 7 },
];
const WEIGHTS = [3, 2, 1, 1, 1, 1];
const SERVER_CAPACITY = 5; // connections shown as a full bar

/** Requests arrive one per tick with a random client and duration. The balancer picks among healthy servers. */
export function runLoadBalancer(p: LbParams): SimTrace<LbResult> {
  if (p.fail > p.servers) throw new InputError("The crashing server number must be one of the servers (or 0).");
  const r = rng(p.seed), rec = new SimRecorder();
  const n = p.servers, healthy = Array(n).fill(true) as boolean[], active = Array(n).fill(0) as number[], served = Array(n).fill(0) as number[];
  const ends: { server: number; at: number }[] = [];
  const current = Array(n).fill(0) as number[];      // smooth weighted round robin state
  let rrNext = 0, dropped = 0, lost = 0;
  const assignments: LbResult["assignments"] = [];
  const failAt = p.fail > 0 ? Math.floor(p.requests / 2) : -1;

  const view = (hot: number | null, client: number | null, label: string): SimState => ({
    nodes: [
      node("c", "Clients", 0, 0, { sub: client === null ? undefined : `client ${client}` }), node("lb", "Load balancer", 1, 0, { sub: p.algorithm }),
      ...Array.from({ length: n }, (_, i) => node(`s${i}`, `Server ${i + 1}`, 2, i, { value: served[i], sub: healthy[i] ? `${active[i]} active` : "DOWN", load: Math.min(1, active[i] / SERVER_CAPACITY), status: !healthy[i] ? "down" : hot === i ? "hot" : "ok" })),
    ],
    links: [{ from: "c", to: "lb", active: client !== null }, ...Array.from({ length: n }, (_, i) => ({ from: "lb", to: `s${i}`, active: hot === i, label: hot === i ? label : undefined }))],
    readouts: [{ label: "served", value: served.join(" / ") }, { label: "dropped", value: String(dropped) }],
  });
  rec.frame("start", `${n} servers behind a ${p.algorithm} load balancer.`, { servers: n }, view(null, null, ""));

  const pick = (client: number): number | null => {
    const up = [...Array(n).keys()].filter((i) => healthy[i]);
    if (up.length === 0) return null;
    switch (p.algorithm) {
      case "round-robin": { for (let k = 0; k < n; k++) { const i = (rrNext + k) % n; if (healthy[i]) { rrNext = (i + 1) % n; return i; } } return null; }
      case "least-connections": return up.reduce((best, i) => (active[i] < active[best] ? i : best), up[0]);
      case "weighted": {
        const total = up.reduce((s, i) => s + WEIGHTS[i], 0);
        for (const i of up) current[i] += WEIGHTS[i];
        const best = up.reduce((b, i) => (current[i] > current[b] ? i : b), up[0]);
        current[best] -= total; return best;
      }
      case "ip-hash": return up[fnv1a(`client-${client}`) % up.length];
    }
  };

  for (let t = 0; t < p.requests; t++) {
    for (const e of ends.filter((x) => x.at <= t && healthy[x.server])) { active[e.server]--; }
    for (let k = ends.length - 1; k >= 0; k--) if (ends[k].at <= t || !healthy[ends[k].server]) ends.splice(k, 1);
    if (t === failAt) {
      const s = p.fail - 1; healthy[s] = false; lost += active[s]; active[s] = 0;
      rec.count("crashes"); rec.frame("crash", `Server ${s + 1} crashes. ${lost} in-flight request${lost === 1 ? " is" : "s are"} lost. The balancer stops sending it traffic.`, { server: s + 1, lost }, view(null, null, ""));
    }
    const client = randInt(r, 0, p.clients - 1), duration = randInt(r, 2, 7), s = pick(client);
    assignments.push({ request: t + 1, client, server: s });
    if (s === null) { dropped++; rec.count("dropped"); rec.frame("drop", `Request ${t + 1}: every server is down, so it is dropped.`, { request: t + 1 }, view(null, client, "")); continue; }
    active[s]++; served[s]++; ends.push({ server: s, at: t + duration }); rec.count("routed");
    const why = p.algorithm === "least-connections" ? "it has the fewest active connections" : p.algorithm === "ip-hash" ? `client ${client} always hashes to the same server` : p.algorithm === "weighted" ? `its weight is ${WEIGHTS[s]}` : "it is next in the rotation";
    rec.frame("route", `Request ${t + 1} from client ${client} goes to server ${s + 1} because ${why}.`, { request: t + 1, client, server: s + 1 }, view(s, client, `#${t + 1}`));
  }
  rec.frame("done", `Done. Requests served per server: ${served.join(", ")}${dropped ? `; ${dropped} dropped` : ""}.`, { served }, view(null, null, ""));
  return { algorithm: "load-balancer", frames: rec.frames, result: { served, dropped, lostInFlight: lost, assignments } };
}
