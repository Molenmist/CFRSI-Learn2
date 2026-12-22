import { Recorder } from "@/engine/visualization/recorder";
import type { Trace, Vars } from "@/engine/visualization/types";
import { InputError, assertNumbers, assertSorted } from "./input";
import { makeListing } from "./listing";
import { parseOps } from "./ops";
import type { SortState } from "./sorting";

export type ArrayTrace<R> = Trace<SortState, R>;
const blank = (array: number[], o: Partial<SortState> = {}): SortState => ({ array: [...array], compare: [], swapped: [], sorted: [], pivot: null, range: null, markers: {}, aux: null, auxCompare: [], ...o });
const MAX_LEN = 16;

// ───────────────────────── array operations ─────────────────────────
export const ARRAY_OPS_HELP = "insert 2 99, delete 0, update 1 7, swap 0 3, search 5";
const ARRAY_SPEC = { insert: 2, delete: 1, update: 2, swap: 2, search: 1 };
const inRange = (i: number, n: number) => Number.isInteger(i) && i >= 0 && i < n;

export function runArrayOps(initial: readonly number[], opsText: string): ArrayTrace<number[]> {
  const a = assertNumbers(initial, MAX_LEN), ops = parseOps(opsText, ARRAY_SPEC), rec = new Recorder<SortState>();
  const push = (anchor: string, message: string, vars: Vars, o: Partial<SortState> = {}) => rec.push(anchor, message, vars, blank(a, o));
  push("init", `Start with an array of ${a.length}.`, { length: a.length });
  for (const { name, args } of ops) {
    if (name === "insert") {
      const [i, v] = args;
      if (!Number.isInteger(i) || i < 0 || i > a.length) { push("ins-invalid", `Invalid: index ${i} is outside 0..${a.length}. The array is unchanged.`, { index: i, length: a.length }); continue; }
      if (a.length >= MAX_LEN) { push("ins-invalid", `The visualizer holds at most ${MAX_LEN} values, so nothing was inserted.`, { length: a.length }); continue; }
      a.push(a.length ? a[a.length - 1] : v); rec.count("grows");
      push("ins-grow", `Make room: the array grows by one slot (now ${a.length}).`, { length: a.length }, { swapped: [a.length - 1] });
      for (let j = a.length - 1; j > i; j--) { a[j] = a[j - 1]; rec.count("shifts"); push("ins-shift", `Shift ${a[j]} from index ${j - 1} to ${j} to open index ${i}.`, { j, i }, { swapped: [j], markers: { i, j } }); }
      a[i] = v; push("ins-place", `Place ${v} at index ${i}.`, { index: i, value: v }, { swapped: [i], markers: { i } });
    } else if (name === "delete") {
      const [i] = args;
      if (!inRange(i, a.length)) { push("del-invalid", `Invalid: index ${i} is outside 0..${a.length - 1}. The array is unchanged.`, { index: i, length: a.length }); continue; }
      for (let j = i; j < a.length - 1; j++) { a[j] = a[j + 1]; rec.count("shifts"); push("del-shift", `Shift ${a[j]} from index ${j + 1} left to ${j}.`, { j, i }, { swapped: [j], markers: { i, j } }); }
      const gone = a.pop()!; push("del-trim", `Drop the now-unused last slot (${gone}). The array shrinks to ${a.length}.`, { length: a.length });
    } else if (name === "update") {
      const [i, v] = args;
      if (!inRange(i, a.length)) { push("upd-invalid", `Invalid: index ${i} is outside 0..${a.length - 1}. The array is unchanged.`, { index: i }); continue; }
      a[i] = v; push("upd-set", `Set index ${i} to ${v}: one step, no shifting.`, { index: i, value: v }, { swapped: [i], markers: { i } });
    } else if (name === "swap") {
      const [i, j] = args;
      if (!inRange(i, a.length) || !inRange(j, a.length)) { push("swap-invalid", `Invalid: both indexes must be within 0..${a.length - 1}. The array is unchanged.`, { i, j }); continue; }
      [a[i], a[j]] = [a[j], a[i]]; rec.count("swaps"); push("swap-do", `Swap the values at indexes ${i} and ${j}.`, { i, j }, { swapped: [i, j], markers: { i, j } });
    } else {
      const [v] = args; let found = -1;
      for (let i = 0; i < a.length; i++) { rec.count("comparisons"); const hit = a[i] === v; push("find-cmp", `Is ${a[i]} equal to ${v}? ${hit ? "Yes." : "No."}`, { i, target: v }, { compare: [i], markers: { i } }); if (hit) { found = i; break; } }
      push(found >= 0 ? "find-hit" : "find-miss", found >= 0 ? `Found ${v} at index ${found}.` : `${v} is not in the array.`, { result: found }, found >= 0 ? { sorted: [found] } : {});
    }
  }
  push("done", ops.length ? "All operations finished." : "No operations to run.", { length: a.length });
  return { algorithm: "array-ops", frames: rec.frames, result: [...a] };
}

