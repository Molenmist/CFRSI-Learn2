import { Recorder } from "@/engine/visualization/recorder";
import type { Trace, Vars } from "@/engine/visualization/types";
import { InputError } from "./input";
import { parseOps, type Op } from "./ops";

export type SlotsKind = "stack" | "queue" | "circular";
export type Event = "ok" | "overflow" | "underflow";
export interface SlotsState {
  kind: SlotsKind;
  slots: (number | null)[];
  capacity: number;
  size: number;
  /** pointer label -> slot index (top | front, rear) */
  pointers: Record<string, number>;
  focus: number | null;
  event: Event;
  /** values returned so far by pop/dequeue/peek */
  outputs: number[];
}
export interface OpResult { op: string; value: number | null; error: "overflow" | "underflow" | null }
export type SlotsTrace = Trace<SlotsState, OpResult[]>;

export const MAX_CAPACITY = 12;
const SPEC: Record<SlotsKind, Record<string, number>> = {
  stack: { push: 1, pop: 0, peek: 0 },
  queue: { enqueue: 1, dequeue: 0, peek: 0 },
  circular: { enqueue: 1, dequeue: 0, peek: 0 },
};
export const OPS_HELP: Record<SlotsKind, string> = { stack: "push 5, pop, peek", queue: "enqueue 5, dequeue, peek", circular: "enqueue 5, dequeue, peek" };

function checkCapacity(c: number) {
  if (!Number.isInteger(c) || c < 1 || c > MAX_CAPACITY) throw new InputError(`Capacity must be a whole number from 1 to ${MAX_CAPACITY}.`);
}

