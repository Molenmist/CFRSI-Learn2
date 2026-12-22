import { InputError } from "@/engine/execution/input";
import { SimRecorder, node, type ParamSpec, type SimState, type SimTrace } from "./core";

export interface QueueParams { producerRate: number; consumerRate: number; consumers: number; limit: number; ticks: number; spikeTick: number; spikeSize: number }
export interface QueueResult { produced: number; consumed: number; dropped: number; depthEnd: number; maxDepth: number; avgWait: number; depths: number[] }

export const QUEUE_SPEC: ParamSpec[] = [
  { key: "producerRate", label: "Messages produced per tick", kind: "int", min: 0, max: 50, default: 6 },
  { key: "consumerRate", label: "Messages one consumer handles per tick", kind: "int", min: 1, max: 20, default: 2 },
  { key: "consumers", label: "Consumers", kind: "int", min: 1, max: 20, default: 2 },
  { key: "limit", label: "Queue capacity (messages)", kind: "int", min: 5, max: 500, default: 40 },
  { key: "ticks", label: "Ticks to simulate", kind: "int", min: 3, max: 60, default: 25 },
  { key: "spikeTick", label: "Traffic spike at tick (0 = none)", kind: "int", min: 0, max: 60, default: 0 },
  { key: "spikeSize", label: "Extra messages in the spike", kind: "int", min: 0, max: 500, default: 0 },
];

export function runQueue(p: QueueParams): SimTrace<QueueResult> {
  if (p.spikeTick > p.ticks) throw new InputError("The spike must happen within the simulated ticks.");
  const rec = new SimRecorder(), q: number[] = []; // enqueue tick of each waiting message
  let produced = 0, consumed = 0, dropped = 0, maxDepth = 0, waitSum = 0; const depths: number[] = [];
  const cap = p.consumerRate * p.consumers;
  const state = (flow: "in" | "out" | null): SimState => ({
    nodes: [node("p", "Producers", 0, 0, { value: `${p.producerRate}/tick` }), node("q", "Queue", 1, 0, { value: `${q.length}/${p.limit}`, load: q.length / p.limit, status: q.length >= p.limit ? "hot" : "ok", sub: q.length >= p.limit ? "FULL" : undefined }), node("c", "Consumers", 2, 0, { value: `${p.consumers} × ${p.consumerRate}/tick`, sub: `capacity ${cap}/tick` })],
    links: [{ from: "p", to: "q", active: flow === "in" }, { from: "q", to: "c", active: flow === "out" }],
    readouts: [{ label: "produced", value: String(produced) }, { label: "consumed", value: String(consumed) }, { label: "dropped", value: String(dropped) }, { label: "avg wait", value: `${consumed ? Math.round((waitSum / consumed) * 10) / 10 : 0} ticks` }],
  });
  rec.frame("start", `Producers send ${p.producerRate} messages per tick; consumers can handle ${cap} per tick. Queue holds at most ${p.limit}.`, { produce: p.producerRate, capacity: cap }, state(null));
  for (let t = 1; t <= p.ticks; t++) {
    const incoming = p.producerRate + (t === p.spikeTick ? p.spikeSize : 0); let accepted = 0, drops = 0;
    for (let i = 0; i < incoming; i++) { produced++; if (q.length < p.limit) { q.push(t); accepted++; } else { dropped++; drops++; } }
    maxDepth = Math.max(maxDepth, q.length);
    rec.frame(drops ? "overflow" : "produce", `Tick ${t}: ${incoming} message${incoming === 1 ? "" : "s"} arrive${t === p.spikeTick ? " (traffic spike)" : ""}. ${accepted} queued${drops ? `, ${drops} DROPPED because the queue is full` : ""}. Depth ${q.length}.`, { tick: t, depth: q.length }, state("in"));
    let handled = 0; while (handled < cap && q.length) { waitSum += t - q.shift()!; consumed++; handled++; }
    depths.push(q.length);
    rec.frame("consume", `Tick ${t}: consumers handle ${handled} message${handled === 1 ? "" : "s"}. Depth ${q.length}.`, { tick: t, depth: q.length }, state("out"));
  }
  const growing = produced - dropped > consumed;
  rec.frame("done", `${produced} produced, ${consumed} consumed, ${dropped} dropped, ${q.length} still waiting. ${growing ? (p.producerRate > cap ? "Producers outpace consumers, so the backlog grows until the queue is full." : "The queue is still draining.") : "Consumers kept up."}`, { depth: q.length }, state(null));
  return { algorithm: "queue", frames: rec.frames, result: { produced, consumed, dropped, depthEnd: q.length, maxDepth, avgWait: consumed ? waitSum / consumed : 0, depths } };
}
