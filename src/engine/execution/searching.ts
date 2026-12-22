import { Recorder } from "@/engine/visualization/recorder";
import type { Trace, Vars } from "@/engine/visualization/types";
import { assertNumbers, assertSorted } from "./input";
import { makeListing } from "./listing";

export interface SearchState {
  array: number[];
  target: number;
  low: number | null;
  mid: number | null;
  high: number | null;
  /** index being examined (linear search) */
  current: number | null;
  eliminated: number[];
  found: number | null;
  /** size of the remaining search space */
  remaining: number;
}
export type SearchTrace = Trace<SearchState, number>;

function mk(rec: Recorder<SearchState>, a: number[], target: number) {
  return (anchor: string, msg: string, vars: Vars, o: Partial<SearchState> = {}) =>
    rec.push(anchor, msg, vars, { array: a, target, low: null, mid: null, high: null, current: null, eliminated: [], found: null, remaining: a.length, ...o });
}

export function linearSearch(input: readonly number[], target: number): SearchTrace {
  const a = assertNumbers(input, 64); const rec = new Recorder<SearchState>(); const p = mk(rec, a, target);
  p("init", `Look for ${target} in ${a.length} value${a.length === 1 ? "" : "s"}, one at a time.`, { target });
  for (let i = 0; i < a.length; i++) {
    rec.count("comparisons");
    const hit = a[i] === target;
    const eliminated = Array.from({ length: i }, (_, k) => k);
    p("compare", `Is ${a[i]} equal to ${target}? ${hit ? "Yes." : "No, move on."}`, { i, "arr[i]": a[i], target }, { current: i, eliminated, remaining: a.length - i });
    if (hit) { p("found", `Found ${target} at index ${i}.`, { i }, { current: i, found: i, eliminated, remaining: a.length - i }); return { algorithm: "linear", frames: rec.frames, result: i }; }
  }
  p("not-found", `Checked every element: ${target} is not in the array.`, { result: -1 }, { eliminated: a.map((_, k) => k), remaining: 0 });
  return { algorithm: "linear", frames: rec.frames, result: -1 };
}

export function binarySearch(input: readonly number[], target: number): SearchTrace {
  const a = assertNumbers(input, 64); assertSorted(a);
  const rec = new Recorder<SearchState>(); const p = mk(rec, a, target);
  let low = 0, high = a.length - 1;
  const elim = (): number[] => [...Array.from({ length: Math.max(0, low) }, (_, k) => k), ...Array.from({ length: Math.max(0, a.length - 1 - high) }, (_, k) => high + 1 + k)];
  p("init", a.length ? `Search for ${target} in a sorted array of ${a.length}.` : "The array is empty, so there is nothing to find.", { target, low, high }, { low: a.length ? low : null, high: a.length ? high : null });
  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    rec.count("comparisons");
    p("mid", `mid = ⌊(${low} + ${high}) / 2⌋ = ${mid}, value ${a[mid]}.`, { low, mid, high, "arr[mid]": a[mid], target }, { low, mid, high, eliminated: elim(), remaining: high - low + 1 });
    if (a[mid] === target) { p("found", `${a[mid]} equals ${target}: found at index ${mid}.`, { low, mid, high }, { low, mid, high, found: mid, eliminated: elim(), remaining: high - low + 1 }); return { algorithm: "binary", frames: rec.frames, result: mid }; }
    if (a[mid] < target) { low = mid + 1; p("go-right", `${a[mid]} < ${target}: discard the left half. low = ${low}.`, { low, mid, high }, { low, high, eliminated: elim(), remaining: Math.max(0, high - low + 1) }); }
    else { high = mid - 1; p("go-left", `${a[mid]} > ${target}: discard the right half. high = ${high}.`, { low, mid, high }, { low, high, eliminated: elim(), remaining: Math.max(0, high - low + 1) }); }
  }
  p("not-found", `low > high: the search space is empty, so ${target} is not present.`, { low, high, result: -1 }, { eliminated: a.map((_, k) => k), remaining: 0 });
  return { algorithm: "binary", frames: rec.frames, result: -1 };
}

export const LINEAR_LISTING = makeListing({
  pseudocode: `
procedure LinearSearch(A, target)    // @init
  for i ← 0 to length(A) − 1 do
    if A[i] = target then            // @compare
      return i                       // @found
  return −1                          // @not-found`,
  javascript: `
function linearSearch(arr, target) { // @init
  for (let i = 0; i < arr.length; i++) {
    if (arr[i] === target) { // @compare
      return i; // @found
    }
  }
  return -1; // @not-found
}`,
  python: `
def linear_search(arr, target):  # @init
    for i in range(len(arr)):
        if arr[i] == target:  # @compare
            return i  # @found
    return -1  # @not-found`,
});

export const BINARY_LISTING = makeListing({
  pseudocode: `
procedure BinarySearch(A, target)    // @init
  low ← 0, high ← length(A) − 1
  while low ≤ high do
    mid ← ⌊(low + high) / 2⌋         // @mid
    if A[mid] = target then return mid   // @found
    else if A[mid] < target then
      low ← mid + 1                  // @go-right
    else
      high ← mid − 1                 // @go-left
  return −1                          // @not-found`,
  javascript: `
function binarySearch(arr, target) { // @init
  let low = 0, high = arr.length - 1;
  while (low <= high) {
    const mid = Math.floor((low + high) / 2); // @mid
    if (arr[mid] === target) return mid; // @found
    if (arr[mid] < target) low = mid + 1; // @go-right
    else high = mid - 1; // @go-left
  }
  return -1; // @not-found
}`,
  python: `
def binary_search(arr, target):  # @init
    low, high = 0, len(arr) - 1
    while low <= high:
        mid = (low + high) // 2  # @mid
        if arr[mid] == target:  # @found
            return mid
        if arr[mid] < target:  # @go-right
            low = mid + 1
        else:  # @go-left
            high = mid - 1
    return -1  # @not-found`,
});
