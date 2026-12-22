import { makeListing } from "./listing";

export const BFS_LISTING = makeListing({
  pseudocode: `
procedure BFS(graph, start)
  dist[start] ← 0; pred[start] ← null; queue ← [start]    // @init
  while queue is not empty do
    u ← dequeue(queue)                                    // @dequeue
    for each neighbour v of u (in alphabetical order) do
      if v has no distance yet then                       // @check
        dist[v] ← dist[u] + 1; pred[v] ← u
        enqueue(queue, v)                                 // @enqueue
  return order, dist, pred                                // @done`,
  javascript: `
function bfs(graph, start) {
  const dist = { [start]: 0 }; // @init
  const pred = { [start]: null };
  const order = [];
  const queue = [start];
  while (queue.length) {
    const u = queue.shift(); // @dequeue
    order.push(u);
    for (const v of graph[u]) {
      if (!(v in dist)) { // @check
        dist[v] = dist[u] + 1;
        pred[v] = u;
        queue.push(v); // @enqueue
      }
    }
  }
  return { order, dist, pred }; // @done
}`,
  python: `
def bfs(graph, start):
    dist = {start: 0}  # @init
    pred = {start: None}
    order = []
    queue = [start]
    while queue:
        u = queue.pop(0)  # @dequeue
        order.append(u)
        for v in graph[u]:
            if v not in dist:  # @check
                dist[v] = dist[u] + 1
                pred[v] = u
                queue.append(v)  # @enqueue
    return order, dist, pred  # @done`,
});

export const DFS_LISTING = makeListing({
  pseudocode: `
procedure DFS(graph, start)
  visited ← empty set; pred[start] ← null                 // @init
  procedure visit(u)
    add u to visited and to order                         // @visit
    for each neighbour v of u (in alphabetical order) do
      if v is not in visited then                         // @check
        pred[v] ← u
        visit(v)                                          // @recurse
    return to the caller                                  // @backtrack
  visit(start)
  return order, pred                                      // @done`,
  javascript: `
function dfs(graph, start) {
  const visited = new Set(); // @init
  const pred = { [start]: null };
  const order = [];
  function visit(u) {
    visited.add(u); // @visit
    order.push(u);
    for (const v of graph[u]) {
      if (!visited.has(v)) { // @check
        pred[v] = u;
        visit(v); // @recurse
      }
    }
    return; // @backtrack
  }
  visit(start);
  return { order, pred }; // @done
}`,
  python: `
def dfs(graph, start):
    visited = set()  # @init
    pred = {start: None}
    order = []

    def visit(u):
        visited.add(u)  # @visit
        order.append(u)
        for v in graph[u]:
            if v not in visited:  # @check
                pred[v] = u
                visit(v)  # @recurse
        return  # @backtrack

    visit(start)
    return order, pred  # @done`,
});

export const DIJKSTRA_LISTING = makeListing({
  pseudocode: `
procedure Dijkstra(graph, start)
  dist[v] ← ∞ and pred[v] ← null for every v; dist[start] ← 0   // @init
  while some node is unsettled do
    u ← unsettled node with the smallest dist                  // @pick
    if dist[u] = ∞ then stop                                   // @unreachable
    mark u settled                                             // @settle
    for each edge (u, v) with weight w do
      if dist[u] + w < dist[v] then                            // @relax-check
        dist[v] ← dist[u] + w; pred[v] ← u                     // @relax
  return dist, pred                                            // @done`,
  javascript: `
function dijkstra(graph, start) {
  const nodes = Object.keys(graph).sort();
  const dist = {}, pred = {}, done = new Set();
  for (const v of nodes) { dist[v] = Infinity; pred[v] = null; } // @init
  dist[start] = 0;
  while (done.size < nodes.length) {
    let u = null;
    for (const v of nodes) {
      if (!done.has(v) && (u === null || dist[v] < dist[u])) u = v; // @pick
    }
    if (u === null || dist[u] === Infinity) break; // @unreachable
    done.add(u); // @settle
    for (const [v, w] of graph[u]) {
      if (dist[u] + w < dist[v]) { // @relax-check
        dist[v] = dist[u] + w; // @relax
        pred[v] = u;
      }
    }
  }
  return { dist, pred }; // @done
}`,
  python: `
def dijkstra(graph, start):
    nodes = sorted(graph)
    dist = {v: float("inf") for v in nodes}  # @init
    pred = {v: None for v in nodes}
    dist[start] = 0
    done = set()
    while len(done) < len(nodes):
        u = None
        for v in nodes:
            if v not in done and (u is None or dist[v] < dist[u]):  # @pick
                u = v
        if u is None or dist[u] == float("inf"):  # @unreachable
            break
        done.add(u)  # @settle
        for v, w in graph[u]:
            if dist[u] + w < dist[v]:  # @relax-check
                dist[v] = dist[u] + w  # @relax
                pred[v] = u
    return dist, pred  # @done`,
});

