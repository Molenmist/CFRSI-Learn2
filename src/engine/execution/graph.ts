import { Recorder } from "@/engine/visualization/recorder";
import type { Trace, Vars } from "@/engine/visualization/types";
import { InputError } from "./input";

export interface GEdge { from: string; to: string; weight: number | null }
export interface Graph { nodes: string[]; edges: GEdge[]; directed: boolean }
export type Pair = [string, string];

export interface GraphState {
  nodes: string[];
  edges: GEdge[];
  directed: boolean;
  visited: string[];
  current: string | null;
  /** queue / stack / call stack contents, front first */
  frontier: string[];
  frontierLabel: string | null;
  /** edge being examined */
  active: Pair | null;
  /** edges in the tree / path / MST built so far */
  chosen: Pair[];
  rejected: Pair[];
  /** per-node numbers shown in a table: distance, indegree... (null = infinity) */
  table: Record<string, number | null> | null;
  tableLabel: string | null;
  pred: Record<string, string | null> | null;
  order: string[];
}

export const MAX_GRAPH_NODES = 10;
export const MAX_GRAPH_EDGES = 24;
const LABEL = /^[A-Za-z][A-Za-z0-9]{0,2}$/;

export type WeightMode = "none" | "required" | "nonneg" | "any";

/**
 * Edge list syntax: `A-B` (undirected) or `A>B` (directed), with an optional weight after a space:
 * `A-B 4`. A bare label (`E`) adds an isolated node. Separate items with commas or semicolons.
 */
export function parseGraph(text: string, o: { directed: boolean; weights: WeightMode }): Graph {
  const nodes: string[] = []; const edges: GEdge[] = [];
  const add = (l: string) => { if (!LABEL.test(l)) throw new InputError(`“${l}” is not a valid node name. Use 1–3 letters or digits, starting with a letter.`); if (!nodes.includes(l)) nodes.push(l); };
  const seen = new Set<string>();
  for (const chunk of text.split(/[,;\n]+/).map((s) => s.trim()).filter(Boolean)) {
    const m = /^([A-Za-z0-9]+)\s*([->])\s*([A-Za-z0-9]+)(?:\s+(-?\d+(?:\.\d+)?))?$/.exec(chunk);
    if (!m) {
      if (/^[A-Za-z0-9]+$/.test(chunk)) { add(chunk); continue; }
      throw new InputError(`Could not read “${chunk}”. Write edges like A-B 4 (or A>B 4 for directed), or a lone node name.`);
    }
    const [, a, sep, b, w] = m;
    if (o.directed && sep === "-") throw new InputError(`“${chunk}”: this algorithm uses directed edges. Write ${a}>${b}.`);
    if (!o.directed && sep === ">") throw new InputError(`“${chunk}”: this algorithm uses undirected edges. Write ${a}-${b}.`);
    if (a === b) throw new InputError(`“${chunk}”: self-loops are not supported.`);
    if (o.weights === "none" && w !== undefined) throw new InputError(`“${chunk}”: this algorithm ignores weights. Remove the number.`);
    if (o.weights !== "none" && o.weights !== "any" && w === undefined && o.weights === "required") throw new InputError(`“${chunk}” needs a weight, like ${a}${sep}${b} 4.`);
    const weight = w === undefined ? (o.weights === "none" ? null : 1) : Number(w);
    if (o.weights === "nonneg" && weight !== null && weight < 0) throw new InputError(`“${chunk}”: Dijkstra's algorithm needs non-negative weights. Bellman-Ford handles negatives.`);
    add(a); add(b);
    const key = o.directed ? `${a}>${b}` : [a, b].sort().join("-");
    if (seen.has(key)) throw new InputError(`Edge ${a}${sep}${b} appears twice.`);
    seen.add(key); edges.push({ from: a, to: b, weight });
  }
  if (nodes.length > MAX_GRAPH_NODES) throw new InputError(`Use at most ${MAX_GRAPH_NODES} nodes.`);
  if (edges.length > MAX_GRAPH_EDGES) throw new InputError(`Use at most ${MAX_GRAPH_EDGES} edges.`);
  if (nodes.length === 0) throw new InputError("Add at least one node or edge.");
  return { nodes: [...nodes].sort(), edges, directed: o.directed };
}