export const ARRAY_LISTING = makeListing({
  pseudocode: `
procedure InsertAt(A, i, v)
  if i < 0 or i > length(A) then stop          // @ins-invalid
  append a copy of the last item to A           // @ins-grow
  for j ← last index down to i + 1 do
    A[j] ← A[j − 1]                             // @ins-shift
  A[i] ← v                                      // @ins-place
procedure DeleteAt(A, i)
  if i is not a valid index then stop           // @del-invalid
  for j ← i to length(A) − 2 do
    A[j] ← A[j + 1]                             // @del-shift
  remove the last item                          // @del-trim
procedure UpdateAt(A, i, v)
  if i is not a valid index then stop           // @upd-invalid
  A[i] ← v                                      // @upd-set
procedure Swap(A, i, j)
  if i or j is not a valid index then stop      // @swap-invalid
  swap A[i] and A[j]                            // @swap-do
procedure Search(A, v)
  for i ← 0 to length(A) − 1 do
    if A[i] = v then return i                   // @find-cmp,find-hit
  return −1                                     // @find-miss
// start state                                  // @init
// finished                                     // @done`,
  javascript: `
function insertAt(arr, index, value) { // @init
  if (index < 0 || index > arr.length) return false; // @ins-invalid
  arr.push(arr[arr.length - 1]); // @ins-grow
  for (let j = arr.length - 1; j > index; j--) {
    arr[j] = arr[j - 1]; // @ins-shift
  }
  arr[index] = value; // @ins-place
  return true;
}

function deleteAt(arr, index) {
  if (index < 0 || index >= arr.length) return false; // @del-invalid
  for (let j = index; j < arr.length - 1; j++) {
    arr[j] = arr[j + 1]; // @del-shift
  }
  arr.pop(); // @del-trim
  return true;
}

function updateAt(arr, index, value) {
  if (index < 0 || index >= arr.length) return false; // @upd-invalid
  arr[index] = value; // @upd-set
  return true;
}

function swapAt(arr, i, j) {
  if (i < 0 || j < 0 || i >= arr.length || j >= arr.length) return false; // @swap-invalid
  [arr[i], arr[j]] = [arr[j], arr[i]]; // @swap-do
  return true;
}

function search(arr, value) {
  for (let i = 0; i < arr.length; i++) {
    if (arr[i] === value) return i; // @find-cmp,find-hit
  }
  return -1; // @find-miss
}
// @done`,
  python: `
def insert_at(arr, index, value):  # @init
    if index < 0 or index > len(arr):  # @ins-invalid
        return False
    arr.append(arr[-1] if arr else value)  # @ins-grow
    for j in range(len(arr) - 1, index, -1):
        arr[j] = arr[j - 1]  # @ins-shift
    arr[index] = value  # @ins-place
    return True


def delete_at(arr, index):
    if index < 0 or index >= len(arr):  # @del-invalid
        return False
    for j in range(index, len(arr) - 1):
        arr[j] = arr[j + 1]  # @del-shift
    arr.pop()  # @del-trim
    return True


def update_at(arr, index, value):
    if index < 0 or index >= len(arr):  # @upd-invalid
        return False
    arr[index] = value  # @upd-set
    return True


def swap_at(arr, i, j):
    if i < 0 or j < 0 or i >= len(arr) or j >= len(arr):  # @swap-invalid
        return False
    arr[i], arr[j] = arr[j], arr[i]  # @swap-do
    return True


def search(arr, value):
    for i in range(len(arr)):
        if arr[i] == value:  # @find-cmp,find-hit
            return i
    return -1  # @find-miss
# @done`,
});

