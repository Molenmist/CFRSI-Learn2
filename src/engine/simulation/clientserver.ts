import { SimRecorder, node, type ParamSpec, type SimState, type SimTrace } from "./core";

export interface CsParams { workers: number; serviceMs: number; networkMs: number; clients: number; requestsPerClient: number }
export interface CsResult { latencies: number[]; p50: number; p95: number; max: number; throughput: number; utilization: number; totalMs: number; avgQueueWait: number }

export const CS_SPEC: ParamSpec[] = [
  { key: "workers", label: "Server workers (requests handled at once)", kind: "int", min: 1, max: 8, default: 2 },
  { key: "serviceMs", label: "Time to process one request (ms)", kind: "int", min: 5, max: 1000, default: 100 },
  { key: "networkMs", label: "One-way network latency (ms)", kind: "int", min: 0, max: 500, default: 40 },
  { key: "clients", label: "Clients (each waits for its reply before sending again)", kind: "int", min: 1, max: 30, default: 6 },
  { key: "requestsPerClient", label: "Requests per client", kind: "int", min: 1, max: 5, default: 3 },
];
export const percentile = (sorted: number[], q: number) => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.ceil(q * sorted.length) - 1)] : 0);

/** Discrete-event model: clients send, the network adds latency, a FIFO queue feeds `workers`, replies travel back. */
export function runClientServer(p: CsParams): SimTrace<CsResult> {
  const rec = new SimRecorder(), n = p.clients * p.requestsPerClient;
  const workerFree = Array(p.workers).fill(0) as number[]; // time each worker becomes free
  const clientReady = Array(p.clients).fill(0) as number[];
  let issued = 0, busy = 0, completed = 0, waitSum = 0, lastNote = "";
  const done: { client: number; sent: number; start: number; finish: number; reply: number }[] = [];

  // Requests are served in arrival order. Repeatedly take the client whose next request arrives at the server first.
  const sentCount = Array(p.clients).fill(0) as number[];
  while (issued < n) {
    let c = -1;
    for (let i = 0; i < p.clients; i++) if (sentCount[i] < p.requestsPerClient && (c === -1 || clientReady[i] < clientReady[c])) c = i;
    const sent = clientReady[c], arrive = sent + p.networkMs;
    const w = workerFree.reduce((b, t, i) => (t < workerFree[b] ? i : b), 0);
    const start = Math.max(arrive, workerFree[w]), finish = start + p.serviceMs, reply = finish + p.networkMs;
    workerFree[w] = finish; busy += p.serviceMs; clientReady[c] = reply; sentCount[c]++; issued++;
    done.push({ client: c, sent, start, finish, reply }); waitSum += start - arrive;
  }
  done.sort((a, b) => a.reply - b.reply || a.client - b.client);
  const total = Math.max(...done.map((d) => d.reply));
  const state = (d: (typeof done)[number] | null): SimState => ({
    nodes: [node("c", "Clients", 0, 0, { value: p.clients }), node("n", "Network", 1, 0, { sub: `${p.networkMs} ms each way` }), node("s", "Server", 2, 0, { value: `${p.workers} worker${p.workers > 1 ? "s" : ""}`, sub: `${p.serviceMs} ms / request`, load: Math.min(1, busy / (p.workers * Math.max(1, total))) , status: d && d.start - (d.sent + p.networkMs) > 0 ? "hot" : "ok" })],
    links: [{ from: "c", to: "n", active: d !== null }, { from: "n", to: "s", active: d !== null }],
    readouts: [{ label: "completed", value: `${completed}/${n}` }, { label: "last note", value: lastNote || "—" }],
  });
  rec.frame("start", `${p.clients} clients each send ${p.requestsPerClient} request${p.requestsPerClient > 1 ? "s" : ""}, one at a time. The server has ${p.workers} worker${p.workers > 1 ? "s" : ""} and needs ${p.serviceMs} ms per request. The network adds ${p.networkMs} ms each way.`, {}, state(null));
  const latencies: number[] = [];
  for (const d of done) {
    completed++; const lat = d.reply - d.sent, wait = d.start - (d.sent + p.networkMs); latencies.push(lat);
    lastNote = wait > 0 ? `queued ${wait} ms` : "no queueing";
    rec.frame(wait > 0 ? "queued" : "served", `Client ${d.client + 1}'s reply arrives at ${d.reply} ms. Total ${lat} ms = ${p.networkMs} out + ${wait} queued + ${p.serviceMs} processing + ${p.networkMs} back.`, { client: d.client + 1, latency: lat, waited: wait }, state(d));
  }
  const sorted = [...latencies].sort((a, b) => a - b);
  const throughput = Math.round((n / (total / 1000)) * 10) / 10, util = Math.round((busy / (p.workers * total)) * 1000) / 1000;
  rec.frame("done", `Median latency ${percentile(sorted, 0.5)} ms, 95th percentile ${percentile(sorted, 0.95)} ms. Throughput ${throughput} requests/s; workers busy ${Math.round(util * 100)}% of the time.`, { p50: percentile(sorted, 0.5), p95: percentile(sorted, 0.95) }, state(null));
  return { algorithm: "client-server", frames: rec.frames, result: { latencies, p50: percentile(sorted, 0.5), p95: percentile(sorted, 0.95), max: sorted[sorted.length - 1], throughput, utilization: util, totalMs: total, avgQueueWait: waitSum / n } };
}
