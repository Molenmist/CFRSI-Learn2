import { getAlgorithmLesson, type TestCase } from "./algorithms";

export interface Outcome { ok: boolean; got: string; want: string }

/** Runs the lesson's engine on fixed cases and compares with an independently written expectation. */
export function checkTestCase(slug: string, c: TestCase): Outcome {
  const lesson = getAlgorithmLesson(slug)!;
  const numbers = lesson.needsSorted ? [...c.input].sort((a, b) => a - b) : c.input;
  const run = lesson.run({ numbers, target: c.target ?? 0, ops: c.ops ?? "", capacity: c.capacity ?? 0, graph: c.graph ?? "", start: c.start ?? "", text: c.text ?? "" });
  switch (run.kind) {
    case "sort": { const want = [...c.input].sort((a, b) => a - b); const got = run.trace.result; return { ok: JSON.stringify(got) === JSON.stringify(want), got: `[${got.join(", ")}]`, want: `[${want.join(", ")}]` }; }
    case "search": {
      const got = run.trace.result, has = numbers.includes(c.target!);
      const ok = lesson.slug === "linear-search" ? got === numbers.indexOf(c.target!) : has ? numbers[got] === c.target : got === -1;
      return { ok, got: String(got), want: has ? "an index of the target" : "-1" };
    }
    case "slots": { const got = run.trace.result.map((r) => r.error ?? (r.value !== null ? String(r.value) : "ok")).join(" "); return { ok: got === c.expect, got: got || "(nothing)", want: c.expect || "(nothing)" }; }
    case "tree": { const out = run.trace.result.outputs; const arr = out.length ? out[out.length - 1] : run.trace.result.inorder; const got = `[${arr.join(", ")}]`; return { ok: got === c.expect, got, want: c.expect ?? "" }; }
    case "graph": {
      const t = run.trace; const d = (o: Record<string, number | null>) => Object.entries(o).map(([k, v]) => `${k}=${v === null ? "∞" : v}`).join(" ");
      let got = "";
      switch (t.algorithm) {
        case "bfs": case "dfs": got = (t.result as { order: string[] }).order.join(" "); break;
        case "dijkstra": got = d((t.result as { dist: Record<string, number | null> }).dist); break;
        case "bellman-ford": { const r = t.result as { negativeCycle: boolean; dist: Record<string, number | null> }; got = r.negativeCycle ? "negative cycle" : d(r.dist); break; }
        case "topo": { const o = (t.result as { order: string[] | null }).order; got = o ? o.join(" ") : "cycle"; break; }
        case "kruskal": { const r = t.result as { total: number; components: number }; got = `total ${r.total}${r.components > 1 ? ` (${r.components} components)` : ""}`; break; }
      }
      return { ok: got === c.expect, got, want: c.expect ?? "" };
    }
    case "array": {
      const t = run.trace; let got = "";
      switch (t.algorithm) {
        case "array-ops": got = `[${(t.result as number[]).join(", ")}]`; break;
        case "two-pointers": { const r = t.result as [number, number] | null; got = r ? `indexes ${r[0]} and ${r[1]}` : "none"; break; }
        case "sliding-window": { const r = t.result as { best: number; start: number }; got = `best ${r.best} at ${r.start}`; break; }
        case "greedy-coins": { const r = t.result as { picks: number[] | null; greedyCount: number | null; optimalCount: number | null }; got = r.picks ? `${r.picks.join(" + ") || "none"} (greedy ${r.greedyCount}, optimal ${r.optimalCount})` : "cannot make it"; break; }
        case "string-reverse": got = (t.result as { text: string }).text; break;
        case "palindrome": got = (t.result as { palindrome: boolean | null }).palindrome ? "yes" : "no"; break;
      }
      return { ok: got === c.expect, got, want: c.expect ?? "" };
    }
    case "heap": { const got = `[${run.trace.result.array.join(", ")}]`; return { ok: got === c.expect, got, want: c.expect ?? "" }; }
    case "list": { const got = `[${run.trace.result.join(", ")}]`; return { ok: got === c.expect, got, want: c.expect ?? "" }; }
  }
}