// ───────────────────────── two pointers ─────────────────────────
export const TWO_POINTERS_LISTING = makeListing({
  pseudocode: `
procedure PairWithSum(A, target)   // A is sorted
  l ← 0, r ← length(A) − 1                 // @init
  while l < r do
    s ← A[l] + A[r]                         // @compare
    if s = target then return (l, r)        // @found
    if s < target then l ← l + 1            // @move-left
    else r ← r − 1                          // @move-right
  return none                               // @none`,
  javascript: `
function pairWithSum(arr, target) {
  let l = 0, r = arr.length - 1; // @init
  while (l < r) {
    const s = arr[l] + arr[r]; // @compare
    if (s === target) return [l, r]; // @found
    if (s < target) l++; // @move-left
    else r--; // @move-right
  }
  return null; // @none
}`,
  python: `
def pair_with_sum(arr, target):
    l, r = 0, len(arr) - 1  # @init
    while l < r:
        s = arr[l] + arr[r]  # @compare
        if s == target:  # @found
            return [l, r]
        if s < target:  # @move-left
            l += 1
        else:  # @move-right
            r -= 1
    return None  # @none`,
});

export function runTwoPointers(input: readonly number[], target: number): ArrayTrace<[number, number] | null> {
  const a = assertNumbers(input); assertSorted(a);
  if (!Number.isFinite(target)) throw new InputError("Target must be a number.");
  const rec = new Recorder<SortState>(); const push = (anchor: string, message: string, vars: Vars, o: Partial<SortState> = {}) => rec.push(anchor, message, vars, blank(a, o));
  let l = 0, r = a.length - 1;
  push("init", `Look for two values that add up to ${target}. One pointer starts at each end of the sorted array.`, { l, r, target }, a.length ? { markers: { l, r }, range: [l, r] } : {});
  while (l < r) {
    const s = a[l] + a[r]; rec.count("comparisons");
    push("compare", `${a[l]} + ${a[r]} = ${s}, which is ${s === target ? "equal to" : s < target ? "less than" : "greater than"} ${target}.`, { l, r, sum: s, target }, { compare: [l, r], markers: { l, r }, range: [l, r] });
    if (s === target) { push("found", `Found: ${a[l]} + ${a[r]} = ${target} at indexes ${l} and ${r}.`, { l, r }, { sorted: [l, r], markers: { l, r }, range: [l, r] }); return { algorithm: "two-pointers", frames: rec.frames, result: [l, r] }; }
    if (s < target) { l++; push("move-left", `The sum is too small, so move the left pointer right to a larger value (l = ${l}).`, { l, r }, { markers: { l, r }, range: [Math.min(l, r), r] }); }
    else { r--; push("move-right", `The sum is too big, so move the right pointer left to a smaller value (r = ${r}).`, { l, r }, { markers: { l, r }, range: [l, Math.max(l, r)] }); }
  }
  push("none", "The pointers met without finding a pair. No two values add up to the target.", { l, r }, {});
  return { algorithm: "two-pointers", frames: rec.frames, result: null };
}