/** Neighbours of u sorted by label (deterministic tie-breaking). */
export function adjacency(g: Graph, u: string): { to: string; weight: number | null }[] {
  const out: { to: string; weight: number | null }[] = [];
  for (const e of g.edges) { if (e.from === u) out.push({ to: e.to, weight: e.weight }); else if (!g.directed && e.to === u) out.push({ to: e.from, weight: e.weight }); }
  return out.sort((a, b) => (a.to < b.to ? -1 : a.to > b.to ? 1 : 0));
}

const INF = Infinity;
const fmt = (n: number | null | undefined) => (n === null || n === undefined || n === INF ? "∞" : String(n));
const num = (n: number) => (n === INF ? null : n);

class Ctx {
  rec = new Recorder<GraphState>();
  constructor(public g: Graph) {}
  snap(anchor: string, message: string, vars: Vars, o: Partial<GraphState> = {}) {
    const pred = o.pred ?? null;
    const chosen = o.chosen ?? (pred ? Object.entries(pred).filter(([, p]) => p !== null).map(([v, p]) => [p as string, v] as Pair) : []);
    this.rec.push(anchor, message, vars, {
      nodes: this.g.nodes, edges: this.g.edges, directed: this.g.directed, visited: [], current: null, frontier: [], frontierLabel: null,
      active: null, chosen, rejected: [], table: null, tableLabel: null, pred: null, order: [], ...o,
    });
  }
}
function needStart(g: Graph, start: string) {
  if (!g.nodes.includes(start)) throw new InputError(`Start node “${start}” is not in the graph (nodes: ${g.nodes.join(", ")}).`);
}

// ───────────── BFS ─────────────
export type BfsTrace = Trace<GraphState, { order: string[]; dist: Record<string, number>; pred: Record<string, string | null> }>;
export function runBfs(g: Graph, start: string): BfsTrace {
  needStart(g, start); const c = new Ctx(g);
  const dist: Record<string, number> = { [start]: 0 }; const pred: Record<string, string | null> = { [start]: null };
  const order: string[] = []; const queue = [start];
  const tbl = () => Object.fromEntries(g.nodes.map((n) => [n, n in dist ? dist[n] : null]));
  const base = (): Partial<GraphState> => ({ visited: Object.keys(dist), frontier: [...queue], frontierLabel: "queue", table: tbl(), tableLabel: "hops", pred: { ...pred }, order: [...order] });
  c.snap("init", `Start at ${start}: distance 0, and put it in the queue.`, { start, queue: [...queue] }, base());
  while (queue.length) {
    const u = queue.shift()!; order.push(u);
    c.snap("dequeue", `Dequeue ${u} and explore its neighbours.`, { u, queue: [...queue] }, { ...base(), current: u });
    for (const { to: v } of adjacency(g, u)) {
      const fresh = !(v in dist);
      c.snap("check", `Edge ${u}–${v}: ${v} is ${fresh ? "new" : "already seen, skip it"}.`, { u, v, seen: !fresh }, { ...base(), current: u, active: [u, v] });
      if (fresh) { dist[v] = dist[u] + 1; pred[v] = u; queue.push(v); c.rec.count("enqueued"); c.snap("enqueue", `Distance of ${v} is ${dist[v]}. Enqueue it.`, { v, [`dist[${v}]`]: dist[v], queue: [...queue] }, { ...base(), current: u, active: [u, v] }); }
    }
  }
  c.snap("done", `Visited ${order.length} node${order.length === 1 ? "" : "s"}: ${order.join(" → ")}.`, { order }, { ...base(), current: null });
  return { algorithm: "bfs", frames: c.rec.frames, result: { order, dist, pred } };
}

