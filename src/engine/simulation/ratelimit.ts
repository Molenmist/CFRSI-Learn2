import { InputError } from "@/engine/execution/input";
import { SimRecorder, node, type ParamSpec, type SimState, type SimTrace } from "./core";

export type LimiterAlgorithm = "token-bucket" | "fixed-window" | "sliding-window";
export interface RlParams { algorithm: LimiterAlgorithm; limit: number; window: number; arrivals: string }
export interface RlResult { allowed: boolean[]; allowedCount: number; deniedCount: number; times: number[] }

export const RL_SPEC: ParamSpec[] = [
  { key: "algorithm", label: "Algorithm", kind: "select", default: "token-bucket", options: [{ value: "token-bucket", label: "Token bucket" }, { value: "fixed-window", label: "Fixed window counter" }, { value: "sliding-window", label: "Sliding window log" }] },
  { key: "limit", label: "Limit (requests, or bucket size)", kind: "int", min: 1, max: 20, default: 5 },
  { key: "window", label: "Window in ticks (token refill = limit / window)", kind: "int", min: 1, max: 20, default: 10 },
  { key: "arrivals", label: "Request arrival ticks, in order", kind: "text", default: "0,0,0,0,0,0,1,1,2,9,9,10,10,10,10,10,10,11,25", maxLength: 400 },
];
export function parseArrivals(text: string): number[] {
  const parts = text.split(/[\s,;]+/).filter(Boolean);
  if (parts.length === 0) throw new InputError("Enter at least one arrival tick, like: 0,0,1,5");
  if (parts.length > 80) throw new InputError("Use at most 80 requests.");
  const times = parts.map((s) => { const n = Number(s); if (!Number.isInteger(n) || n < 0 || n > 500) throw new InputError(`“${s}” is not a whole tick between 0 and 500.`); return n; });
  for (let i = 1; i < times.length; i++) if (times[i] < times[i - 1]) throw new InputError("Arrival ticks must not go backwards.");
  return times;
}

export function runRateLimiter(p: RlParams): SimTrace<RlResult> {
  const times = parseArrivals(p.arrivals), rec = new SimRecorder(), allowed: boolean[] = [];
  let tokens = p.limit, lastRefill = 0, count = 0, windowIndex = 0; const log: number[] = [];
  let okN = 0, noN = 0, lastVerdict: boolean | null = null;
  const reading = () => (p.algorithm === "token-bucket" ? `${Math.round(tokens * 100) / 100} / ${p.limit} tokens` : p.algorithm === "fixed-window" ? `${count} / ${p.limit} in window ${windowIndex}` : `${log.length} / ${p.limit} in last ${p.window} ticks`);
  const state = (t: number | null): SimState => ({
    nodes: [node("c", "Clients", 0, 0, { sub: t === null ? undefined : `tick ${t}` }), node("rl", "Rate limiter", 1, 0, { sub: reading(), load: p.algorithm === "token-bucket" ? 1 - tokens / p.limit : p.algorithm === "fixed-window" ? count / p.limit : log.length / p.limit, status: lastVerdict === false ? "hot" : "ok" }), node("api", "API", 2, 0, { value: okN, sub: "served" })],
    links: [{ from: "c", to: "rl", active: t !== null }, { from: "rl", to: "api", active: lastVerdict === true, label: lastVerdict === true ? "allowed" : undefined }],
    readouts: [{ label: "allowed", value: String(okN) }, { label: "denied (429)", value: String(noN) }],
  });
  rec.frame("start", `${p.algorithm}: ${p.limit} requests per ${p.window} ticks.`, { limit: p.limit, window: p.window }, state(null));

  times.forEach((t, i) => {
    let ok: boolean, why: string;
    if (p.algorithm === "token-bucket") {
      tokens = Math.min(p.limit, tokens + (t - lastRefill) * (p.limit / p.window)); lastRefill = t;
      ok = tokens >= 1 - 1e-9; if (ok) tokens -= 1;
      why = ok ? `a token was available, now ${Math.round(tokens * 100) / 100} left` : `the bucket has only ${Math.round(tokens * 100) / 100} token`;
    } else if (p.algorithm === "fixed-window") {
      const w = Math.floor(t / p.window); if (w !== windowIndex) { windowIndex = w; count = 0; }
      ok = count < p.limit; if (ok) count++;
      why = ok ? `${count} of ${p.limit} used in window ${windowIndex}` : `window ${windowIndex} is already full`;
    } else {
      while (log.length && log[0] <= t - p.window) log.shift();
      ok = log.length < p.limit; if (ok) log.push(t);
      why = ok ? `${log.length} of ${p.limit} in the last ${p.window} ticks` : `${log.length} requests already in the last ${p.window} ticks`;
    }
    allowed.push(ok); lastVerdict = ok; if (ok) okN++; else noN++; rec.count(ok ? "allowed" : "denied");
    rec.frame(ok ? "allow" : "deny", `Request ${i + 1} at tick ${t}: ${ok ? "allowed" : "denied (HTTP 429)"} because ${why}.`, { request: i + 1, tick: t }, state(t));
  });
  rec.frame("done", `${okN} allowed, ${noN} denied.`, { allowed: okN, denied: noN }, state(null));
  return { algorithm: "rate-limiter", frames: rec.frames, result: { allowed, allowedCount: okN, deniedCount: noN, times } };
}
