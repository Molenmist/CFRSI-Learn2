import { Recorder } from "@/engine/visualization/recorder";
import type { Trace, Vars } from "@/engine/visualization/types";
import { InputError } from "./input";
import { parseOps } from "./ops";

export interface TNode { id: number; value: number; left: number | null; right: number | null; height: number }
export interface TreeState {
  nodes: TNode[];
  root: number | null;
  current: number | null;
  /** nodes compared on the way down */
  path: number[];
  visited: number[];
  found: number | null;
  created: number | null;
  /** node about to disappear */
  removed: number | null;
  rotated: number[];
  /** values emitted by the traversal in progress */
  output: number[];
  /** BFS queue (values) */
  queue: number[];
  /** heap only: the backing array */
  array: number[] | null;
  showHeight: boolean;
}
export interface TreeResult { preorder: number[]; inorder: number[]; outputs: number[][]; searches: boolean[] }
export type TreeTrace = Trace<TreeState, TreeResult>;
export type TreeKind = "bst" | "avl";

export const MAX_TREE_NODES = 15;
const BASE = { insert: 1, search: 1, inorder: 0, preorder: 0, postorder: 0, bfs: 0 };
const SPEC: Record<TreeKind, Record<string, number>> = { bst: { ...BASE, delete: 1 }, avl: BASE };
export const TREE_OPS_HELP: Record<TreeKind, string> = {
  bst: "insert 8, search 4, delete 8, inorder, preorder, postorder, bfs",
  avl: "insert 8, search 4, inorder, preorder, postorder, bfs",
};

class Tree {
  nodes = new Map<number, TNode>();
  root: number | null = null;
  private nextId = 1;
  get(id: number): TNode { return this.nodes.get(id)!; }
  make(value: number): TNode { const n: TNode = { id: this.nextId++, value, left: null, right: null, height: 1 }; this.nodes.set(n.id, n); return n; }
  h(id: number | null): number { return id === null ? 0 : this.get(id).height; }
  update(id: number) { const n = this.get(id); n.height = 1 + Math.max(this.h(n.left), this.h(n.right)); }
  bf(id: number): number { const n = this.get(id); return this.h(n.left) - this.h(n.right); }
  size() { return this.nodes.size; }
  inorder(id: number | null = this.root, out: number[] = []): number[] { if (id === null) return out; const n = this.get(id); this.inorder(n.left, out); out.push(n.value); this.inorder(n.right, out); return out; }
  preorder(id: number | null = this.root, out: number[] = []): number[] { if (id === null) return out; const n = this.get(id); out.push(n.value); this.preorder(n.left, out); this.preorder(n.right, out); return out; }
}