// ───────────── DFS ─────────────
export type DfsTrace = Trace<GraphState, { order: string[]; pred: Record<string, string | null> }>;
export function runDfs(g: Graph, start: string): DfsTrace {
  needStart(g, start); const c = new Ctx(g);
  const visited: string[] = []; const order: string[] = []; const pred: Record<string, string | null> = { [start]: null }; const stack: string[] = [];
  const base = (): Partial<GraphState> => ({ visited: [...visited], frontier: [...stack], frontierLabel: "call stack", pred: { ...pred }, order: [...order] });
  c.snap("init", `Start a depth-first search at ${start}.`, { start }, base());
  const visit = (u: string) => {
    visited.push(u); order.push(u); stack.push(u);
    c.snap("visit", `Visit ${u} (depth ${stack.length - 1}).`, { u, depth: stack.length - 1 }, { ...base(), current: u });
    for (const { to: v } of adjacency(g, u)) {
      const fresh = !visited.includes(v);
      c.snap("check", `Edge ${u}–${v}: ${v} is ${fresh ? "unvisited, go deeper" : "already visited, skip it"}.`, { u, v }, { ...base(), current: u, active: [u, v] });
      if (fresh) { pred[v] = u; c.snap("recurse", `Recurse into ${v}.`, { from: u, to: v }, { ...base(), current: u, active: [u, v] }); visit(v); }
    }
    stack.pop();
    c.snap("backtrack", `${u} has no unvisited neighbours left: backtrack${stack.length ? ` to ${stack[stack.length - 1]}` : ""}.`, { u }, { ...base(), current: stack.length ? stack[stack.length - 1] : null });
  };
  visit(start);
  c.snap("done", `DFS order: ${order.join(" → ")}.`, { order }, base());
  return { algorithm: "dfs", frames: c.rec.frames, result: { order, pred } };
}

// ───────────── Dijkstra ─────────────
export type DijkstraTrace = Trace<GraphState, { dist: Record<string, number | null>; pred: Record<string, string | null> }>;
export function runDijkstra(g: Graph, start: string): DijkstraTrace {
  needStart(g, start); const c = new Ctx(g);
  const dist: Record<string, number> = {}, pred: Record<string, string | null> = {}; const done: string[] = [];
  for (const v of g.nodes) { dist[v] = INF; pred[v] = null; }
  dist[start] = 0;
  const tbl = () => Object.fromEntries(g.nodes.map((n) => [n, num(dist[n])]));
  const base = (): Partial<GraphState> => ({ visited: [...done], table: tbl(), tableLabel: "dist", pred: { ...pred } });
  c.snap("init", `All distances start at ∞ except ${start} = 0.`, { start }, base());
  while (done.length < g.nodes.length) {
    let u: string | null = null;
    for (const v of g.nodes) if (!done.includes(v) && (u === null || dist[v] < dist[u])) u = v;
    if (u === null || dist[u] === INF) { c.snap("unreachable", "The remaining nodes cannot be reached from the start.", {}, base()); break; }
    c.snap("pick", `Pick the unsettled node with the smallest distance: ${u} (${dist[u]}).`, { u, [`dist[${u}]`]: dist[u] }, { ...base(), current: u });
    done.push(u); c.rec.count("settled");
    c.snap("settle", `${u} is settled: its distance ${dist[u]} is final.`, { u }, { ...base(), current: u });
    for (const { to: v, weight: w } of adjacency(g, u)) {
      const cand = dist[u] + (w ?? 1); c.rec.count("relaxChecks");
      const better = cand < dist[v];
      c.snap("relax-check", `Via ${u}: ${dist[u]} + ${w} = ${cand}. Is that < current ${fmt(dist[v])} for ${v}? ${better ? "Yes." : "No."}`, { u, v, cand, [`dist[${v}]`]: fmt(dist[v]) }, { ...base(), current: u, active: [u, v] });
      if (better) { dist[v] = cand; pred[v] = u; c.snap("relax", `Update ${v}: distance ${cand}, reached from ${u}.`, { v, [`dist[${v}]`]: cand, pred: u }, { ...base(), current: u, active: [u, v] }); }
    }
  }
  c.snap("done", "Shortest distances found: " + g.nodes.map((n) => `${n}=${fmt(dist[n])}`).join(", ") + ".", { dist: g.nodes.map((n) => `${n}=${fmt(dist[n])}`) }, base());
  return { algorithm: "dijkstra", frames: c.rec.frames, result: { dist: Object.fromEntries(g.nodes.map((n) => [n, num(dist[n])])), pred } };
}