// ───────────────────────── sliding window ─────────────────────────
export const SLIDING_LISTING = makeListing({
  pseudocode: `
procedure MaxWindowSum(A, k)
  sum ← A[0] + … + A[k − 1]                 // @init
  best ← sum, start ← 0
  for i ← k to length(A) − 1 do
    sum ← sum + A[i] − A[i − k]             // @slide
    if sum > best then                      // @compare
      best ← sum, start ← i − k + 1         // @new-best
  return best, start                        // @done`,
  javascript: `
function maxWindowSum(arr, k) {
  let sum = 0;
  for (let i = 0; i < k; i++) sum += arr[i]; // @init
  let best = sum, start = 0;
  for (let i = k; i < arr.length; i++) {
    sum += arr[i] - arr[i - k]; // @slide
    if (sum > best) { // @compare
      best = sum; start = i - k + 1; // @new-best
    }
  }
  return { best, start }; // @done
}`,
  python: `
def max_window_sum(arr, k):
    total = sum(arr[:k])  # @init
    best, start = total, 0
    for i in range(k, len(arr)):
        total += arr[i] - arr[i - k]  # @slide
        if total > best:  # @compare
            best, start = total, i - k + 1  # @new-best
    return {"best": best, "start": start}  # @done`,
});

export function runSlidingWindow(input: readonly number[], k: number): ArrayTrace<{ best: number; start: number }> {
  const a = assertNumbers(input);
  if (!Number.isInteger(k) || k < 1) throw new InputError("The window size k must be a whole number of at least 1.");
  if (k > a.length) throw new InputError(`The window size (${k}) cannot be larger than the array (${a.length} values).`);
  const rec = new Recorder<SortState>(); const push = (anchor: string, message: string, vars: Vars, o: Partial<SortState> = {}) => rec.push(anchor, message, vars, blank(a, o));
  let sum = 0; for (let i = 0; i < k; i++) sum += a[i];
  let best = sum, start = 0;
  push("init", `Add up the first window of ${k}: sum = ${sum}.`, { k, sum, best }, { range: [0, k - 1], markers: { start: 0, end: k - 1 } });
  for (let i = k; i < a.length; i++) {
    sum += a[i] - a[i - k]; rec.count("slides");
    push("slide", `Slide right: add ${a[i]}, drop ${a[i - k]}. New sum = ${sum} (one addition and one subtraction, not ${k} additions).`, { i, sum, best }, { range: [i - k + 1, i], markers: { start: i - k + 1, end: i }, swapped: [i], compare: [i - k] });
    const better = sum > best;
    push("compare", `Is ${sum} greater than the best so far (${best})? ${better ? "Yes." : "No."}`, { sum, best }, { range: [i - k + 1, i], markers: { start: i - k + 1, end: i } });
    if (better) { best = sum; start = i - k + 1; push("new-best", `New best sum ${best}, window starts at index ${start}.`, { best, start }, { range: [start, i], sorted: Array.from({ length: k }, (_, q) => start + q), markers: { start, end: i } }); }
  }
  push("done", `Best window of size ${k}: sum ${best}, starting at index ${start}.`, { best, start }, { range: [start, start + k - 1], sorted: Array.from({ length: k }, (_, q) => start + q) });
  return { algorithm: "sliding-window", frames: rec.frames, result: { best, start } };
}

// ───────────────────────── greedy: coin change ─────────────────────────
export const GREEDY_LISTING = makeListing({
  pseudocode: `
procedure GreedyCoins(coins, amount)
  sort coins from largest to smallest        // @init
  picks ← empty list, remaining ← amount
  for each coin c in that order do
    while c ≤ remaining do                    // @consider
      add c to picks                          // @pick
      remaining ← remaining − c
  if remaining > 0 then return failure        // @fail
  return picks                                // @done`,
  javascript: `
function greedyCoins(coins, amount) {
  const sorted = [...coins].sort((a, b) => b - a); // @init
  const picks = [];
  let remaining = amount;
  for (const c of sorted) {
    while (c <= remaining) { // @consider
      picks.push(c); // @pick
      remaining -= c;
    }
  }
  if (remaining > 0) return null; // @fail
  return picks; // @done
}`,
  python: `
def greedy_coins(coins, amount):
    ordered = sorted(coins, reverse=True)  # @init
    picks, remaining = [], amount
    for c in ordered:
        while c <= remaining:  # @consider
            picks.append(c)  # @pick
            remaining -= c
    if remaining > 0:  # @fail
        return None
    return picks  # @done`,
});