export function runTree(kind: TreeKind, opsText: string): TreeTrace {
  const ops = parseOps(opsText, SPEC[kind]);
  const avl = kind === "avl";
  const t = new Tree();
  const rec = new Recorder<TreeState>();
  const outputs: number[][] = [], searches: boolean[] = [];

  const snap = (anchor: string, message: string, vars: Vars, o: Partial<TreeState> = {}) => {
    const live = new Set<number>();
    const collect = (id: number | null) => { if (id === null) return; live.add(id); const n = t.get(id); collect(n.left); collect(n.right); };
    collect(t.root);
    rec.push(anchor, message, vars, {
      nodes: [...t.nodes.values()].filter((n) => live.has(n.id)).map((n) => ({ ...n })), root: t.root,
      current: null, path: [], visited: [], found: null, created: null, removed: null, rotated: [], output: [], queue: [], array: null, showHeight: avl, ...o,
    });
  };
  snap("init", "Start with an empty tree.", { root: null });

  // ───────── BST insert / search / delete ─────────
  const bstInsert = (v: number) => {
    if (t.root === null) { const n = t.make(v); t.root = n.id; rec.count("nodes"); snap("ins-root", `The tree is empty: ${v} becomes the root.`, { value: v }, { created: n.id }); return; }
    let cur = t.root; const path: number[] = [];
    for (;;) {
      const n = t.get(cur); rec.count("comparisons"); path.push(cur);
      const msg = v === n.value ? `${v} equals ${n.value}: already present.` : v < n.value ? `${v} < ${n.value}: go left.` : `${v} > ${n.value}: go right.`;
      snap("ins-compare", msg, { value: v, cur: n.value }, { current: cur, path: [...path] });
      if (v === n.value) { snap("ins-dup", "Duplicates are ignored, so the tree is unchanged.", { value: v }, { current: cur, path: [...path] }); return; }
      const dir = v < n.value ? "left" : "right";
      if (n[dir] === null) {
        const c = t.make(v); n[dir] = c.id; rec.count("nodes");
        snap(dir === "left" ? "ins-left" : "ins-right", `The ${dir} child is empty: place ${v} there.`, { value: v, parent: n.value }, { created: c.id, path: [...path] });
        return;
      }
      cur = n[dir]!;
    }
  };

  const search = (v: number) => {
    let cur = t.root; const path: number[] = [];
    while (cur !== null) {
      const n = t.get(cur); rec.count("comparisons"); path.push(cur);
      if (v === n.value) { snap("s-found", `${v} equals ${n.value}: found.`, { value: v, cur: n.value }, { current: cur, found: cur, path: [...path] }); searches.push(true); return; }
      snap("s-compare", `${v} ${v < n.value ? "<" : ">"} ${n.value}: go ${v < n.value ? "left" : "right"}.`, { value: v, cur: n.value }, { current: cur, path: [...path] });
      cur = v < n.value ? n.left : n.right;
    }
    snap("s-miss", `Fell off the tree: ${v} is not present.`, { value: v }, { path });
    searches.push(false);
  };

  const del = (id: number | null, v: number, path: number[]): number | null => {
    if (id === null) { snap("del-miss", `Reached an empty spot: ${v} is not in the tree.`, { value: v }, { path: [...path] }); return null; }
    const n = t.get(id); rec.count("comparisons");
    const here = [...path, id];
    snap("del-compare", v === n.value ? `${v} equals ${n.value}: this is the node to delete.` : `${v} ${v < n.value ? "<" : ">"} ${n.value}: go ${v < n.value ? "left" : "right"}.`, { value: v, cur: n.value }, { current: id, path: here });
    if (v < n.value) { n.left = del(n.left, v, here); return id; }
    if (v > n.value) { n.right = del(n.right, v, here); return id; }
    if (n.left === null && n.right === null) { snap("del-leaf", `${n.value} is a leaf: simply remove it.`, { value: n.value }, { current: id, removed: id, path: here }); t.nodes.delete(id); rec.count("nodes", -1); return null; }
    if (n.left === null || n.right === null) { const child = (n.left ?? n.right)!; snap("del-one", `${n.value} has one child: replace it with that child (${t.get(child).value}).`, { value: n.value, child: t.get(child).value }, { current: id, removed: id, path: here }); t.nodes.delete(id); rec.count("nodes", -1); return child; }
    let s = n.right; const walk = [...here];
    while (t.get(s).left !== null) { walk.push(s); s = t.get(s).left!; }
    snap("del-succ", `Two children: the in-order successor is the smallest value in the right subtree, ${t.get(s).value}.`, { value: n.value, successor: t.get(s).value }, { current: s, path: [...walk, s] });
    const sv = t.get(s).value; n.value = sv;
    snap("del-two", `Copy ${sv} into this node, then delete the original ${sv} from the right subtree.`, { value: sv }, { current: id, path: here });
    n.right = del(n.right, sv, here);
    return id;
  };

  // ───────── AVL insert ─────────
  const rotateRight = (yId: number): number => {
    const y = t.get(yId), xId = y.left!, x = t.get(xId);
    y.left = x.right; x.right = yId; t.update(yId); t.update(xId); rec.count("rotations");
    return xId;
  };
  const rotateLeft = (xId: number): number => {
    const x = t.get(xId), yId = x.right!, y = t.get(yId);
    x.right = y.left; y.left = xId; t.update(xId); t.update(yId); rec.count("rotations");
    return yId;
  };
  const avlInsert = (id: number | null, v: number, path: number[]): number => {
    if (id === null) { const n = t.make(v); rec.count("nodes"); return n.id; } // placed by the caller's frame
    const n = t.get(id); rec.count("comparisons"); const here = [...path, id];
    snap("avl-compare", v === n.value ? `${v} equals ${n.value}: already present.` : `${v} ${v < n.value ? "<" : ">"} ${n.value}: go ${v < n.value ? "left" : "right"}.`, { value: v, cur: n.value }, { current: id, path: here });
    if (v === n.value) { snap("avl-dup", "Duplicates are ignored.", { value: v }, { current: id, path: here }); return id; }
    const dir = v < n.value ? "left" : "right";
    if (n[dir] === null) {
      const c = t.make(v); rec.count("nodes"); n[dir] = c.id;
      snap("avl-place", `Empty ${dir} child: place ${v} there.`, { value: v, parent: n.value }, { created: c.id, path: here });
    } else n[dir] = avlInsert(n[dir], v, here);
    t.update(id); const b = t.bf(id);
    snap("avl-update", `Recompute height of ${n.value}: ${n.height}. Balance factor = left − right = ${b}.`, { node: n.value, height: n.height, balance: b }, { current: id, path: here });
    const lv = n.left === null ? null : t.get(n.left).value, rv = n.right === null ? null : t.get(n.right).value;
    if (b > 1 && lv !== null && v < lv) { snap("avl-ll", `Left-left case at ${n.value} (balance ${b}): rotate right.`, { node: n.value, balance: b }, { current: id, path: here }); const r = rotateRight(id); snap("rot-right", `Rotated right: ${t.get(r).value} is the new subtree root.`, { root: t.get(r).value }, { rotated: [r, id], current: r }); return r; }
    if (b < -1 && rv !== null && v > rv) { snap("avl-rr", `Right-right case at ${n.value} (balance ${b}): rotate left.`, { node: n.value, balance: b }, { current: id, path: here }); const r = rotateLeft(id); snap("rot-left", `Rotated left: ${t.get(r).value} is the new subtree root.`, { root: t.get(r).value }, { rotated: [r, id], current: r }); return r; }
    if (b > 1 && lv !== null && v > lv) {
      snap("avl-lr", `Left-right case at ${n.value} (balance ${b}): rotate the left child left, then rotate right.`, { node: n.value, balance: b }, { current: id, path: here });
      const l2 = rotateLeft(n.left!); n.left = l2; snap("rot-left", `Rotated the left child left.`, {}, { rotated: [l2], current: l2 });
      const r = rotateRight(id); snap("rot-right", `Rotated right: ${t.get(r).value} is the new subtree root.`, { root: t.get(r).value }, { rotated: [r, id], current: r }); return r;
    }
    if (b < -1 && rv !== null && v < rv) {
      snap("avl-rl", `Right-left case at ${n.value} (balance ${b}): rotate the right child right, then rotate left.`, { node: n.value, balance: b }, { current: id, path: here });
      const r2 = rotateRight(n.right!); n.right = r2; snap("rot-right", `Rotated the right child right.`, {}, { rotated: [r2], current: r2 });
      const r = rotateLeft(id); snap("rot-left", `Rotated left: ${t.get(r).value} is the new subtree root.`, { root: t.get(r).value }, { rotated: [r, id], current: r }); return r;
    }
    return id;
  };

  // ───────── traversals ─────────
  const traverse = (order: "in" | "pre" | "post") => {
    const out: number[] = [], seen: number[] = [];
    const visit = (id: number) => { const n = t.get(id); out.push(n.value); seen.push(id); snap(`${order}-visit`, `Visit ${n.value}.`, { visit: n.value, output: [...out] }, { current: id, visited: [...seen], output: [...out] }); };
    const go = (id: number | null, depth: number) => {
      if (id === null) return;
      const n = t.get(id);
      if (order === "pre") visit(id);
      if (n.left !== null) { snap(`${order}-left`, `At ${n.value}: go to the left child ${t.get(n.left).value}.`, { cur: n.value, depth }, { current: id, visited: [...seen], output: [...out] }); go(n.left, depth + 1); }
      if (order === "in") visit(id);
      if (n.right !== null) { snap(`${order}-right`, `At ${n.value}: go to the right child ${t.get(n.right).value}.`, { cur: n.value, depth }, { current: id, visited: [...seen], output: [...out] }); go(n.right, depth + 1); }
      if (order === "post") visit(id);
    };
    go(t.root, 0);
    outputs.push(out);
    snap(`${order}-done`, out.length ? `${order === "in" ? "In-order" : order === "pre" ? "Pre-order" : "Post-order"} result: ${out.join(", ")}.` : "The tree is empty: nothing to traverse.", { output: out }, { output: out, visited: seen });
  };
  const bfs = () => {
    const out: number[] = [], seen: number[] = []; const q: number[] = t.root === null ? [] : [t.root];
    snap("bfs-init", t.root === null ? "The tree is empty." : "Start with the root in the queue.", { queue: q.map((i) => t.get(i).value) }, { queue: q.map((i) => t.get(i).value) });
    while (q.length) {
      const id = q.shift()!, n = t.get(id);
      snap("bfs-dequeue", `Dequeue ${n.value}.`, { node: n.value, queue: q.map((i) => t.get(i).value) }, { current: id, visited: [...seen], output: [...out], queue: q.map((i) => t.get(i).value) });
      out.push(n.value); seen.push(id);
      snap("bfs-visit", `Visit ${n.value}.`, { visit: n.value }, { current: id, visited: [...seen], output: [...out], queue: q.map((i) => t.get(i).value) });
      for (const c of [n.left, n.right]) if (c !== null) q.push(c);
      if (n.left !== null || n.right !== null) snap("bfs-enqueue", `Enqueue the children of ${n.value}.`, { queue: q.map((i) => t.get(i).value) }, { current: id, visited: [...seen], output: [...out], queue: q.map((i) => t.get(i).value) });
    }
    outputs.push(out);
    snap("bfs-done", out.length ? `Level-order result: ${out.join(", ")}.` : "Nothing to traverse.", { output: out }, { output: out, visited: seen });
  };

  for (const { name, args } of ops) {
    const v = args[0];
    if (name === "insert") {
      if (t.size() >= MAX_TREE_NODES && !t.inorder().includes(v)) { snap("init", `The visualizer holds at most ${MAX_TREE_NODES} nodes, so ${v} was not inserted.`, { value: v }); continue; }
      if (avl && t.root === null) { const n = t.make(v); t.root = n.id; rec.count("nodes"); snap("avl-place", `The tree is empty: ${v} becomes the root.`, { value: v }, { created: n.id }); snap("avl-done", "Insert finished and the tree is balanced.", { root: v }); continue; }
      if (avl) { t.root = avlInsert(t.root, v, []); snap("avl-done", "Insert finished and the tree is balanced.", { root: t.root === null ? null : t.get(t.root).value }); } else bstInsert(v);
    } else if (name === "search") search(v);
    else if (name === "delete") { t.root = del(t.root, v, []); snap("del-done", "Delete finished; the search-tree order is intact.", {}); }
    else if (name === "inorder") traverse("in");
    else if (name === "preorder") traverse("pre");
    else if (name === "postorder") traverse("post");
    else bfs();
  }
  snap("done", ops.length ? "All operations finished." : "No operations to run.", { size: t.size() });
  return { algorithm: kind, frames: rec.frames, result: { preorder: t.preorder(), inorder: t.inorder(), outputs, searches } };
}

