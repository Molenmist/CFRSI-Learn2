import { InputError } from "@/engine/execution/input";
import { SimRecorder, node, type ParamSpec, type SimState, type SimTrace } from "./core";

export interface ScaleParams { load: string; capacity: number; baseLatency: number; servers: number; autoscale: number; min: number; max: number; target: number }
export interface ScaleResult { servers: number[]; utilization: number[]; latency: number[]; dropped: number[]; totalDropped: number; maxLatency: number; load: number[] }

export const SCALE_SPEC: ParamSpec[] = [
  { key: "load", label: "Requests per second at each tick", kind: "text", default: "100,150,300,600,900,900,600,300,150,100", maxLength: 300 },
  { key: "capacity", label: "Requests per second one server can handle", kind: "int", min: 10, max: 1000, default: 200 },
  { key: "baseLatency", label: "Latency of an idle server (ms)", kind: "int", min: 5, max: 500, default: 50 },
  { key: "servers", label: "Starting servers", kind: "int", min: 1, max: 20, default: 2 },
  { key: "autoscale", label: "Autoscaling (1 = on)", kind: "int", min: 0, max: 1, default: 0 },
  { key: "min", label: "Autoscale minimum servers", kind: "int", min: 1, max: 20, default: 1 },
  { key: "max", label: "Autoscale maximum servers", kind: "int", min: 1, max: 50, default: 8 },
  { key: "target", label: "Autoscale target utilisation (%)", kind: "int", min: 20, max: 90, default: 60 },
];
export function parseLoad(text: string): number[] {
  const parts = text.split(/[\s,;]+/).filter(Boolean);
  if (parts.length < 2) throw new InputError("Enter at least two load values, like: 100,400,100");
  if (parts.length > 60) throw new InputError("Use at most 60 ticks.");
  return parts.map((s) => { const n = Number(s); if (!Number.isInteger(n) || n < 0 || n > 100000) throw new InputError(`“${s}” is not a whole number from 0 to 100000.`); return n; });
}
/** Mean latency of a server at utilisation ρ (M/M/1-style): idle latency ÷ (1 − ρ), capped so a saturated server stays readable. */
export const LATENCY_CAP_FACTOR = 20;
export function latencyAt(base: number, utilization: number): number {
  return utilization >= 1 ? base * LATENCY_CAP_FACTOR : Math.min(base * LATENCY_CAP_FACTOR, base / (1 - utilization));
}

export function runScaling(p: ScaleParams): SimTrace<ScaleResult> {
  const load = parseLoad(p.load);
  if (p.min > p.max) throw new InputError("The minimum number of servers cannot exceed the maximum.");
  const rec = new SimRecorder();
  let servers = p.autoscale ? Math.min(p.max, Math.max(p.min, p.servers)) : p.servers;
  let pendingAdd = 0; const out: ScaleResult = { servers: [], utilization: [], latency: [], dropped: [], totalDropped: 0, maxLatency: 0, load };
  const state = (l: number, util: number, lat: number, note: string): SimState => ({
    nodes: [node("u", "Users", 0, 0, { value: `${l} req/s` }), node("lb", "Load balancer", 1, 0), ...Array.from({ length: Math.min(servers, 12) }, (_, i) => node(`s${i}`, `Server ${i + 1}`, 2, i, { load: Math.min(1, util), status: util >= 1 ? "hot" : "ok", value: `${Math.round(Math.min(util, 9.99) * 100)}%` }))],
    links: [{ from: "u", to: "lb", active: true }, ...Array.from({ length: Math.min(servers, 12) }, (_, i) => ({ from: "lb", to: `s${i}`, active: true }))],
    readouts: [{ label: "servers", value: String(servers) }, { label: "latency", value: `${Math.round(lat)} ms` }, { label: "note", value: note }],
  });
  rec.frame("start", `${servers} server${servers > 1 ? "s" : ""}, each handling ${p.capacity} req/s. ${p.autoscale ? `Autoscaling between ${p.min} and ${p.max} servers, aiming for ${p.target}% utilisation.` : "Fixed number of servers."}`, {}, state(load[0], 0, p.baseLatency, "start"));
  load.forEach((l, i) => {
    servers += pendingAdd; pendingAdd = 0;
    const cap = servers * p.capacity, util = l / cap, drop = Math.max(0, l - cap), lat = latencyAt(p.baseLatency, util);
    out.servers.push(servers); out.utilization.push(util); out.latency.push(lat); out.dropped.push(drop); out.totalDropped += drop; out.maxLatency = Math.max(out.maxLatency, lat);
    let note = util >= 1 ? "OVERLOADED" : "ok";
    rec.frame(util >= 1 ? "overload" : "serve", `Tick ${i + 1}: ${l} req/s on ${servers} server${servers > 1 ? "s" : ""} (capacity ${cap}). Utilisation ${Math.round(util * 100)}%, latency ${Math.round(lat)} ms${drop ? `, ${drop} req/s turned away` : ""}.`, { tick: i + 1, load: l, servers, latency: Math.round(lat) }, state(l, util, lat, note));
    if (p.autoscale && i < load.length - 1) {
      // Reactive: size the fleet for the load just seen, at the target utilisation. New servers take one tick to start.
      const want = Math.min(p.max, Math.max(p.min, Math.ceil(l / (p.capacity * (p.target / 100)))));
      if (want > servers) { pendingAdd = want - servers; rec.count("scaleOut"); rec.frame("scale-out", `Autoscaler adds ${pendingAdd} server${pendingAdd > 1 ? "s" : ""}; they take one tick to start.`, { add: pendingAdd }, state(l, util, lat, `+${pendingAdd}`)); }
      else if (want < servers && util < (p.target / 100) * 0.6) { servers -= 1; rec.count("scaleIn"); rec.frame("scale-in", "Load is low: the autoscaler removes one server to save cost.", { servers }, state(l, util, lat, "-1")); }
    }
  });
  rec.frame("done", `Peak latency ${Math.round(out.maxLatency)} ms; ${out.totalDropped} request-seconds turned away in total.`, { peak: Math.round(out.maxLatency) }, state(load[load.length - 1], out.utilization[out.utilization.length - 1], out.latency[out.latency.length - 1], "done"));
  return { algorithm: "scaling", frames: rec.frames, result: out };
}
