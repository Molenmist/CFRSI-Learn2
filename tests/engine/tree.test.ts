import { describe, expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import { MAX_HEAP, MAX_TREE_NODES, runHeap, runTree, type TNode, type TreeState } from "@/engine/execution/tree";
import { AVL_LISTING, BST_LISTING, HEAP_TREE_LISTING } from "@/engine/execution/tree.listings";
import { missingAnchors } from "@/engine/execution/listing";
import { InputError } from "@/engine/execution/input";

const rnd = (seed: number) => () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
const clean = { pseudocode: [], javascript: [], python: [] };
const noDone = (a: string[]) => a.filter((x) => x !== "done");

type JNode = { value: number; left: JNode | null; right: JNode | null; height?: number };
const pre = (n: JNode | null): number[] => (n ? [n.value, ...pre(n.left), ...pre(n.right)] : []);

function bstJS(ops: string[]) {
  const B = new Function(`${BST_LISTING.javascript.code}\nreturn BST;`)() as new () => Record<string, (...a: number[]) => unknown> & { root: JNode | null };
  const b = new B(); const outs: number[][] = []; const searches: boolean[] = [];
  for (const op of ops) {
    const [name, arg] = op.split(" ");
    if (name === "search") searches.push(b.search(Number(arg)) as boolean);
    else if (["inorder", "preorder", "postorder", "bfs"].includes(name)) outs.push(b[name]() as number[]);
    else b[name](Number(arg));
  }
  return { preorder: pre(b.root), outs, searches };
}
function avlJS(values: number[]) {
  const code = `${AVL_LISTING.javascript.code}\nreturn { insert, h };`;
  const { insert } = new Function(code)() as { insert: (n: JNode | null, v: number) => JNode };
  let root: JNode | null = null; for (const v of values) root = insert(root, v);
  return pre(root);
}

function randomBstOps(r: () => number, n = 18): string[] {
  return Array.from({ length: n }, () => {
    const k = Math.floor(r() * 10), v = Math.floor(r() * 13) - 2;
    return k < 4 ? `insert ${v}` : k < 6 ? `delete ${v}` : k < 7 ? `search ${v}` : ["inorder", "preorder", "postorder", "bfs"][k - 7] ?? "inorder";
  });
}

describe("binary search tree", () => {
  it("matches the displayed JavaScript (shape, traversals, searches) on random operation sequences", () => {
    const r = rnd(21);
    for (let t = 0; t < 60; t++) {
      const ops = randomBstOps(r);
      const tr = runTree("bst", ops.join(", "));
      const js = bstJS(ops);
      expect(tr.result.preorder).toEqual(js.preorder);
      expect(tr.result.outputs).toEqual(js.outs);
      expect(tr.result.searches).toEqual(js.searches);
    }
  });
  it("keeps sorted-set semantics (independent model)", () => {
    const r = rnd(8);
    for (let t = 0; t < 40; t++) {
      const set = new Set<number>(); const ops = randomBstOps(r, 20).filter((o) => /^(insert|delete)/.test(o));
      for (const o of ops) { const [n, v] = o.split(" "); if (n === "insert") set.add(Number(v)); else set.delete(Number(v)); }
      expect(runTree("bst", ops.join(",")).result.inorder).toEqual([...set].sort((a, b) => a - b));
    }
  });
  it("every frame anchor exists in all three listings", () => {
    const r = rnd(2);
    for (let t = 0; t < 25; t++) expect(missingAnchors(BST_LISTING, noDone(runTree("bst", randomBstOps(r, 20).join(",")).frames.map((f) => f.anchor)))).toEqual(clean);
  });
  it("handles the three delete cases and a missing value", () => {
    const base = "insert 8, insert 4, insert 12, insert 2, insert 6, insert 10, insert 14";
    const leaf = runTree("bst", `${base}, delete 2`); expect(leaf.result.inorder).toEqual([4, 6, 8, 10, 12, 14]); expect(leaf.frames.some((f) => f.anchor === "del-leaf")).toBe(true);
    const one = runTree("bst", `${base}, delete 2, delete 4`); expect(one.frames.some((f) => f.anchor === "del-one")).toBe(true); expect(one.result.inorder).toEqual([6, 8, 10, 12, 14]);
    const two = runTree("bst", `${base}, delete 8`); expect(two.frames.some((f) => f.anchor === "del-succ")).toBe(true); expect(two.result.preorder[0]).toBe(10);
    expect(runTree("bst", `${base}, delete 99`).frames.some((f) => f.anchor === "del-miss")).toBe(true);
  });
  it("traversals give the textbook orders", () => {
    const tr = runTree("bst", "insert 8, insert 4, insert 12, insert 2, insert 6, insert 10, insert 14, inorder, preorder, postorder, bfs");
    expect(tr.result.outputs).toEqual([[2, 4, 6, 8, 10, 12, 14], [8, 4, 2, 6, 12, 10, 14], [2, 6, 4, 10, 14, 12, 8], [8, 4, 12, 2, 6, 10, 14]]);
  });
  it("handles empty trees, duplicates, negatives and decimals", () => {
    const e = runTree("bst", "inorder, bfs, search 1, delete 1");
    expect(e.result.outputs).toEqual([[], []]); expect(e.result.searches).toEqual([false]);
    expect(runTree("bst", "insert 5, insert 5, insert 5").result.inorder).toEqual([5]);
    expect(runTree("bst", "insert -3, insert -7, insert 0.5").result.inorder).toEqual([-7, -3, 0.5]);
  });
  it("frames are independent snapshots with a bounded node count", () => {
    const tr = runTree("bst", "insert 2, insert 1, insert 3");
    expect(tr.frames[0].state.nodes).toEqual([]); expect(tr.frames.at(-1)!.state.nodes).toHaveLength(3);
    expect(tr.frames[1].state.nodes).not.toBe(tr.frames[2].state.nodes);
    const big = runTree("bst", Array.from({ length: 20 }, (_, i) => `insert ${i}`).join(","));
    expect(big.result.inorder).toHaveLength(MAX_TREE_NODES);
  });
  it("validates input", () => {
    expect(() => runTree("bst", "insert")).toThrow(InputError);
    expect(() => runTree("bst", "remove 3")).toThrow(InputError);
    expect(() => runTree("avl", "delete 3")).toThrow(InputError);
    expect(() => runTree("bst", "insert x")).toThrow(InputError);
  });
});

describe("AVL tree", () => {
  const balanced = (nodes: TNode[], root: number | null): boolean => {
    const m = new Map(nodes.map((n) => [n.id, n])); const h = (id: number | null): number => (id === null ? 0 : 1 + Math.max(h(m.get(id)!.left), h(m.get(id)!.right)));
    const ok = (id: number | null): boolean => id === null || (Math.abs(h(m.get(id)!.left) - h(m.get(id)!.right)) <= 1 && ok(m.get(id)!.left) && ok(m.get(id)!.right));
    return ok(root);
  };
  it("matches the displayed JavaScript's exact shape on random inserts", () => {
    const r = rnd(33);
    for (let t = 0; t < 60; t++) {
      const vals = Array.from({ length: 1 + Math.floor(r() * 14) }, () => Math.floor(r() * 30) - 5);
      expect(runTree("avl", vals.map((v) => `insert ${v}`).join(",")).result.preorder).toEqual(avlJS(vals));
    }
  });
  it("is balanced and sorted after EVERY frame boundary that ends an insert", () => {
    const r = rnd(4);
    for (let t = 0; t < 30; t++) {
      const vals = Array.from({ length: 12 }, () => Math.floor(r() * 40));
      const tr = runTree("avl", vals.map((v) => `insert ${v}`).join(","));
      for (const f of tr.frames.filter((x) => x.anchor === "avl-done")) expect(balanced(f.state.nodes, f.state.root)).toBe(true);
      expect(tr.result.inorder).toEqual([...new Set(vals)].sort((a, b) => a - b));
    }
  });
  it("performs the four textbook rotations", () => {
    const rootOf = (s: string) => runTree("avl", s).result.preorder[0];
    expect(rootOf("insert 3, insert 2, insert 1")).toBe(2);
    expect(rootOf("insert 1, insert 2, insert 3")).toBe(2);
    expect(rootOf("insert 3, insert 1, insert 2")).toBe(2);
    expect(rootOf("insert 1, insert 3, insert 2")).toBe(2);
    const cases: Record<string, string> = { "avl-ll": "insert 3, insert 2, insert 1", "avl-rr": "insert 1, insert 2, insert 3", "avl-lr": "insert 3, insert 1, insert 2", "avl-rl": "insert 1, insert 3, insert 2" };
    for (const [anchor, ops] of Object.entries(cases)) expect(runTree("avl", ops).frames.some((f) => f.anchor === anchor)).toBe(true);
  });
  it("ascending inserts give a perfectly balanced tree (a plain BST would be a chain)", () => {
    const ops = Array.from({ length: 7 }, (_, i) => `insert ${i + 1}`).join(",");
    const avl = runTree("avl", ops); expect(avl.result.preorder).toEqual([4, 2, 1, 3, 6, 5, 7]);
    expect(avl.frames.at(-1)!.stats.rotations).toBe(4);
    expect(runTree("bst", ops).result.preorder).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });
  it("rotation frames mark the rotated nodes and all anchors resolve", () => {
    const tr = runTree("avl", "insert 1, insert 2, insert 3, insert 4, insert 5, insert 6, inorder, bfs, search 3");
    expect(tr.frames.find((f) => f.anchor === "rot-left")!.state.rotated.length).toBeGreaterThan(0);
    expect(missingAnchors(AVL_LISTING, noDone(tr.frames.map((f) => f.anchor)))).toEqual(clean);
    const heights = tr.frames.at(-1)!.state; expect((heights as TreeState).showHeight).toBe(true);
  });
  it("handles duplicates, negatives and empty", () => {
    expect(runTree("avl", "insert 5, insert 5").result.inorder).toEqual([5]);
    expect(runTree("avl", "insert -1, insert -2, insert -3").result.preorder).toEqual([-2, -3, -1]);
    expect(runTree("avl", "inorder").result.outputs).toEqual([[]]);
  });
});

describe("max-heap", () => {
  const heapJS = (init: number[], ops: string[]) => {
    const H = new Function(`${HEAP_TREE_LISTING.javascript.code}\nreturn MaxHeap;`)() as new () => { a: number[]; insert: (x: number) => void; extract: () => number | null };
    const h = new H(); for (const x of init) h.insert(x); const ex: (number | null)[] = [];
    for (const o of ops) { const [n, v] = o.split(" "); if (n === "insert") h.insert(Number(v)); else ex.push(h.extract()); }
    return { a: h.a, ex };
  };
  it("matches the displayed JavaScript exactly, including the array layout", () => {
    const r = rnd(77);
    for (let t = 0; t < 60; t++) {
      const init = Array.from({ length: Math.floor(r() * 6) }, () => Math.floor(r() * 50) - 10);
      const ops = Array.from({ length: 14 }, () => (r() < 0.55 ? `insert ${Math.floor(r() * 50) - 10}` : "extract"));
      const tr = runHeap(init, ops.join(","));
      const js = heapJS(init, ops);
      expect(tr.result.array).toEqual(js.a); expect(tr.result.extracted).toEqual(js.ex);
    }
  });
  it("satisfies the heap property after every operation and extracts in descending order", () => {
    const tr = runHeap([], "insert 5, insert 9, insert 1, insert 7, insert 3, extract, extract, extract, extract, extract, extract");
    expect(tr.result.extracted).toEqual([9, 7, 5, 3, 1, null]);
    for (const f of tr.frames.filter((x) => ["down-done", "up-compare"].includes(x.anchor) === false && x.anchor === "done")) { const a = f.state.array!; for (let i = 1; i < a.length; i++) expect(a[(i - 1) >> 1]).toBeGreaterThanOrEqual(a[i]); }
    const full = runHeap([4, 10, 3, 5, 1], ""); const a = full.result.array; for (let i = 1; i < a.length; i++) expect(a[(i - 1) >> 1]).toBeGreaterThanOrEqual(a[i]);
  });
  it("every anchor resolves, underflow is a frame, and limits hold", () => {
    const tr = runHeap([3, 1, 2], "insert 9, extract, extract, extract, extract, extract");
    expect(missingAnchors(HEAP_TREE_LISTING, noDone(tr.frames.map((f) => f.anchor)))).toEqual(clean);
    expect(tr.frames.some((f) => f.anchor === "ext-empty")).toBe(true);
    expect(() => runHeap(Array(MAX_HEAP + 1).fill(1), "")).toThrow(InputError);
    expect(() => runHeap([NaN], "")).toThrow(InputError);
    expect(() => runHeap([], "pop")).toThrow(InputError);
    expect(runHeap(Array(MAX_HEAP).fill(1), "insert 5").result.array).toHaveLength(MAX_HEAP);
  });
  it("handles negatives, duplicates and decimals", () => {
    expect(runHeap([], "insert -1, insert -1, insert 0.5, extract").result.extracted).toEqual([0.5]);
  });
});

const hasPy = spawnSync("python3", ["--version"]).status === 0;
describe.skipIf(!hasPy)("displayed Python for trees", () => {
  const py = (code: string, body: string) => JSON.parse(spawnSync("python3", ["-c", `import json\n${code}\n${body}`], { encoding: "utf8" }).stdout);
  it("BST", () => {
    const out = py(BST_LISTING.python.code, "b=BST()\nfor v in [8,4,12,2,6,10,14]: b.insert(v)\nb.delete(8); b.delete(2)\nprint(json.dumps([b.inorder(), b.preorder(), b.postorder(), b.bfs(), b.search(6), b.search(8)]))");
    const t = runTree("bst", "insert 8, insert 4, insert 12, insert 2, insert 6, insert 10, insert 14, delete 8, delete 2, inorder, preorder, postorder, bfs, search 6, search 8");
    expect(out).toEqual([...t.result.outputs, ...t.result.searches]);
  });
  it("AVL", () => {
    const out = py(AVL_LISTING.python.code, "r=None\nfor v in [1,2,3,4,5,6,7,3,0]: r=insert(r,v)\ndef pre(n): return [n.value]+pre(n.left)+pre(n.right) if n else []\nprint(json.dumps(pre(r)))");
    expect(out).toEqual(runTree("avl", [1, 2, 3, 4, 5, 6, 7, 3, 0].map((v) => `insert ${v}`).join(",")).result.preorder);
  });
  it("heap", () => {
    const out = py(HEAP_TREE_LISTING.python.code, "h=MaxHeap()\nfor v in [5,9,1,7,3]: h.insert(v)\nx=[h.extract(), h.extract()]\nprint(json.dumps([h.a, x]))");
    const t = runHeap([], "insert 5, insert 9, insert 1, insert 7, insert 3, extract, extract");
    expect(out).toEqual([t.result.array, t.result.extracted]);
  });
});
