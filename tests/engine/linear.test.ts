import { describe, expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import { MAX_CAPACITY, runLinkedList, runSlots, type OpResult, type SlotsKind } from "@/engine/execution/linear";
import { CIRCULAR_LISTING, LINKED_LIST_LISTING, QUEUE_LISTING, STACK_LISTING } from "@/engine/execution/linear.listings";
import { missingAnchors } from "@/engine/execution/listing";
import { InputError } from "@/engine/execution/input";
import { parseOps } from "@/engine/execution/ops";

const rnd = (seed: number) => () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
const LIST = { stack: STACK_LISTING, queue: QUEUE_LISTING, circular: CIRCULAR_LISTING };
const CLASS = { stack: "Stack", queue: "Queue", circular: "CircularQueue" };
const NAMES: Record<SlotsKind, string[]> = { stack: ["push", "pop", "peek"], queue: ["enqueue", "dequeue", "peek"], circular: ["enqueue", "dequeue", "peek"] };
const noDone = (a: string[]) => a.filter((x) => x !== "done");
const clean = { pseudocode: [], javascript: [], python: [] };

function randomOps(kind: SlotsKind, r: () => number, n = 25): string {
  return Array.from({ length: n }, () => { const name = NAMES[kind][Math.floor(r() * 3)]; return name === "push" || name === "enqueue" ? `${name} ${Math.floor(r() * 100)}` : name; }).join(", ");
}
function viaJS(kind: SlotsKind, cap: number, ops: string): OpResult[] {
  const C = new Function(`${LIST[kind].javascript.code}\nreturn ${CLASS[kind]};`)() as new (c: number) => Record<string, (x?: number) => number | undefined>;
  const o = new C(cap);
  return parseOps(ops, Object.fromEntries(NAMES[kind].map((n) => [n, n === "push" || n === "enqueue" ? 1 : 0]))).map(({ name, args }) => {
    const label = args.length ? `${name} ${args[0]}` : name;
    try { const v = o[name](args[0]); return { op: label, value: args.length ? null : (v as number), error: null }; }
    catch (e) { return { op: label, value: null, error: (e as Error).message as "overflow" | "underflow" }; }
  });
}

describe.each(["stack", "queue", "circular"] as SlotsKind[])("%s", (kind) => {
  it("the displayed JavaScript behaves exactly like the visualization on random sequences", () => {
    const r = rnd(11);
    for (let t = 0; t < 40; t++) {
      const cap = 1 + Math.floor(r() * 6), ops = randomOps(kind, r);
      expect(runSlots(kind, ops, cap).result).toEqual(viaJS(kind, cap, ops));
    }
  });
  it("every frame anchor exists in all three listings", () => {
    const r = rnd(5);
    for (let t = 0; t < 20; t++) {
      const tr = runSlots(kind, randomOps(kind, r), 3);
      expect(missingAnchors(LIST[kind], noDone(tr.frames.map((f) => f.anchor)))).toEqual(clean);
    }
  });
  it("reports overflow and underflow as frames, not crashes", () => {
    const [push, take] = kind === "stack" ? ["push", "pop"] : ["enqueue", "dequeue"];
    const under = runSlots(kind, `${take}, peek`, 2);
    expect(under.result.map((x) => x.error)).toEqual(["underflow", "underflow"]);
    expect(under.frames.some((f) => f.state.event === "underflow")).toBe(true);
    const over = runSlots(kind, `${push} 1, ${push} 2, ${push} 3`, 2);
    expect(over.result.map((x) => x.error)).toEqual([null, null, "overflow"]);
    expect(over.frames.at(-2)!.state.event).toBe("overflow");
    expect(over.frames.at(-1)!.stats.overflows).toBe(1);
  });
  it("handles empty script, validation errors and limits", () => {
    expect(runSlots(kind, "", 3).frames).toHaveLength(2);
    expect(() => runSlots(kind, "jump 3", 3)).toThrow(InputError);
    expect(() => runSlots(kind, `${NAMES[kind][0]}`, 3)).toThrow(InputError);
    expect(() => runSlots(kind, `${NAMES[kind][0]} abc`, 3)).toThrow(InputError);
    expect(() => runSlots(kind, "", 0)).toThrow(InputError);
    expect(() => runSlots(kind, "", MAX_CAPACITY + 1)).toThrow(InputError);
    expect(() => runSlots(kind, Array(41).fill(NAMES[kind][1]).join(","), 3)).toThrow(InputError);
    expect(() => runSlots(kind, "", 2.5)).toThrow(InputError);
  });
  it("accepts negative and decimal values", () => {
    const [push] = NAMES[kind];
    expect(runSlots(kind, `${push} -4, ${push} 2.5, peek`, 3).result.at(-1)!.value).toBe(kind === "stack" ? 2.5 : -4);
  });
});

describe("stack and queue semantics", () => {
  it("stack is last-in first-out and tracks top", () => {
    const t = runSlots("stack", "push 1, push 2, push 3, pop, pop", 5);
    expect(t.result.filter((x) => x.value !== null).map((x) => x.value)).toEqual([3, 2]);
    expect(t.frames.at(-1)!.state.pointers).toEqual({ top: 0 });
    expect(t.frames.at(-1)!.state.size).toBe(1);
  });
  it("queue is first-in first-out and shows front/rear", () => {
    const t = runSlots("queue", "enqueue 1, enqueue 2, enqueue 3, dequeue", 5);
    expect(t.result.at(-1)!.value).toBe(1);
    expect(t.frames.at(-1)!.state.pointers).toEqual({ front: 1, rear: 2 });
  });
  it("a plain queue overflows with free slots at the front; the circular queue reuses them", () => {
    const script = "enqueue 1, enqueue 2, enqueue 3, dequeue, dequeue, enqueue 4";
    const plain = runSlots("queue", script, 3);
    expect(plain.result.at(-1)!.error).toBe("overflow");
    expect(plain.frames.find((f) => f.anchor === "overflow")!.message).toContain("circular queue");
    const circ = runSlots("circular", script, 3);
    expect(circ.result.at(-1)!.error).toBeNull();
    expect(circ.frames.at(-1)!.state.slots).toEqual([4, null, 3]);
    expect(circ.frames.at(-1)!.state.pointers).toEqual({ front: 2, rear: 0 });
  });
});

// ───────────── linked list ─────────────
type ListOp = { name: string; args: number[] };
function model(init: number[], ops: ListOp[]): number[] {
  const a = [...init];
  for (const { name, args } of ops) {
    if (name === "insertHead") a.unshift(args[0]);
    else if (name === "insertTail") a.push(args[0]);
    else if (name === "insertAt") { if (Number.isInteger(args[0]) && args[0] >= 0 && args[0] <= a.length) a.splice(args[0], 0, args[1]); }
    else if (name === "delete") { const i = a.indexOf(args[0]); if (i >= 0) a.splice(i, 1); }
    else if (name === "reverse") a.reverse();
  }
  return a;
}
const text = (ops: ListOp[]) => ops.map((o) => [o.name, ...o.args].join(" ")).join(", ");
function randomListOps(r: () => number, n = 14): ListOp[] {
  return Array.from({ length: n }, () => {
    const k = Math.floor(r() * 6), v = Math.floor(r() * 6);
    return [{ name: "insertHead", args: [v] }, { name: "insertTail", args: [v] }, { name: "insertAt", args: [Math.floor(r() * 7) - 1, v] }, { name: "delete", args: [v] }, { name: "search", args: [v] }, { name: "reverse", args: [] }][k];
  });
}
function listViaJS(init: number[], ops: ListOp[]): number[] {
  const L = new Function(`${LINKED_LIST_LISTING.javascript.code}\nreturn LinkedList;`)() as new () => Record<string, (...a: number[]) => unknown> & { head: { value: number; next: unknown } | null };
  const l = new L();
  for (const v of init) l.insertTail(v);
  for (const { name, args } of ops) l[name](...args);
  const out: number[] = []; for (let c = l.head as { value: number; next: typeof c } | null; c; c = c.next) out.push(c.value);
  return out;
}

describe("singly linked list", () => {
  it("matches an array model AND the displayed JavaScript on random operation sequences", () => {
    const r = rnd(99);
    for (let t = 0; t < 60; t++) {
      const init = Array.from({ length: Math.floor(r() * 4) }, () => Math.floor(r() * 6));
      const ops = randomListOps(r);
      const tr = runLinkedList(init, text(ops));
      expect(tr.result).toEqual(model(init, ops));
      expect(tr.result).toEqual(listViaJS(init, ops));
    }
  });
  it("every frame anchor exists in all three listings", () => {
    const r = rnd(3);
    for (let t = 0; t < 30; t++) {
      const tr = runLinkedList([1, 2, 3], text(randomListOps(r)));
      expect(missingAnchors(LINKED_LIST_LISTING, noDone(tr.frames.map((f) => f.anchor)))).toEqual(clean);
    }
  });
  it("covers insert, delete, search and reverse with the expected pointer frames", () => {
    const tr = runLinkedList([1, 2, 3], "insertHead 0, insertTail 4, insertAt 2 9, delete 3, reverse");
    expect(tr.result).toEqual([4, 2, 9, 1, 0]);
    const a = tr.frames.map((f) => f.anchor);
    for (const k of ["ih-link", "ih-head", "it-traverse", "it-link", "ia-link-new", "ia-link-prev", "del-compare", "del-unlink", "rev-flip", "rev-done"]) expect(a).toContain(k);
    expect(tr.frames.at(-1)!.stats.pointerChanges).toBeGreaterThan(5);
  });
  it("reversal frames flip one link at a time and keep every node", () => {
    const tr = runLinkedList([1, 2, 3, 4], "reverse");
    const flips = tr.frames.filter((f) => f.anchor === "rev-flip");
    expect(flips).toHaveLength(4);
    for (const f of tr.frames) expect(f.state.nodes).toHaveLength(4);
    expect(tr.frames.find((f) => f.anchor === "rev-done")!.state.nodes.map((n) => n.value)).toEqual([4, 3, 2, 1]);
  });
  it("reports head and tail", () => {
    const f = runLinkedList([5, 6, 7], "").frames[0].state;
    expect([f.nodes.find((n) => n.id === f.head)!.value, f.nodes.find((n) => n.id === f.tail)!.value]).toEqual([5, 7]);
    const e = runLinkedList([], "").frames[0].state; expect([e.head, e.tail]).toEqual([null, null]);
  });
  it("handles empty lists, invalid indexes, duplicates and missing values without crashing", () => {
    expect(runLinkedList([], "reverse, delete 3, search 3").result).toEqual([]);
    const bad = runLinkedList([1], "insertAt 5 9, insertAt -1 9, insertAt 1.5 9");
    expect(bad.result).toEqual([1]); expect(bad.frames.filter((f) => f.anchor === "ia-invalid")).toHaveLength(3);
    expect(runLinkedList([2, 2, 2], "delete 2").result).toEqual([2, 2]);
    expect(runLinkedList([1, 2], "delete 9").frames.some((f) => f.anchor === "del-miss")).toBe(true);
    expect(runLinkedList([], "insertTail -3, insertHead 0.5").result).toEqual([0.5, -3]);
  });
  it("validates input", () => {
    expect(() => runLinkedList([1], "fly 1")).toThrow(InputError);
    expect(() => runLinkedList([1], "insertAt 1")).toThrow(InputError);
    expect(() => runLinkedList(Array(13).fill(1), "")).toThrow(InputError);
    expect(() => runLinkedList([NaN], "")).toThrow(InputError);
  });
});

const hasPy = spawnSync("python3", ["--version"]).status === 0;
describe.skipIf(!hasPy)("displayed Python for linear structures", () => {
  const py = (code: string, body: string) => JSON.parse(spawnSync("python3", ["-c", `import json\n${code}\n${body}`], { encoding: "utf8" }).stdout);
  it("linked list", () => {
    const out = py(LINKED_LIST_LISTING.python.code, `l = LinkedList()\nfor v in [1,2,3]: l.insert_tail(v)\nl.insert_head(0); l.insert_at(2, 9); l.delete(3); l.reverse()\nr=[]; c=l.head\nwhile c: r.append(c.value); c=c.next\nprint(json.dumps([r, l.search(9), l.search(42), l.insert_at(9, 1)]))`);
    expect(out).toEqual([[2, 9, 1, 0], true, false, false]);
    expect(runLinkedList([1, 2, 3], "insertHead 0, insertAt 2 9, delete 3, reverse").result).toEqual(out[0]);
  });
  it.each([["stack", STACK_LISTING, "Stack", "push", "pop"], ["queue", QUEUE_LISTING, "Queue", "enqueue", "dequeue"], ["circular", CIRCULAR_LISTING, "CircularQueue", "enqueue", "dequeue"]] as const)("%s", (kind, l, cls, add, take) => {
    const out = py(l.python.code, `s = ${cls}(2)\ns.${add}(1); s.${add}(2)\ntry:\n    s.${add}(3)\nexcept Exception as e:\n    err = str(e)\nprint(json.dumps([err, s.${take}(), s.peek()]))`);
    const r = runSlots(kind, `${add} 1, ${add} 2, ${add} 3, ${take}, peek`, 2).result;
    expect(out).toEqual([r[2].error, r[3].value, r[4].value]);
  });
});
