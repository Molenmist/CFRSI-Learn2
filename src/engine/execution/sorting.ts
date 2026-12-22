import { Recorder } from "@/engine/visualization/recorder";
import type { Trace, Vars } from "@/engine/visualization/types";
import { assertNumbers } from "./input";

export interface SortState {
  array: number[];
  compare: number[];
  swapped: number[];
  sorted: number[];
  pivot: number | null;
  range: [number, number] | null;
  /** label -> index in `array`, drawn under the bar/cell */
  markers: Record<string, number>;
  /** temporary buffer (merge sort copies), drawn above the array */
  aux: number[] | null;
  auxCompare: number[];
  /** when set, cells show these labels (characters) instead of numbers and are drawn at equal height */
  labels?: string[];
}
export type SortTrace = Trace<SortState, number[]>;
export type SortName = "bubble" | "selection" | "insertion" | "merge" | "quick" | "heap";

class Ctx {
  rec = new Recorder<SortState>();
  sorted = new Set<number>();
  constructor(public a: number[]) {}
  push(anchor: string, message: string, vars: Vars, over: Partial<SortState> = {}) {
    this.rec.push(anchor, message, vars, {
      array: this.a.slice(), compare: [], swapped: [], sorted: [...this.sorted].sort((x, y) => x - y),
      pivot: null, range: null, markers: {}, aux: null, auxCompare: [], ...over,
    });
  }
  swap(i: number, j: number) {
    [this.a[i], this.a[j]] = [this.a[j], this.a[i]];
    this.rec.count("swaps");
  }
  cmp() { this.rec.count("comparisons"); }
  done(algorithm: string): SortTrace {
    this.sorted = new Set(this.a.map((_, i) => i));
    this.push("done", this.a.length < 2 ? "Nothing to sort: the array is already in order." : "Sorted.", { arr: this.a.slice() });
    return { algorithm, frames: this.rec.frames, result: this.a.slice() };
  }
}

export function bubbleSort(input: readonly number[]): SortTrace {
  const c = new Ctx(assertNumbers(input)); const n = c.a.length;
  c.push("init", `Start with ${n} value${n === 1 ? "" : "s"}.`, { n });
  for (let i = 0; i < n - 1; i++) {
    c.push("outer", `Pass ${i + 1}: bubble the largest unsorted value to the end.`, { i, n });
    let swapped = false;
    for (let j = 0; j < n - i - 1; j++) {
      c.cmp();
      const gt = c.a[j] > c.a[j + 1];
      c.push("compare", `Is ${c.a[j]} > ${c.a[j + 1]}? ${gt ? "Yes, they are out of order." : "No, leave them."}`, { i, j, "arr[j]": c.a[j], "arr[j+1]": c.a[j + 1], swapped }, { compare: [j, j + 1], markers: { j, "j+1": j + 1 } });
      if (gt) {
        c.swap(j, j + 1); swapped = true;
        c.push("swap", `Swap: ${c.a[j]} and ${c.a[j + 1]} change places.`, { i, j, swapped }, { swapped: [j, j + 1], markers: { j, "j+1": j + 1 } });
      }
    }
    c.sorted.add(n - i - 1);
    if (!swapped) {
      for (let k = 0; k < n; k++) c.sorted.add(k);
      c.push("early-exit", "No swaps in this pass, so the array is sorted. Stop early.", { i, swapped });
      return c.done("bubble");
    }
    c.push("pass-end", `Index ${n - i - 1} now holds its final value.`, { i, swapped });
  }
  return c.done("bubble");
}

export function selectionSort(input: readonly number[]): SortTrace {
  const c = new Ctx(assertNumbers(input)); const n = c.a.length;
  c.push("init", `Start with ${n} value${n === 1 ? "" : "s"}.`, { n });
  for (let i = 0; i < n - 1; i++) {
    let min = i;
    c.push("outer", `Find the smallest value in positions ${i}..${n - 1}.`, { i, n });
    c.push("set-min", `Assume index ${i} (${c.a[i]}) is the minimum.`, { i, min }, { markers: { i, min } });
    for (let j = i + 1; j < n; j++) {
      c.cmp();
      const lt = c.a[j] < c.a[min];
      c.push("compare", `Is ${c.a[j]} < ${c.a[min]}? ${lt ? "Yes." : "No."}`, { i, j, min, "arr[j]": c.a[j], "arr[min]": c.a[min] }, { compare: [j, min], markers: { i, j, min } });
      if (lt) { min = j; c.push("new-min", `New minimum: ${c.a[min]} at index ${min}.`, { i, j, min }, { markers: { i, min } }); }
    }
    if (min !== i) c.swap(i, min);
    c.sorted.add(i);
    c.push("swap", min !== i ? `Swap the minimum into index ${i}.` : `Index ${i} already holds the minimum; nothing to swap.`, { i, min }, { swapped: min !== i ? [i, min] : [], markers: { i } });
  }
  return c.done("selection");
}