// ───────────── Bellman-Ford ─────────────
export type BellmanTrace = Trace<GraphState, { negativeCycle: boolean; dist: Record<string, number | null>; pred: Record<string, string | null> }>;
export function runBellmanFord(g: Graph, start: string): BellmanTrace {
  needStart(g, start); const c = new Ctx(g);
  const dist: Record<string, number> = {}, pred: Record<string, string | null> = {};
  for (const v of g.nodes) { dist[v] = INF; pred[v] = null; }
  dist[start] = 0;
  const tbl = () => Object.fromEntries(g.nodes.map((n) => [n, num(dist[n])]));
  const base = (): Partial<GraphState> => ({ table: tbl(), tableLabel: "dist", pred: { ...pred } });
  c.snap("init", `All distances start at ∞ except ${start} = 0.`, { start }, base());
  const n = g.nodes.length;
  for (let i = 1; i < n; i++) {
    c.snap("round", `Round ${i} of ${n - 1}: try to improve every edge.`, { round: i }, base());
    let changed = false;
    for (const e of g.edges) {
      const w = e.weight ?? 1; c.rec.count("relaxChecks");
      const better = dist[e.from] !== INF && dist[e.from] + w < dist[e.to];
      c.snap("relax-check", `Edge ${e.from}→${e.to} (${w}): ${fmt(dist[e.from])} + ${w} ${better ? "<" : "is not <"} ${fmt(dist[e.to])}.`, { u: e.from, v: e.to, w }, { ...base(), active: [e.from, e.to] });
      if (better) { dist[e.to] = dist[e.from] + w; pred[e.to] = e.from; changed = true; c.snap("relax", `Update ${e.to} to ${dist[e.to]} via ${e.from}.`, { v: e.to, [`dist[${e.to}]`]: dist[e.to] }, { ...base(), active: [e.from, e.to] }); }
    }
    if (!changed) { c.snap("early-stop", `Round ${i} changed nothing, so the distances are final. Stop early.`, { round: i }, base()); break; }
  }
  let negative = false;
  for (const e of g.edges) {
    const w = e.weight ?? 1;
    const bad = dist[e.from] !== INF && dist[e.from] + w < dist[e.to];
    c.snap("cycle-check", `Check edge ${e.from}→${e.to} once more: can it still improve? ${bad ? "Yes!" : "No."}`, { u: e.from, v: e.to }, { ...base(), active: [e.from, e.to] });
    if (bad) { negative = true; c.snap("cycle", "Still improving after n−1 rounds: the graph contains a negative cycle, so shortest paths are undefined.", {}, { ...base(), active: [e.from, e.to] }); break; }
  }
  if (!negative) c.snap("done", "No negative cycle. Shortest distances: " + g.nodes.map((x) => `${x}=${fmt(dist[x])}`).join(", ") + ".", {}, base());
  return { algorithm: "bellman-ford", frames: c.rec.frames, result: { negativeCycle: negative, dist: Object.fromEntries(g.nodes.map((x) => [x, num(dist[x])])), pred } };
}

