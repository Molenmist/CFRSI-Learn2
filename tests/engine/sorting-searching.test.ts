import { describe, expect, it } from "vitest";
import { SORTS, type SortName } from "@/engine/execution/sorting";
import { binarySearch, linearSearch, LINEAR_LISTING, BINARY_LISTING } from "@/engine/execution/searching";
import { BUBBLE_LISTING, SELECTION_LISTING, INSERTION_LISTING, MERGE_LISTING, QUICK_LISTING, HEAP_LISTING } from "@/engine/execution/sorting.listings";
import { missingAnchors, parseListing } from "@/engine/execution/listing";
import { InputError, parseNumberList } from "@/engine/execution/input";

const LISTINGS = { bubble: BUBBLE_LISTING, selection: SELECTION_LISTING, insertion: INSERTION_LISTING, merge: MERGE_LISTING, quick: QUICK_LISTING, heap: HEAP_LISTING };
const FN: Record<SortName, string> = { bubble: "bubbleSort", selection: "selectionSort", insertion: "insertionSort", merge: "mergeSort", quick: "quickSort", heap: "heapSort" };
const cases: number[][] = [[], [1], [2, 1], [3, 3, 3], [5, 2, 9, 1, 5, 6], [-3, 0, -10, 7, -3], [1, 2, 3, 4, 5], [9, 8, 7, 6, 5, 4, 3, 2, 1], [0.5, -0.5, 2.25]];
const rnd = (seed: number) => () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;

describe.each(Object.keys(SORTS) as SortName[])("%s sort", (name) => {
  it("sorts every edge case and does not mutate the input", () => {
    for (const c of cases) {
      const copy = [...c];
      const t = SORTS[name](c);
      expect(t.result).toEqual([...c].sort((a, b) => a - b));
      expect(c).toEqual(copy);
      expect(t.frames.at(-1)!.state.array).toEqual(t.result);
      expect(t.frames.at(-1)!.state.sorted.length).toBe(c.length);
    }
  });
  it("sorts random arrays", () => {
    const r = rnd(7);
    for (let k = 0; k < 40; k++) {
      const a = Array.from({ length: Math.floor(r() * 20) }, () => Math.floor(r() * 21) - 10);
      expect(SORTS[name](a).result).toEqual([...a].sort((x, y) => x - y));
    }
  });
  it("every frame anchor exists in all three code listings", () => {
    const t = SORTS[name]([5, 2, 9, 1, 5, 6, 3]);
    const m = missingAnchors(LISTINGS[name], t.frames.map((f) => f.anchor));
    expect(m).toEqual({ pseudocode: [], javascript: [], python: [] });
  });
  it("each frame is an independent snapshot and counters never decrease", () => {
    const t = SORTS[name]([4, 3, 2, 1]);
    expect(t.frames[0].state.array).toEqual([4, 3, 2, 1]);
    expect(t.frames[0].state.array).not.toBe(t.frames[1].state.array);
    for (let i = 1; i < t.frames.length; i++) for (const k of Object.keys(t.frames[i - 1].stats)) expect(t.frames[i].stats[k]).toBeGreaterThanOrEqual(t.frames[i - 1].stats[k]);
  });
  it("the displayed JavaScript really sorts (code matches the visualization)", () => {
    const fn = new Function(`${LISTINGS[name].javascript.code}\nreturn ${FN[name]};`)() as (a: number[]) => number[];
    for (const c of cases) expect(fn([...c])).toEqual(SORTS[name](c).result);
  });
  it("rejects bad input", () => {
    expect(() => SORTS[name]([1, NaN])).toThrow(InputError);
    expect(() => SORTS[name](Array(100).fill(1))).toThrow(InputError);
  });
});

describe("sort specifics", () => {
  it("bubble sort exits early on sorted input", () => {
    const t = SORTS.bubble([1, 2, 3, 4]);
    expect(t.frames.some((f) => f.anchor === "early-exit")).toBe(true);
    expect(t.frames.at(-1)!.stats.comparisons).toBe(3);
    expect(t.frames.at(-1)!.stats.swaps ?? 0).toBe(0);
  });
  it("bubble sort counts n(n-1)/2 comparisons on reversed input", () => {
    const t = SORTS.bubble([5, 4, 3, 2, 1]);
    expect(t.frames.at(-1)!.stats.comparisons).toBe(10);
    expect(t.frames.at(-1)!.stats.swaps).toBe(10);
  });
  it("selection sort does at most n-1 swaps", () => {
    expect(SORTS.selection([5, 4, 3, 2, 1]).frames.at(-1)!.stats.swaps).toBeLessThanOrEqual(4);
  });
  it("quick sort marks the pivot as sorted", () => {
    const t = SORTS.quick([3, 1, 2]);
    const f = t.frames.find((x) => x.anchor === "place-pivot")!;
    expect(f.state.sorted.length).toBeGreaterThan(0);
  });
});

describe("searching", () => {
  const a = [2, 5, 8, 12, 16, 23, 38, 56, 72, 91];
  it("linear search finds, misses and handles empty", () => {
    expect(linearSearch(a, 23).result).toBe(5);
    expect(linearSearch(a, 99).result).toBe(-1);
    expect(linearSearch([], 1).result).toBe(-1);
    expect(linearSearch([4, 4, 4], 4).result).toBe(0);
  });
  it("binary search matches Array.indexOf on unique values and tracks low/mid/high", () => {
    for (const v of [...a, 0, 100, 13]) expect(binarySearch(a, v).result).toBe(a.indexOf(v));
    const t = binarySearch(a, 23);
    expect(t.frames[1].state).toMatchObject({ low: 0, mid: 4, high: 9 });
    expect(t.frames.at(-1)!.state.found).toBe(5);
  });
  it("binary search handles duplicates, negatives, empty, and rejects unsorted", () => {
    const r = binarySearch([1, 2, 2, 2, 3], 2).result; expect([1, 2, 3]).toContain(r);
    expect(binarySearch([-5, -2, 0], -2).result).toBe(1);
    expect(binarySearch([], 3).result).toBe(-1);
    expect(() => binarySearch([3, 1], 1)).toThrow(InputError);
  });
  it("search space shrinks every step and anchors exist in listings", () => {
    const t = binarySearch(a, 91);
    const sizes = t.frames.filter((f) => f.anchor === "mid").map((f) => f.state.remaining);
    for (let i = 1; i < sizes.length; i++) expect(sizes[i]).toBeLessThan(sizes[i - 1]);
    expect(missingAnchors(BINARY_LISTING, t.frames.map((f) => f.anchor))).toEqual({ pseudocode: [], javascript: [], python: [] });
    expect(missingAnchors(LINEAR_LISTING, linearSearch(a, 5).frames.map((f) => f.anchor))).toEqual({ pseudocode: [], javascript: [], python: [] });
  });
});

describe("listing parser and input parsing", () => {
  it("strips markers and records lines", () => {
    const l = parseListing("a // @x\nb\nc # @x,y\n");
    expect(l.code).toBe("a\nb\nc"); expect(l.anchors).toEqual({ x: [1, 3], y: [3] });
  });
  it("parses number lists", () => {
    expect(parseNumberList("5, 3 8;-1")).toEqual([5, 3, 8, -1]);
    expect(parseNumberList("")).toEqual([]);
    expect(() => parseNumberList("1, a")).toThrow(InputError);
  });
});