export function insertionSort(input: readonly number[]): SortTrace {
  const c = new Ctx(assertNumbers(input)); const n = c.a.length;
  if (n) c.sorted.add(0);
  c.push("init", `Start with ${n} value${n === 1 ? "" : "s"}. A single value is already sorted.`, { n });
  for (let i = 1; i < n; i++) {
    const key = c.a[i];
    c.push("outer", `Insert the next value into the sorted prefix 0..${i - 1}.`, { i }, { markers: { i } });
    c.push("pick-key", `Lift ${key} out as the key.`, { i, key }, { markers: { i } });
    let j = i - 1;
    while (j >= 0) {
      c.cmp();
      const gt = c.a[j] > key;
      c.push("compare", `Is ${c.a[j]} > ${key}? ${gt ? "Yes, shift it right." : "No, the key belongs after it."}`, { i, j, key, "arr[j]": c.a[j] }, { compare: [j], markers: { j, i } });
      if (!gt) break;
      c.a[j + 1] = c.a[j]; c.rec.count("shifts");
      c.push("shift", `Shift ${c.a[j]} one place right.`, { i, j, key }, { swapped: [j + 1], markers: { j } });
      j--;
    }
    c.a[j + 1] = key; c.sorted = new Set(Array.from({ length: i + 1 }, (_, k) => k));
    c.push("insert", `Place ${key} at index ${j + 1}.`, { i, j: j + 1, key }, { swapped: [j + 1], markers: { key: j + 1 } });
  }
  return c.done("insertion");
}

export function mergeSort(input: readonly number[]): SortTrace {
  const c = new Ctx(assertNumbers(input)); const n = c.a.length;
  c.push("init", `Start with ${n} value${n === 1 ? "" : "s"}.`, { n });
  const rec = (lo: number, hi: number) => {
    if (lo >= hi) { c.push("base", `Range ${lo}..${hi} has at most one value: already sorted.`, { lo, hi }, { range: [lo, hi] }); return; }
    const mid = Math.floor((lo + hi) / 2);
    c.push("split", `Split ${lo}..${hi} at mid = ${mid}.`, { lo, mid, hi }, { range: [lo, hi], markers: { lo, mid, hi } });
    c.push("recurse-left", `Sort the left half ${lo}..${mid}.`, { lo, mid, hi }, { range: [lo, mid] });
    rec(lo, mid);
    c.push("recurse-right", `Sort the right half ${mid + 1}..${hi}.`, { lo, mid, hi }, { range: [mid + 1, hi] });
    rec(mid + 1, hi);
    const left = c.a.slice(lo, mid + 1), right = c.a.slice(mid + 1, hi + 1);
    const aux = [...left, ...right];
    let i = 0, j = 0, k = lo;
    while (i < left.length && j < right.length) {
      c.cmp();
      const takeLeft = left[i] <= right[j];
      c.push("compare", `Compare ${left[i]} (left) with ${right[j]} (right): take the ${takeLeft ? "left" : "right"} one.`, { i, j, k, "left[i]": left[i], "right[j]": right[j] }, { range: [lo, hi], aux, auxCompare: [i, left.length + j], markers: { k } });
      if (takeLeft) { c.a[k] = left[i]; i++; } else { c.a[k] = right[j]; j++; }
      c.rec.count("writes");
      c.push(takeLeft ? "take-left" : "take-right", `Write ${c.a[k]} to index ${k}.`, { i, j, k }, { range: [lo, hi], aux, swapped: [k], markers: { k } });
      k++;
    }
    while (i < left.length || j < right.length) {
      c.a[k] = i < left.length ? left[i++] : right[j++];
      c.rec.count("writes");
      c.push("copy-rest", `One side is empty; copy the leftover ${c.a[k]} to index ${k}.`, { i, j, k }, { range: [lo, hi], aux, swapped: [k], markers: { k } });
      k++;
    }
    if (lo === 0 && hi === n - 1) for (let q = 0; q < n; q++) c.sorted.add(q);
    c.push("merged", `Range ${lo}..${hi} is merged and sorted.`, { lo, hi }, { range: [lo, hi] });
  };
  if (n > 1) rec(0, n - 1);
  return c.done("merge");
}