export function runSlots(kind: SlotsKind, opsText: string, capacity: number): SlotsTrace {
  checkCapacity(capacity);
  const ops: Op[] = parseOps(opsText, SPEC[kind]);
  const rec = new Recorder<SlotsState>();
  const slots: (number | null)[] = Array(capacity).fill(null);
  const results: OpResult[] = [];
  const outputs: number[] = [];
  let size = 0, front = 0, rear = -1; // stack uses size only
  const pointers = (): Record<string, number> => {
    if (kind === "stack") return size ? { top: size - 1 } : {};
    if (size === 0) return { front };
    return { front, rear: kind === "circular" ? (front + size - 1) % capacity : rear };
  };
  const push = (anchor: string, msg: string, vars: Vars, focus: number | null = null, event: Event = "ok") =>
    rec.push(anchor, msg, vars, { kind, slots: [...slots], capacity, size, pointers: pointers(), focus, event, outputs: [...outputs] });
  const ptrVars = (): Vars => (kind === "stack" ? { top: size - 1, size } : kind === "queue" ? { front, rear, size } : { front, size, rear: size ? (front + size - 1) % capacity : -1 });

  push("init", `Empty ${kind === "circular" ? "circular queue" : kind} with room for ${capacity}.`, { capacity, ...ptrVars() });
  for (const { name, args } of ops) {
    const x = args[0];
    if (name === "push") {
      push("push-check", `push(${x}): is the stack full? ${size === capacity ? "Yes." : "No."}`, { x, ...ptrVars() });
      if (size === capacity) { rec.count("overflows"); push("overflow", `Overflow: all ${capacity} slots are used, so ${x} cannot be pushed.`, { x, ...ptrVars() }, null, "overflow"); results.push({ op: `push ${x}`, value: null, error: "overflow" }); continue; }
      slots[size] = x; size++; rec.count("pushes");
      push("push", `Place ${x} on top (index ${size - 1}).`, { x, ...ptrVars() }, size - 1);
      results.push({ op: `push ${x}`, value: null, error: null });
    } else if (name === "pop") {
      push("pop-check", `pop(): is the stack empty? ${size === 0 ? "Yes." : "No."}`, ptrVars());
      if (size === 0) { rec.count("underflows"); push("underflow", "Underflow: the stack is empty, there is nothing to pop.", ptrVars(), null, "underflow"); results.push({ op: "pop", value: null, error: "underflow" }); continue; }
      const v = slots[size - 1] as number; slots[size - 1] = null; size--; outputs.push(v); rec.count("pops");
      push("pop", `Remove and return ${v} from the top.`, { returned: v, ...ptrVars() }, size);
      results.push({ op: "pop", value: v, error: null });
    } else if (name === "enqueue") {
      push("enqueue-check", `enqueue(${x}): is the queue full? ${(kind === "queue" ? rear === capacity - 1 : size === capacity) ? "Yes." : "No."}`, { x, ...ptrVars() });
      const full = kind === "queue" ? rear === capacity - 1 : size === capacity;
      if (full) {
        rec.count("overflows");
        const wasted = kind === "queue" && front > 0 ? ` ${front} slot${front === 1 ? " is" : "s are"} free at the front but cannot be reused. A circular queue fixes this.` : "";
        push("overflow", `Overflow: no room at the rear for ${x}.${wasted}`, { x, ...ptrVars() }, null, "overflow");
        results.push({ op: `enqueue ${x}`, value: null, error: "overflow" }); continue;
      }
      const at = kind === "queue" ? rear + 1 : (front + size) % capacity;
      slots[at] = x; size++; if (kind === "queue") rear = at; rec.count("enqueues");
      push("enqueue", `Store ${x} at the rear (index ${at}).`, { x, ...ptrVars() }, at);
      results.push({ op: `enqueue ${x}`, value: null, error: null });
    } else if (name === "dequeue") {
      push("dequeue-check", `dequeue(): is the queue empty? ${size === 0 ? "Yes." : "No."}`, ptrVars());
      if (size === 0) { rec.count("underflows"); push("underflow", "Underflow: the queue is empty, there is nothing to dequeue.", ptrVars(), null, "underflow"); results.push({ op: "dequeue", value: null, error: "underflow" }); continue; }
      const v = slots[front] as number; slots[front] = null; outputs.push(v); rec.count("dequeues");
      const old = front; front = kind === "circular" ? (front + 1) % capacity : front + 1; size--;
      if (kind === "queue" && size === 0) { /* front passes rear; indices stay so the waste is visible */ }
      push("dequeue", `Remove and return ${v} from the front (index ${old}).`, { returned: v, ...ptrVars() }, old);
      results.push({ op: "dequeue", value: v, error: null });
    } else { // peek
      const empty = size === 0;
      push("peek-check", `peek(): is it empty? ${empty ? "Yes." : "No."}`, ptrVars());
      if (empty) { rec.count("underflows"); push("peek-underflow", "Underflow: nothing to peek at.", ptrVars(), null, "underflow"); results.push({ op: "peek", value: null, error: "underflow" }); continue; }
      const at = kind === "stack" ? size - 1 : front; const v = slots[at] as number; outputs.push(v);
      push("peek", `Read ${v} without removing it.`, { returned: v, ...ptrVars() }, at);
      results.push({ op: "peek", value: v, error: null });
    }
  }
  push("done", ops.length ? "All operations finished." : "No operations to run.", ptrVars());
  return { algorithm: kind, frames: rec.frames, result: results };
}

// ───────────────────────── singly linked list ─────────────────────────

export interface ListNode { id: number; value: number; next: number | null }
export interface ListState {
  nodes: ListNode[]; // display order (left to right)
  head: number | null;
  tail: number | null;
  /** pointer label -> node id */
  pointers: Record<string, number>;
  highlight: number[];
  /** ids of nodes whose `next` link was just changed */
  changed: number[];
  note: string | null;
}
export type ListTrace = Trace<ListState, number[]>;
const LIST_SPEC = { insertHead: 1, insertTail: 1, insertAt: 2, delete: 1, search: 1, reverse: 0 };
export const LIST_OPS_HELP = "insertTail 4, insertHead 9, insertAt 1 7, delete 4, search 7, reverse";
export const MAX_LIST_NODES = 12;