/** Fewest coins by dynamic programming: the true optimum, used to show when greedy is wrong. */
export function optimalCoinCount(coins: readonly number[], amount: number): number | null {
  const dp = Array(amount + 1).fill(Infinity) as number[]; dp[0] = 0;
  for (let x = 1; x <= amount; x++) for (const c of coins) if (c <= x && dp[x - c] + 1 < dp[x]) dp[x] = dp[x - c] + 1;
  return Number.isFinite(dp[amount]) ? dp[amount] : null;
}

export function runGreedyCoins(input: readonly number[], amount: number): ArrayTrace<{ picks: number[] | null; greedyCount: number | null; optimalCount: number | null }> {
  const coins = assertNumbers(input, 8);
  if (coins.length === 0 || coins.some((c) => !Number.isInteger(c) || c < 1)) throw new InputError("Coins must be whole numbers of at least 1.");
  if (!Number.isInteger(amount) || amount < 0 || amount > 500) throw new InputError("The amount must be a whole number from 0 to 500.");
  const sorted = [...coins].sort((x, y) => y - x), rec = new Recorder<SortState>();
  const push = (anchor: string, message: string, vars: Vars, o: Partial<SortState> = {}) => rec.push(anchor, message, vars, blank(sorted, o));
  push("init", `Make ${amount} using the largest coin that still fits, every time. Coins, largest first: ${sorted.join(", ")}.`, { amount }, {});
  const picks: number[] = []; let remaining = amount;
  for (let ci = 0; ci < sorted.length; ci++) {
    const c = sorted[ci];
    while (c <= remaining) {
      push("consider", `${c} ≤ ${remaining}, so it fits.`, { coin: c, remaining }, { compare: [ci], markers: { coin: ci } });
      picks.push(c); remaining -= c; rec.count("picks");
      push("pick", `Take a ${c}. ${remaining} left to make.`, { coin: c, remaining, picks: [...picks] }, { swapped: [ci], markers: { coin: ci } });
    }
  }
  const optimal = optimalCoinCount(sorted, amount), greedyCount = remaining === 0 ? picks.length : null;
  if (remaining > 0) { push("fail", `${remaining} is left over and no coin fits: greedy could not make ${amount}.`, { remaining }, {}); return { algorithm: "greedy-coins", frames: rec.frames, result: { picks: null, greedyCount: null, optimalCount: optimal } }; }
  const verdict = optimal === null ? "" : optimal === greedyCount ? " That is the fewest possible coins." : ` But ${optimal} coin${optimal === 1 ? "" : "s"} would be enough (found by dynamic programming): greedy is NOT optimal for this coin set.`;
  push("done", `Greedy used ${greedyCount} coin${greedyCount === 1 ? "" : "s"}: ${picks.join(" + ") || "none"}.${verdict}`, { greedy: greedyCount, optimal }, {});
  return { algorithm: "greedy-coins", frames: rec.frames, result: { picks, greedyCount, optimalCount: optimal } };
}