// ───────────────────────── max-heap ─────────────────────────
export type HeapTrace = Trace<TreeState, { array: number[]; extracted: (number | null)[] }>;
export const HEAP_OPS_HELP = "insert 7, insert 12, extract";
const HEAP_SPEC = { insert: 1, extract: 0 };
export const MAX_HEAP = 15;

export function runHeap(initial: readonly number[], opsText: string): HeapTrace {
  if (initial.length > MAX_HEAP) throw new InputError(`Start with at most ${MAX_HEAP} values.`);
  if (initial.some((n) => !Number.isFinite(n))) throw new InputError("Values must be finite numbers.");
  const ops = parseOps(opsText, HEAP_SPEC);
  const rec = new Recorder<TreeState>();
  const a: number[] = [];
  const extracted: (number | null)[] = [];
  const snap = (anchor: string, message: string, vars: Vars, o: { current?: number | null; path?: number[]; created?: number | null; removed?: number | null; rotated?: number[] } = {}) => {
    const nodes: TNode[] = a.map((value, i) => ({ id: i + 1, value, left: 2 * i + 1 < a.length ? 2 * i + 2 : null, right: 2 * i + 2 < a.length ? 2 * i + 3 : null, height: 1 }));
    rec.push(anchor, message, vars, { nodes, root: a.length ? 1 : null, current: null, path: [], visited: [], found: null, created: null, removed: null, rotated: [], output: [], queue: [], array: [...a], showHeight: false, ...o });
  };
  // build the starting heap by repeated insertion without frames
  for (const x of initial) { a.push(x); let i = a.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (a[p] >= a[i]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; } }
  snap("init", a.length ? `Start with a max-heap of ${a.length}. Every parent is ≥ its children.` : "Start with an empty heap.", { size: a.length });
  for (const { name, args } of ops) {
    if (name === "insert") {
      if (a.length >= MAX_HEAP) { snap("init", `The visualizer holds at most ${MAX_HEAP} values.`, { value: args[0] }); continue; }
      a.push(args[0]); let i = a.length - 1;
      snap("ins-place", `Add ${args[0]} at the end of the array (index ${i}).`, { value: args[0], i }, { current: i + 1, created: i + 1 });
      while (i > 0) {
        const p = (i - 1) >> 1; rec.count("comparisons");
        const stop = a[p] >= a[i];
        snap("up-compare", `Is parent ${a[p]} ≥ ${a[i]}? ${stop ? "Yes: heap property holds, stop." : "No: swap them."}`, { i, p, "a[i]": a[i], "a[p]": a[p] }, { current: i + 1, path: [p + 1, i + 1] });
        if (stop) break;
        [a[p], a[i]] = [a[i], a[p]]; rec.count("swaps");
        snap("up-swap", `Swap with the parent: ${a[p]} moves up.`, { i, p }, { current: p + 1, rotated: [p + 1, i + 1] });
        i = p;
      }
    } else {
      if (a.length === 0) { extracted.push(null); snap("ext-empty", "Underflow: the heap is empty, nothing to extract.", {}); continue; }
      const top = a[0]; extracted.push(top);
      snap("ext-top", `The maximum is the root: ${top}. Take it out.`, { top }, { current: 1, removed: 1 });
      const last = a.pop()!;
      if (a.length > 0) {
        a[0] = last; let i = 0;
        snap("ext-move", `Move the last value ${last} to the root.`, { last }, { current: 1 });
        for (;;) {
          let big = i; const l = 2 * i + 1, r = 2 * i + 2;
          snap("down-start", `Sift down ${a[i]} from index ${i}.`, { i, l: l < a.length ? l : null, r: r < a.length ? r : null }, { current: i + 1 });
          if (l < a.length) { rec.count("comparisons"); const g = a[l] > a[big]; snap("down-left", `Is left child ${a[l]} > ${a[big]}? ${g ? "Yes." : "No."}`, { i, l }, { current: i + 1, path: [l + 1, big + 1] }); if (g) big = l; }
          if (r < a.length) { rec.count("comparisons"); const g = a[r] > a[big]; snap("down-right", `Is right child ${a[r]} > ${a[big]}? ${g ? "Yes." : "No."}`, { i, r }, { current: i + 1, path: [r + 1, big + 1] }); if (g) big = r; }
          if (big === i) { snap("down-done", `${a[i]} is ≥ its children: the heap is restored.`, { i }, { current: i + 1 }); break; }
          [a[i], a[big]] = [a[big], a[i]]; rec.count("swaps");
          snap("down-swap", `Swap with the larger child ${a[i]}.`, { i, big }, { current: big + 1, rotated: [i + 1, big + 1] });
          i = big;
        }
      }
    }
  }
  snap("done", ops.length ? "All operations finished." : "No operations to run.", { size: a.length });
  return { algorithm: "heap", frames: rec.frames, result: { array: [...a], extracted } };
}