export function runLinkedList(initial: readonly number[], opsText: string): ListTrace {
  if (initial.length > MAX_LIST_NODES) throw new InputError(`Start with at most ${MAX_LIST_NODES} nodes.`);
  if (initial.some((n) => !Number.isFinite(n))) throw new InputError("Values must be finite numbers.");
  const ops = parseOps(opsText, LIST_SPEC);
  const rec = new Recorder<ListState>();
  let nextId = 1;
  const nodes: ListNode[] = [];
  const byId = (id: number) => nodes.find((n) => n.id === id)!;
  let head: number | null = null;
  const tailOf = (): number | null => { let c = head, t: number | null = null, guard = 0; while (c !== null && guard++ < 100) { t = c; c = byId(c).next; } return t; };
  const snap = (anchor: string, message: string, vars: Vars, o: Partial<ListState> = {}) =>
    rec.push(anchor, message, vars, { nodes: nodes.map((n) => ({ ...n })), head, tail: tailOf(), pointers: {}, highlight: [], changed: [], note: null, ...o });
  const size = () => { let c = head, k = 0; while (c !== null) { k++; c = byId(c).next; } return k; };
  const make = (v: number): ListNode => ({ id: nextId++, value: v, next: null });
  const relayout = () => { const order: ListNode[] = []; let c = head; while (c !== null) { order.push(byId(c)); c = byId(c).next; } nodes.splice(0, nodes.length, ...order); };

  // build the starting list silently (no frames): the lesson starts from a ready list
  for (const v of initial) { const n = make(v); if (head === null) head = n.id; else byId(tailOf()!).next = n.id; nodes.push(n); }
  snap("init", initial.length ? `Start with a list of ${initial.length} node${initial.length === 1 ? "" : "s"}.` : "Start with an empty list: head is null.", { head: head === null ? null : byId(head).value, size: size() });

  for (const { name, args } of ops) {
    if (name === "insertHead") {
      const n = make(args[0]);
      snap("ih-create", `Create a new node holding ${n.value}.`, { value: n.value });
      nodes.unshift(n); n.next = head; rec.count("pointerChanges");
      snap("ih-link", `Point the new node's next at the old head.`, { "new.next": head === null ? null : byId(head).value }, { pointers: { new: n.id }, changed: [n.id] });
      head = n.id; rec.count("pointerChanges");
      snap("ih-head", `Move head to the new node.`, { head: n.value }, { pointers: { head: n.id } });
    } else if (name === "insertTail") {
      const n = make(args[0]);
      snap("it-create", `Create a new node holding ${n.value}.`, { value: n.value });
      if (head === null) { nodes.push(n); head = n.id; rec.count("pointerChanges"); snap("it-empty", "The list was empty, so the new node becomes the head.", { head: n.value }, { pointers: { head: n.id } }); continue; }
      let cur = head;
      while (byId(cur).next !== null) { snap("it-traverse", `Walk right: node ${byId(cur).value} has a next, so keep going.`, { cur: byId(cur).value }, { pointers: { cur }, highlight: [cur] }); cur = byId(cur).next!; }
      snap("it-traverse", `Node ${byId(cur).value} has no next: it is the tail.`, { cur: byId(cur).value }, { pointers: { cur }, highlight: [cur] });
      nodes.push(n); byId(cur).next = n.id; rec.count("pointerChanges");
      snap("it-link", `Point the tail's next at the new node.`, { "tail.next": n.value }, { pointers: { cur }, changed: [cur] });
    } else if (name === "insertAt") {
      const [idx, val] = args, len = size();
      if (!Number.isInteger(idx) || idx < 0 || idx > len) { snap("ia-invalid", `Invalid: index ${idx} is outside 0..${len}. The list is unchanged.`, { index: idx, size: len }, { note: "invalid index" }); continue; }
      if (idx === 0) { const n = make(val); nodes.unshift(n); n.next = head; head = n.id; rec.count("pointerChanges", 2); snap("ia-head", `Index 0 means inserting at the head: new node ${val} becomes the head.`, { head: val }, { pointers: { head: n.id }, changed: [n.id] }); continue; }
      let prev = head!;
      for (let i = 0; i < idx - 1; i++) { snap("ia-traverse", `Walk to position ${i + 1} of ${idx - 1}.`, { prev: byId(prev).value, i }, { pointers: { prev }, highlight: [prev] }); prev = byId(prev).next!; }
      snap("ia-traverse", `Stop at ${byId(prev).value}: the new node goes right after it.`, { prev: byId(prev).value }, { pointers: { prev }, highlight: [prev] });
      const n = make(val); const at = nodes.findIndex((x) => x.id === prev) + 1; nodes.splice(at, 0, n); n.next = byId(prev).next; rec.count("pointerChanges");
      snap("ia-link-new", `Point the new node's next at ${n.next === null ? "null" : byId(n.next).value} (what prev pointed to).`, { "new.next": n.next === null ? null : byId(n.next).value }, { pointers: { prev, new: n.id }, changed: [n.id] });
      byId(prev).next = n.id; rec.count("pointerChanges");
      snap("ia-link-prev", `Point ${byId(prev).value}'s next at the new node.`, { "prev.next": val }, { pointers: { prev, new: n.id }, changed: [prev] });
    } else if (name === "delete" || name === "search") {
      const target = args[0]; const k = name === "delete" ? "del" : "s"; let prev: number | null = null, cur = head;
      if (cur === null) { snap(`${k}-miss`, `The list is empty, so ${target} cannot be ${name === "delete" ? "deleted" : "found"}.`, { target }); continue; }
      let found = false;
      while (cur !== null) {
        const hit = byId(cur).value === target;
        snap(`${k}-compare`, `Is ${byId(cur).value} equal to ${target}? ${hit ? "Yes." : "No."}`, { cur: byId(cur).value, prev: prev === null ? null : byId(prev).value, target }, { pointers: prev === null ? { cur } : { prev, cur }, highlight: [cur] });
        if (hit) { found = true; break; }
        prev = cur; cur = byId(cur).next;
      }
      if (!found) { snap(`${k}-miss`, `Reached the end: ${target} is not in the list.`, { target }); continue; }
      if (name === "search") { snap("s-found", `Found ${target}.`, { target }, { pointers: { cur: cur! }, highlight: [cur!] }); continue; }
      const victim = byId(cur!);
      if (prev === null) { head = victim.next; rec.count("pointerChanges"); snap("del-head", `The match is the head: move head to its next.`, { head: head === null ? null : byId(head).value }, { pointers: head === null ? {} : { head }, highlight: [victim.id] }); }
      else { byId(prev).next = victim.next; rec.count("pointerChanges"); snap("del-unlink", `Skip over it: ${byId(prev).value}'s next now points past ${victim.value}.`, { "prev.next": victim.next === null ? null : byId(victim.next).value }, { pointers: { prev }, changed: [prev], highlight: [victim.id] }); }
      nodes.splice(nodes.findIndex((n) => n.id === victim.id), 1);
      snap("del-unlink", `Node ${victim.value} is no longer reachable and can be freed.`, { removed: victim.value });
    } else { // reverse
      let prev: number | null = null, cur = head;
      snap("rev-init", cur === null ? "Nothing to reverse." : "Reverse in place with three pointers: prev, cur, next.", { prev: null, cur: cur === null ? null : byId(cur).value }, cur === null ? {} : { pointers: { cur } });
      while (cur !== null) {
        const nxt: number | null = byId(cur).next;
        snap("rev-save", `Save cur.next (${nxt === null ? "null" : byId(nxt).value}) before overwriting it.`, { prev: prev === null ? null : byId(prev).value, cur: byId(cur).value, next: nxt === null ? null : byId(nxt).value }, { pointers: { ...(prev !== null ? { prev } : {}), cur, ...(nxt !== null ? { next: nxt } : {}) }, highlight: [cur] });
        byId(cur).next = prev; rec.count("pointerChanges");
        snap("rev-flip", `Flip the link: ${byId(cur).value}'s next now points to ${prev === null ? "null" : byId(prev).value}.`, { prev: prev === null ? null : byId(prev).value, cur: byId(cur).value }, { pointers: { ...(prev !== null ? { prev } : {}), cur, ...(nxt !== null ? { next: nxt } : {}) }, changed: [cur] });
        prev = cur; cur = nxt;
        snap("rev-advance", `Advance: prev moves to ${byId(prev).value}, cur moves to ${cur === null ? "null" : byId(cur).value}.`, { prev: byId(prev).value, cur: cur === null ? null : byId(cur).value }, { pointers: { prev, ...(cur !== null ? { cur } : {}) } });
      }
      head = prev;
      if (head !== null) { relayout(); snap("rev-done", "Set head to prev. The list now reads in the opposite order.", { head: byId(head).value }, { pointers: { head } }); }
    }
  }
  snap("done", ops.length ? "All operations finished." : "No operations to run.", { size: size() });
  const out: number[] = []; let c = head; while (c !== null) { out.push(byId(c).value); c = byId(c).next; }
  return { algorithm: "singly-linked-list", frames: rec.frames, result: out };
}