// ───────────────────────── strings ─────────────────────────
export const STRING_LISTING = makeListing({
  pseudocode: `
procedure Reverse(S)                  // S is a mutable list of characters
  l ← 0, r ← length(S) − 1            // @init
  while l < r do
    swap S[l] and S[r]                // @swap
    l ← l + 1, r ← r − 1              // @advance
  return S                            // @done
procedure IsPalindrome(S)
  l ← 0, r ← length(S) − 1            // @p-init
  while l < r do
    if S[l] ≠ S[r] then return false  // @p-compare
    l ← l + 1, r ← r − 1              // @p-advance
  return true                         // @p-yes`,
  javascript: `
function reverse(chars) {
  let l = 0, r = chars.length - 1; // @init
  while (l < r) {
    [chars[l], chars[r]] = [chars[r], chars[l]]; // @swap
    l++; r--; // @advance
  }
  return chars; // @done
}

function isPalindrome(chars) {
  let l = 0, r = chars.length - 1; // @p-init
  while (l < r) {
    if (chars[l] !== chars[r]) return false; // @p-compare
    l++; r--; // @p-advance
  }
  return true; // @p-yes
}`,
  python: `
def reverse(chars):
    l, r = 0, len(chars) - 1  # @init
    while l < r:
        chars[l], chars[r] = chars[r], chars[l]  # @swap
        l, r = l + 1, r - 1  # @advance
    return chars  # @done


def is_palindrome(chars):
    l, r = 0, len(chars) - 1  # @p-init
    while l < r:
        if chars[l] != chars[r]:  # @p-compare
            return False
        l, r = l + 1, r - 1  # @p-advance
    return True  # @p-yes`,
});

export const STRING_OPS_HELP = "reverse  or  palindrome";
export function runStringOp(text: string, opsText: string): ArrayTrace<{ text: string; palindrome: boolean | null }> {
  const s = text.trim();
  if (s.length === 0 || s.length > 14) throw new InputError("Use a word of 1 to 14 characters.");
  if (!/^[\x21-\x7e]+$/.test(s)) throw new InputError("Use letters, digits or symbols without spaces.");
  const ops = parseOps(opsText, { reverse: 0, palindrome: 0 });
  if (ops.length !== 1) throw new InputError("Choose one operation: reverse or palindrome.");
  const chars = [...s], rec = new Recorder<SortState>();
  const push = (anchor: string, message: string, vars: Vars, o: Partial<SortState> = {}) => rec.push(anchor, message, vars, { ...blank(chars.map((c) => c.charCodeAt(0)), o), labels: [...chars] });
  let l = 0, r = chars.length - 1;
  if (ops[0].name === "reverse") {
    push("init", `Reverse "${s}" in place with two pointers, one at each end.`, { l, r }, { markers: { l, r } });
    while (l < r) { [chars[l], chars[r]] = [chars[r], chars[l]]; rec.count("swaps"); push("swap", `Swap '${chars[l]}' and '${chars[r]}' (indexes ${l} and ${r}).`, { l, r }, { swapped: [l, r], markers: { l, r } }); l++; r--; push("advance", `Move the pointers inward (l = ${l}, r = ${r}).`, { l, r }, l < r ? { markers: { l, r } } : {}); }
    push("done", `Reversed: "${chars.join("")}".`, { result: chars.join("") }, { sorted: chars.map((_, i) => i) });
    return { algorithm: "string-reverse", frames: rec.frames, result: { text: chars.join(""), palindrome: null } };
  }
  push("p-init", `Is "${s}" a palindrome? Compare characters from both ends, moving inward.`, { l, r }, { markers: { l, r } });
  while (l < r) {
    rec.count("comparisons"); const same = chars[l] === chars[r];
    push("p-compare", `'${chars[l]}' vs '${chars[r]}': ${same ? "match." : "different, so it is not a palindrome."}`, { l, r }, { compare: [l, r], markers: { l, r } });
    if (!same) return { algorithm: "palindrome", frames: rec.frames, result: { text: s, palindrome: false } };
    l++; r--; push("p-advance", `Move inward (l = ${l}, r = ${r}).`, { l, r }, l < r ? { markers: { l, r } } : {});
  }
  push("p-yes", `Every pair matched: "${s}" is a palindrome.`, {}, { sorted: chars.map((_, i) => i) });
  return { algorithm: "palindrome", frames: rec.frames, result: { text: s, palindrome: true } };
}