// ───────────── Topological sort (Kahn) ─────────────
export type TopoTrace = Trace<GraphState, { order: string[] | null }>;
export function runTopo(g: Graph): TopoTrace {
  const c = new Ctx(g); const indeg: Record<string, number> = {};
  for (const v of g.nodes) indeg[v] = 0;
  for (const e of g.edges) indeg[e.to]++;
  const order: string[] = []; const tbl = () => ({ ...indeg });
  const base = (queue: string[]): Partial<GraphState> => ({ table: tbl(), tableLabel: "in-degree", frontier: [...queue], frontierLabel: "queue", order: [...order], visited: [...order] });
  c.snap("init", "Count how many edges point into each node (its in-degree).", { indegree: g.nodes.map((n) => `${n}=${indeg[n]}`) }, base([]));
  const queue = g.nodes.filter((u) => indeg[u] === 0);
  c.snap("seed", queue.length ? `Nodes with in-degree 0 can go first: ${queue.join(", ")}.` : "No node has in-degree 0, so the graph must contain a cycle.", { queue: [...queue] }, base(queue));
  while (queue.length) {
    const u = queue.shift()!; order.push(u);
    c.snap("dequeue", `Take ${u} and place it next in the order.`, { u, order: [...order] }, { ...base(queue), current: u });
    for (const { to: v } of adjacency(g, u)) {
      indeg[v]--;
      c.snap("decrement", `Remove edge ${u}→${v}: in-degree of ${v} is now ${indeg[v]}.`, { u, v, [`indeg[${v}]`]: indeg[v] }, { ...base(queue), current: u, active: [u, v] });
      if (indeg[v] === 0) { queue.push(v); c.snap("enqueue", `${v} has no remaining prerequisites: enqueue it.`, { v, queue: [...queue] }, { ...base(queue), current: u, active: [u, v] }); }
    }
  }
  if (order.length < g.nodes.length) { c.snap("cycle", `Only ${order.length} of ${g.nodes.length} nodes could be ordered: there is a cycle, so no topological order exists.`, { ordered: order.length }, base([])); return { algorithm: "topo", frames: c.rec.frames, result: { order: null } }; }
  c.snap("done", `Topological order: ${order.join(" → ")}.`, { order }, base([]));
  return { algorithm: "topo", frames: c.rec.frames, result: { order } };
}

// ───────────── Kruskal MST ─────────────
export type KruskalTrace = Trace<GraphState, { mst: [string, string, number][]; total: number; components: number }>;
export function runKruskal(g: Graph): KruskalTrace {
  const c = new Ctx(g); const parent: Record<string, string> = {};
  for (const v of g.nodes) parent[v] = v;
  const find = (x: string): string => (parent[x] === x ? x : (parent[x] = find(parent[x])));
  const sorted = g.edges.map((e, i) => ({ e, i })).sort((a, b) => (a.e.weight! - b.e.weight!) || a.i - b.i).map((x) => x.e);
  const chosen: Pair[] = [], rejected: Pair[] = []; const mst: [string, string, number][] = []; let total = 0;
  const roots = () => Object.fromEntries(g.nodes.map((n) => [n, 0])) as Record<string, number>;
  const base = (): Partial<GraphState> => ({ chosen: [...chosen], rejected: [...rejected] });
  c.snap("init", "Every node starts in its own component.", { components: g.nodes.length }, base());
  c.snap("sort", `Sort the edges by weight: ${sorted.map((e) => `${e.from}${e.to}(${e.weight})`).join(", ") || "none"}.`, { edges: sorted.map((e) => `${e.from}-${e.to}:${e.weight}`) }, base());
  for (const e of sorted) {
    const ru = find(e.from), rv = find(e.to);
    c.snap("consider", `Consider ${e.from}–${e.to} (weight ${e.weight}). Components: ${ru} and ${rv}.`, { u: e.from, v: e.to, w: e.weight, rootU: ru, rootV: rv }, { ...base(), active: [e.from, e.to] });
    if (ru !== rv) {
      c.snap("check", `${ru} ≠ ${rv}: different components, so this edge cannot form a cycle.`, { rootU: ru, rootV: rv }, { ...base(), active: [e.from, e.to] });
      parent[ru] = rv; chosen.push([e.from, e.to]); mst.push([e.from, e.to, e.weight!]); total += e.weight!; c.rec.count("accepted");
      c.snap("accept", `Accept the edge and merge the components. Total weight: ${total}.`, { total }, { ...base(), active: [e.from, e.to] });
    } else {
      c.snap("check", `${ru} = ${rv}: already connected, so adding this edge would make a cycle.`, { rootU: ru, rootV: rv }, { ...base(), active: [e.from, e.to] });
      rejected.push([e.from, e.to]); c.rec.count("rejected");
      c.snap("reject", "Reject the edge.", { total }, { ...base(), active: [e.from, e.to] });
    }
  }
  const comps = new Set(g.nodes.map((n) => find(n))).size; void roots;
  c.snap("done", comps === 1 ? `Minimum spanning tree found, total weight ${total}.` : `The graph is not connected: this is a minimum spanning forest of ${comps} trees, total weight ${total}.`, { total, components: comps }, base());
  return { algorithm: "kruskal", frames: c.rec.frames, result: { mst, total, components: comps } };
}