export const BELLMAN_LISTING = makeListing({
  pseudocode: `
procedure BellmanFord(nodes, edges, start)
  dist[v] ← ∞ and pred[v] ← null for every v; dist[start] ← 0   // @init
  repeat |nodes| − 1 times                                      // @round
    changed ← false
    for each edge (u, v, w) in the given order do
      if dist[u] + w < dist[v] then                             // @relax-check
        dist[v] ← dist[u] + w; pred[v] ← u; changed ← true      // @relax
    if not changed then stop                                    // @early-stop
  for each edge (u, v, w) do
    if dist[u] + w < dist[v] then                               // @cycle-check
      report a negative cycle                                   // @cycle
  return dist, pred                                             // @done`,
  javascript: `
function bellmanFord(nodes, edges, start) {
  const dist = {}, pred = {};
  for (const v of nodes) { dist[v] = Infinity; pred[v] = null; } // @init
  dist[start] = 0;
  for (let i = 1; i < nodes.length; i++) { // @round
    let changed = false;
    for (const [u, v, w] of edges) {
      if (dist[u] !== Infinity && dist[u] + w < dist[v]) { // @relax-check
        dist[v] = dist[u] + w; // @relax
        pred[v] = u;
        changed = true;
      }
    }
    if (!changed) break; // @early-stop
  }
  for (const [u, v, w] of edges) {
    if (dist[u] !== Infinity && dist[u] + w < dist[v]) { // @cycle-check
      return { negativeCycle: true, dist, pred }; // @cycle
    }
  }
  return { negativeCycle: false, dist, pred }; // @done
}`,
  python: `
def bellman_ford(nodes, edges, start):
    dist = {v: float("inf") for v in nodes}  # @init
    pred = {v: None for v in nodes}
    dist[start] = 0
    for _ in range(len(nodes) - 1):  # @round
        changed = False
        for u, v, w in edges:
            if dist[u] != float("inf") and dist[u] + w < dist[v]:  # @relax-check
                dist[v] = dist[u] + w  # @relax
                pred[v] = u
                changed = True
        if not changed:  # @early-stop
            break
    for u, v, w in edges:
        if dist[u] != float("inf") and dist[u] + w < dist[v]:  # @cycle-check
            return True, dist, pred  # @cycle
    return False, dist, pred  # @done`,
});

export const TOPO_LISTING = makeListing({
  pseudocode: `
procedure TopologicalSort(graph)
  indegree[v] ← number of edges into v, for every v        // @init
  queue ← all nodes with indegree 0, in alphabetical order // @seed
  while queue is not empty do
    u ← dequeue(queue); append u to order                  // @dequeue
    for each edge u → v do
      indegree[v] ← indegree[v] − 1                        // @decrement
      if indegree[v] = 0 then enqueue(queue, v)            // @enqueue
  if |order| < number of nodes then return null            // @cycle
  return order                                             // @done`,
  javascript: `
function topoSort(graph) {
  const nodes = Object.keys(graph).sort();
  const indeg = {};
  for (const u of nodes) indeg[u] = 0; // @init
  for (const u of nodes) for (const v of graph[u]) indeg[v]++;
  const queue = nodes.filter((u) => indeg[u] === 0); // @seed
  const order = [];
  while (queue.length) {
    const u = queue.shift(); // @dequeue
    order.push(u);
    for (const v of graph[u]) {
      indeg[v]--; // @decrement
      if (indeg[v] === 0) queue.push(v); // @enqueue
    }
  }
  if (order.length < nodes.length) return null; // @cycle
  return order; // @done
}`,
  python: `
def topo_sort(graph):
    nodes = sorted(graph)
    indeg = {u: 0 for u in nodes}  # @init
    for u in nodes:
        for v in graph[u]:
            indeg[v] += 1
    queue = [u for u in nodes if indeg[u] == 0]  # @seed
    order = []
    while queue:
        u = queue.pop(0)  # @dequeue
        order.append(u)
        for v in graph[u]:
            indeg[v] -= 1  # @decrement
            if indeg[v] == 0:
                queue.append(v)  # @enqueue
    if len(order) < len(nodes):  # @cycle
        return None
    return order  # @done`,
});

export const KRUSKAL_LISTING = makeListing({
  pseudocode: `
procedure Kruskal(nodes, edges)
  each node starts in its own set                          // @init
  sort edges by weight (ties keep input order)             // @sort
  for each edge (u, v, w) in sorted order do
    ru ← find(u); rv ← find(v)                             // @consider
    if ru ≠ rv then                                        // @check
      union(ru, rv); add the edge to the tree              // @accept
    else
      skip the edge, it would close a cycle                // @reject
  return tree edges and total weight                       // @done`,
  javascript: `
function kruskal(nodes, edges) {
  const parent = {};
  for (const v of nodes) parent[v] = v; // @init
  const find = (x) => (parent[x] === x ? x : (parent[x] = find(parent[x])));
  const sorted = [...edges].sort((a, b) => a[2] - b[2]); // @sort
  const mst = [];
  let total = 0;
  for (const [u, v, w] of sorted) {
    const ru = find(u), rv = find(v); // @consider
    if (ru !== rv) { // @check
      parent[ru] = rv; // @accept
      mst.push([u, v, w]);
      total += w;
    } else {
      // skipping this edge avoids a cycle // @reject
    }
  }
  return { mst, total }; // @done
}`,
  python: `
def kruskal(nodes, edges):
    parent = {v: v for v in nodes}  # @init

    def find(x):
        if parent[x] != x:
            parent[x] = find(parent[x])
        return parent[x]

    ordered = sorted(edges, key=lambda e: e[2])  # @sort
    mst, total = [], 0
    for u, v, w in ordered:
        ru, rv = find(u), find(v)  # @consider
        if ru != rv:  # @check
            parent[ru] = rv  # @accept
            mst.append((u, v, w))
            total += w
        else:
            pass  # skipping this edge avoids a cycle  # @reject
    return mst, total  # @done`,
});