export function quickSort(input: readonly number[]): SortTrace {
  const c = new Ctx(assertNumbers(input)); const n = c.a.length;
  c.push("init", `Start with ${n} value${n === 1 ? "" : "s"}.`, { n });
  const rec = (lo: number, hi: number) => {
    if (lo > hi) return;
    if (lo === hi) { c.sorted.add(lo); c.push("base", `Range ${lo}..${hi} has one value: it is in its final place.`, { lo, hi }, { range: [lo, hi] }); return; }
    const pivot = c.a[hi];
    c.push("pivot", `Choose the last value, ${pivot}, as the pivot.`, { lo, hi, pivot }, { range: [lo, hi], pivot: hi });
    let i = lo - 1;
    for (let j = lo; j < hi; j++) {
      c.cmp();
      const le = c.a[j] <= pivot;
      c.push("compare", `Is ${c.a[j]} ≤ pivot ${pivot}? ${le ? "Yes, move it to the left part." : "No."}`, { lo, hi, i, j, pivot }, { range: [lo, hi], pivot: hi, compare: [j], markers: { i, j } });
      if (le) { i++; c.swap(i, j); c.push("swap", `Swap indices ${i} and ${j}.`, { i, j, pivot }, { range: [lo, hi], pivot: hi, swapped: [i, j], markers: { i, j } }); }
    }
    c.swap(i + 1, hi); c.sorted.add(i + 1);
    c.push("place-pivot", `Put the pivot ${pivot} at index ${i + 1}: its final position.`, { lo, hi, i, pivot }, { range: [lo, hi], swapped: [i + 1, hi], markers: { pivot: i + 1 } });
    c.push("recurse-left", `Sort the left part ${lo}..${i}.`, { lo, hi, i }, { range: [lo, Math.max(lo, i)] });
    rec(lo, i);
    c.push("recurse-right", `Sort the right part ${i + 2}..${hi}.`, { lo, hi, i }, { range: [Math.min(i + 2, hi), hi] });
    rec(i + 2, hi);
  };
  rec(0, n - 1);
  return c.done("quick");
}

export function heapSort(input: readonly number[]): SortTrace {
  const c = new Ctx(assertNumbers(input)); const n = c.a.length;
  c.push("init", `Start with ${n} value${n === 1 ? "" : "s"}.`, { n });
  const sift = (size: number, start: number) => {
    let i = start;
    for (;;) {
      let largest = i; const l = 2 * i + 1, r = 2 * i + 2;
      c.push("sift", `Sift down from index ${i} (${c.a[i]}).`, { i, size }, { range: [0, size - 1], markers: { i } });
      if (l < size) { c.cmp(); const g = c.a[l] > c.a[largest]; c.push("compare-left", `Is left child ${c.a[l]} > ${c.a[largest]}? ${g ? "Yes." : "No."}`, { i, l, largest }, { range: [0, size - 1], compare: [l, largest] }); if (g) largest = l; }
      if (r < size) { c.cmp(); const g = c.a[r] > c.a[largest]; c.push("compare-right", `Is right child ${c.a[r]} > ${c.a[largest]}? ${g ? "Yes." : "No."}`, { i, r, largest }, { range: [0, size - 1], compare: [r, largest] }); if (g) largest = r; }
      if (largest === i) { c.push("sift-done", `${c.a[i]} is at least as large as its children: heap property holds.`, { i }, { range: [0, size - 1], markers: { i } }); return; }
      c.swap(i, largest);
      c.push("sift-swap", `Swap parent with the larger child.`, { i, largest }, { range: [0, size - 1], swapped: [i, largest] });
      i = largest;
    }
  };
  for (let i = Math.floor(n / 2) - 1; i >= 0; i--) { c.push("build-heap", `Build the max-heap: fix the subtree rooted at ${i}.`, { i }, { range: [0, n - 1], markers: { i } }); sift(n, i); }
  for (let end = n - 1; end > 0; end--) {
    c.push("extract", `Move the maximum to index ${end}.`, { end }, { range: [0, end] });
    c.swap(0, end); c.sorted.add(end);
    c.push("swap-root", `Swap the root ${c.a[end]} with index ${end}. It is now final.`, { end }, { range: [0, end - 1], swapped: [0, end] });
    sift(end, 0);
  }
  return c.done("heap");
}

export const SORTS: Record<SortName, (a: readonly number[]) => SortTrace> = {
  bubble: bubbleSort, selection: selectionSort, insertion: insertionSort, merge: mergeSort, quick: quickSort, heap: heapSort,
};
