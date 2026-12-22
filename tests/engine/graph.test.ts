import { describe, expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import { adjacency, parseGraph, runBellmanFord, runBfs, runDfs, runDijkstra, runKruskal, runTopo, type Graph } from "@/engine/execution/graph";
import { BELLMAN_LISTING, BFS_LISTING, DFS_LISTING, DIJKSTRA_LISTING, KRUSKAL_LISTING, TOPO_LISTING } from "@/engine/execution/graph.listings";
import { missingAnchors } from "@/engine/execution/listing";
import { InputError } from "@/engine/execution/input";

const rnd = (seed: number) => () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
const clean = { pseudocode: [], javascript: [], python: [] };
const L = ["A", "B", "C", "D", "E", "F", "G"];
const noDone = (a: string[]) => a;

function randomText(r: () => number, o: { directed: boolean; weighted: boolean; neg?: boolean; dag?: boolean }) {
  const n = 3 + Math.floor(r() * 4), seen = new Set<string>(), parts: string[] = [];
  for (let k = 0; k < n * 2; k++) {
    let a = Math.floor(r() * n), b = Math.floor(r() * n); if (a === b) continue;
    if (o.dag && a > b) [a, b] = [b, a];
    const key = o.directed ? `${a}>${b}` : [a, b].sort().join("-"); if (seen.has(key)) continue; seen.add(key);
    const w = o.weighted ? ` ${(o.neg ? Math.floor(r() * 9) - 2 : 1 + Math.floor(r() * 9))}` : "";
    parts.push(`${L[a]}${o.directed ? ">" : "-"}${L[b]}${w}`);
  }
  return parts.join(", ") || "A-B";
}
const adjUnweighted = (g: Graph) => Object.fromEntries(g.nodes.map((n) => [n, adjacency(g, n).map((x) => x.to)]));
const adjWeighted = (g: Graph) => Object.fromEntries(g.nodes.map((n) => [n, adjacency(g, n).map((x) => [x.to, x.weight])]));
const triples = (g: Graph) => g.edges.map((e) => [e.from, e.to, e.weight]);
const js = <T>(code: string, name: string) => new Function(`${code}\nreturn ${name};`)() as T;
const norm = (o: unknown) => JSON.parse(JSON.stringify(o)); // Infinity -> null, like the engine

describe("graph parsing", () => {
  it("parses edges, weights, isolated nodes and sorts nodes", () => {
    const g = parseGraph("C-A 4, B-C, Z", { directed: false, weights: "any" });
    expect(g.nodes).toEqual(["A", "B", "C", "Z"]); expect(g.edges).toEqual([{ from: "C", to: "A", weight: 4 }, { from: "B", to: "C", weight: 1 }]);
    expect(parseGraph("A>B -2", { directed: true, weights: "any" }).edges[0].weight).toBe(-2);
  });
  it("rejects bad input with friendly errors", () => {
    const bad = (t: string, o: Parameters<typeof parseGraph>[1] = { directed: false, weights: "any" }) => expect(() => parseGraph(t, o)).toThrow(InputError);
    bad(""); bad("A-"); bad("A--B"); bad("A-A"); bad("A-B, B-A"); bad("1-2"); bad("A>B");
    bad("A-B", { directed: true, weights: "any" }); bad("A-B 3", { directed: false, weights: "none" });
    bad("A-B", { directed: false, weights: "required" }); bad("A-B -3", { directed: false, weights: "nonneg" });
    bad(Array.from({ length: 11 }, (_, i) => `N${i}`).join(","));
    bad(Array.from({ length: 25 }, (_, i) => `A-B${i}`).join(","));
  });
  it("adjacency is sorted by label and symmetric when undirected", () => {
    const g = parseGraph("C-A, C-B, A-B", { directed: false, weights: "any" });
    expect(adjacency(g, "C").map((x) => x.to)).toEqual(["A", "B"]); expect(adjacency(g, "A").map((x) => x.to)).toEqual(["B", "C"]);
  });
  it("rejects an unknown start node", () => {
    expect(() => runBfs(parseGraph("A-B", { directed: false, weights: "none" }), "Q")).toThrow(InputError);
  });
});

describe("BFS and DFS", () => {
  const o = { directed: false, weights: "none" as const };
  it("match the displayed JavaScript on random graphs", () => {
    const bfs = js<(g: unknown, s: string) => unknown>(BFS_LISTING.javascript.code, "bfs"), dfs = js<(g: unknown, s: string) => unknown>(DFS_LISTING.javascript.code, "dfs");
    const r = rnd(5);
    for (let t = 0; t < 50; t++) {
      const g = parseGraph(randomText(r, { directed: false, weighted: false }), o), s = g.nodes[0];
      expect(norm(runBfs(g, s).result)).toEqual(norm(bfs(adjUnweighted(g), s)));
      expect(norm(runDfs(g, s).result)).toEqual(norm(dfs(adjUnweighted(g), s)));
    }
  });
  it("BFS distances are true shortest hop counts (independent Floyd–Warshall check)", () => {
    const r = rnd(12);
    for (let t = 0; t < 30; t++) {
      const g = parseGraph(randomText(r, { directed: false, weighted: false }), o); const s = g.nodes[0];
      const d: Record<string, Record<string, number>> = {}; for (const a of g.nodes) { d[a] = {}; for (const b of g.nodes) d[a][b] = a === b ? 0 : Infinity; }
      for (const e of g.edges) { d[e.from][e.to] = 1; d[e.to][e.from] = 1; }
      for (const k of g.nodes) for (const i of g.nodes) for (const j of g.nodes) d[i][j] = Math.min(d[i][j], d[i][k] + d[k][j]);
      const res = runBfs(g, s).result.dist;
      for (const v of g.nodes) expect(res[v] ?? Infinity).toBe(d[s][v]);
    }
  });
  it("textbook example and disconnected graph", () => {
    const g = parseGraph("A-B, A-C, B-D, C-D, D-E, X-Y", o);
    expect(runBfs(g, "A").result.order).toEqual(["A", "B", "C", "D", "E"]);
    expect(runDfs(g, "A").result.order).toEqual(["A", "B", "D", "C", "E"]);
    expect(runBfs(g, "A").result.dist).toEqual({ A: 0, B: 1, C: 1, D: 2, E: 3 });
    expect(runBfs(g, "A").result.order).not.toContain("X");
  });
  it("single node and anchors resolve", () => {
    const one = parseGraph("A", o); expect(runBfs(one, "A").result.order).toEqual(["A"]); expect(runDfs(one, "A").result.order).toEqual(["A"]);
    const g = parseGraph("A-B, B-C, A-C, C-D", o);
    expect(missingAnchors(BFS_LISTING, runBfs(g, "A").frames.map((f) => f.anchor))).toEqual(clean);
    expect(missingAnchors(DFS_LISTING, runDfs(g, "A").frames.map((f) => f.anchor))).toEqual(clean);
  });
  it("DFS frames track the call stack and unwind to empty", () => {
    const f = runDfs(parseGraph("A-B, B-C", o), "A").frames;
    expect(Math.max(...f.map((x) => x.state.frontier.length))).toBe(3); expect(f.at(-1)!.state.frontier).toEqual([]);
  });
});

describe("Dijkstra", () => {
  const o = { directed: false, weights: "nonneg" as const };
  it("matches the displayed JavaScript on random weighted graphs", () => {
    const dj = js<(g: unknown, s: string) => unknown>(DIJKSTRA_LISTING.javascript.code, "dijkstra"); const r = rnd(9);
    for (let t = 0; t < 50; t++) { const g = parseGraph(randomText(r, { directed: false, weighted: true }), o); expect(norm(runDijkstra(g, g.nodes[0]).result)).toEqual(norm(dj(adjWeighted(g), g.nodes[0]))); }
  });
  it("agrees with Bellman-Ford (a different algorithm) on non-negative graphs", () => {
    const r = rnd(31);
    for (let t = 0; t < 40; t++) {
      const g = parseGraph(randomText(r, { directed: true, weighted: true }), { directed: true, weights: "any" });
      expect(runDijkstra(g, g.nodes[0]).result.dist).toEqual(runBellmanFord(g, g.nodes[0]).result.dist);
    }
  });
  it("textbook example with predecessors, and unreachable nodes", () => {
    const g = parseGraph("A-B 4, A-C 2, C-B 1, B-D 5, C-D 8, X-Y 1", o);
    const res = runDijkstra(g, "A").result;
    expect(res.dist).toEqual({ A: 0, B: 3, C: 2, D: 8, X: null, Y: null }); expect(res.pred).toMatchObject({ B: "C", C: "A", D: "B", X: null });
    expect(runDijkstra(g, "A").frames.some((f) => f.anchor === "unreachable")).toBe(true);
  });
  it("zero weights, single node, anchors", () => {
    expect(runDijkstra(parseGraph("A-B 0, B-C 0", o), "A").result.dist).toEqual({ A: 0, B: 0, C: 0 });
    expect(runDijkstra(parseGraph("A", o), "A").result.dist).toEqual({ A: 0 });
    const t = runDijkstra(parseGraph("A-B 4, A-C 2, C-B 1", o), "A");
    expect(missingAnchors(DIJKSTRA_LISTING, t.frames.map((f) => f.anchor))).toEqual(clean);
    expect(t.frames.at(-1)!.stats.settled).toBe(3);
  });
  it("distance table only ever decreases", () => {
    const t = runDijkstra(parseGraph("A-B 7, A-C 9, A-F 14, B-C 10, B-D 15, C-D 11, C-F 2, D-E 6, E-F 9", o), "A");
    for (let i = 1; i < t.frames.length; i++) for (const k of Object.keys(t.frames[i].state.table!)) { const a = t.frames[i - 1].state.table![k], b = t.frames[i].state.table![k]; expect((b ?? Infinity) <= (a ?? Infinity)).toBe(true); }
    expect(t.result.dist).toEqual({ A: 0, B: 7, C: 9, D: 20, E: 20, F: 11 });
  });
});

describe("Bellman-Ford", () => {
  const o = { directed: true, weights: "any" as const };
  it("matches the displayed JavaScript, including negative edges and cycles", () => {
    const bf = js<(n: string[], e: unknown[], s: string) => unknown>(BELLMAN_LISTING.javascript.code, "bellmanFord"); const r = rnd(44);
    for (let t = 0; t < 60; t++) { const g = parseGraph(randomText(r, { directed: true, weighted: true, neg: true }), o); expect(norm(runBellmanFord(g, g.nodes[0]).result)).toEqual(norm(bf(g.nodes, triples(g), g.nodes[0]))); }
  });
  it("handles negative edges without a cycle", () => {
    const res = runBellmanFord(parseGraph("A>B 4, A>C 5, B>C -3, C>D 2", o), "A").result;
    expect(res.negativeCycle).toBe(false); expect(res.dist).toEqual({ A: 0, B: 4, C: 1, D: 3 });
  });
  it("detects a negative cycle", () => {
    const t = runBellmanFord(parseGraph("A>B 1, B>C -3, C>A 1", o), "A");
    expect(t.result.negativeCycle).toBe(true); expect(t.frames.some((f) => f.anchor === "cycle")).toBe(true); expect(t.frames.at(-1)!.anchor).toBe("cycle");
  });
  it("stops early and all anchors resolve", () => {
    const t = runBellmanFord(parseGraph("A>B 1, B>C 1, C>D 1", o), "A");
    expect(t.frames.some((f) => f.anchor === "early-stop")).toBe(true);
    expect(missingAnchors(BELLMAN_LISTING, t.frames.map((f) => f.anchor))).toEqual(clean);
    expect(missingAnchors(BELLMAN_LISTING, runBellmanFord(parseGraph("A>B 1, B>A -3", o), "A").frames.map((f) => f.anchor))).toEqual(clean);
  });
});

describe("topological sort", () => {
  const o = { directed: true, weights: "none" as const };
  const valid = (g: Graph, order: string[]) => g.edges.every((e) => order.indexOf(e.from) < order.indexOf(e.to));
  it("matches the displayed JavaScript and always returns a valid order for DAGs", () => {
    const topo = js<(g: unknown) => unknown>(TOPO_LISTING.javascript.code, "topoSort"); const r = rnd(66);
    for (let t = 0; t < 60; t++) {
      const g = parseGraph(randomText(r, { directed: true, weighted: false, dag: true }), o);
      const res = runTopo(g).result; expect(res.order).toEqual(topo(adjUnweighted(g))); expect(res.order).not.toBeNull(); expect(valid(g, res.order!)).toBe(true);
    }
  });
  it("reports cycles instead of an order", () => {
    const t = runTopo(parseGraph("A>B, B>C, C>A, C>D", o)); expect(t.result.order).toBeNull(); expect(t.frames.at(-1)!.anchor).toBe("cycle");
    expect(runTopo(parseGraph("A>B, B>A", o)).frames.some((f) => f.anchor === "seed")).toBe(true);
  });
  it("textbook DAG, isolated nodes, anchors", () => {
    expect(runTopo(parseGraph("A>B, A>C, B>D, C>D", o)).result.order).toEqual(["A", "B", "C", "D"]);
    expect(runTopo(parseGraph("A>B, Z", o)).result.order).toEqual(["A", "Z", "B"]);
    for (const text of ["A>B, B>C", "A>B, B>A"]) expect(missingAnchors(TOPO_LISTING, runTopo(parseGraph(text, o)).frames.map((f) => f.anchor))).toEqual(clean);
  });
});

describe("Kruskal MST", () => {
  const o = { directed: false, weights: "required" as const };
  const mstWeightBrute = (g: Graph): number => {  // independent: try every subset of n-1 edges
    const n = g.nodes.length, m = g.edges.length; let best = Infinity;
    for (let mask = 0; mask < 1 << m; mask++) {
      if (mask.toString(2).split("1").length - 1 !== n - 1) continue;
      const p: Record<string, string> = Object.fromEntries(g.nodes.map((x) => [x, x])); const f = (x: string): string => (p[x] === x ? x : f(p[x])); let ok = true, w = 0;
      for (let i = 0; i < m && ok; i++) if (mask & (1 << i)) { const a = f(g.edges[i].from), b = f(g.edges[i].to); if (a === b) ok = false; else { p[a] = b; w += g.edges[i].weight!; } }
      if (ok) best = Math.min(best, w);
    }
    return best;
  };
  it("matches the displayed JavaScript and the brute-force optimum on random connected graphs", () => {
    const k = js<(n: string[], e: unknown[]) => unknown>(KRUSKAL_LISTING.javascript.code, "kruskal"); const r = rnd(88);
    for (let t = 0; t < 40; t++) {
      const g = parseGraph(randomText(r, { directed: false, weighted: true }), o);
      const res = runKruskal(g).result; expect(norm({ mst: res.mst, total: res.total })).toEqual(norm(k(g.nodes, triples(g))));
      if (res.components === 1 && g.edges.length <= 12) expect(res.total).toBe(mstWeightBrute(g));
    }
  });
  it("textbook example, ties and disconnected graphs", () => {
    const res = runKruskal(parseGraph("A-B 1, B-C 2, A-C 3, C-D 4, B-D 5", o)).result;
    expect(res.total).toBe(7); expect(res.mst).toEqual([["A", "B", 1], ["B", "C", 2], ["C", "D", 4]]);
    const forest = runKruskal(parseGraph("A-B 1, C-D 2", o)); expect(forest.result.components).toBe(2); expect(forest.frames.at(-1)!.message).toContain("forest");
    expect(runKruskal(parseGraph("A-B 2, B-C 2, A-C 2", o)).result.mst).toEqual([["A", "B", 2], ["B", "C", 2]]);
  });
  it("accepts exactly n−1 edges when connected and anchors resolve", () => {
    const t = runKruskal(parseGraph("A-B 1, B-C 2, A-C 3, C-D 4, B-D 5", o));
    expect(t.frames.at(-1)!.stats.accepted).toBe(3); expect(t.frames.at(-1)!.stats.rejected).toBe(2);
    expect(missingAnchors(KRUSKAL_LISTING, t.frames.map((f) => f.anchor))).toEqual(clean);
  });
});

const hasPy = spawnSync("python3", ["--version"]).status === 0;
describe.skipIf(!hasPy)("displayed Python for graphs", () => {
  const py = (code: string, body: string) => JSON.parse(spawnSync("python3", ["-c", `import json\n${code}\n${body}`], { encoding: "utf8" }).stdout);
  it("bfs / dfs / dijkstra / bellman-ford / topo / kruskal agree with the engine", () => {
    const u = parseGraph("A-B 4, A-C 2, C-B 1, B-D 5, C-D 8", { directed: false, weights: "any" });
    const gw = JSON.stringify(Object.fromEntries(u.nodes.map((n) => [n, adjacency(u, n).map((x) => [x.to, x.weight])])));
    const gu = JSON.stringify(Object.fromEntries(u.nodes.map((n) => [n, adjacency(u, n).map((x) => x.to)])));
    expect(py(BFS_LISTING.python.code, `print(json.dumps(bfs(${gu}, "A")))`)[0]).toEqual(runBfs(u, "A").result.order);
    expect(py(DFS_LISTING.python.code, `print(json.dumps(dfs(${gu}, "A")))`)[0]).toEqual(runDfs(u, "A").result.order);
    expect(py(DIJKSTRA_LISTING.python.code, `print(json.dumps(dijkstra(${gw}, "A")[0]))`)).toEqual(runDijkstra(u, "A").result.dist);
    const d = parseGraph("A>B 4, A>C 5, B>C -3, C>D 2", { directed: true, weights: "any" });
    const r = py(BELLMAN_LISTING.python.code, `print(json.dumps(bellman_ford(${JSON.stringify(d.nodes)}, ${JSON.stringify(triples(d))}, "A")))`);
    expect([r[0], r[1]]).toEqual([runBellmanFord(d, "A").result.negativeCycle, runBellmanFord(d, "A").result.dist]);
    const t = parseGraph("A>B, A>C, B>D, C>D", { directed: true, weights: "none" });
    expect(py(TOPO_LISTING.python.code, `print(json.dumps(topo_sort(${JSON.stringify(Object.fromEntries(t.nodes.map((n) => [n, adjacency(t, n).map((x) => x.to)])))})))`)).toEqual(runTopo(t).result.order);
    const k = parseGraph("A-B 1, B-C 2, A-C 3, C-D 4", { directed: false, weights: "required" });
    expect(py(KRUSKAL_LISTING.python.code, `print(json.dumps(kruskal(${JSON.stringify(k.nodes)}, ${JSON.stringify(triples(k))})))`)[1]).toBe(runKruskal(k).result.total);
  });
});
