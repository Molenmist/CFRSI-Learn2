import { describe, expect, it } from "vitest";
import { InputError } from "@/engine/execution/input";
import { missingAnchors } from "@/engine/execution/listing";
import { ARRAY_LISTING, GREEDY_LISTING, SLIDING_LISTING, STRING_LISTING, TWO_POINTERS_LISTING, optimalCoinCount, runArrayOps, runGreedyCoins, runSlidingWindow, runStringOp, runTwoPointers } from "@/engine/execution/arrays";

/** Small deterministic generator so failures are reproducible. */
function rng(seed: number) { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 2 ** 32; }; }
const randInt = (r: () => number, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
const randArray = (r: () => number, max: number, lo = -9, hi = 20) => Array.from({ length: randInt(r, 0, max) }, () => randInt(r, lo, hi));

describe("frames are well formed", () => {
  it("every frame carries a message, an anchor, and a state array the same length as the data", () => {
    const traces = [runArrayOps([1, 2, 3], "insert 1 9, delete 0, swap 0 1, search 3"), runTwoPointers([1, 2, 3, 4], 5), runSlidingWindow([1, 2, 3, 4], 2), runGreedyCoins([4, 3, 1], 6), runStringOp("abc", "reverse")];
    for (const t of traces) for (const f of t.frames) { expect(f.message.length).toBeGreaterThan(0); expect(f.anchor.length).toBeGreaterThan(0); expect(Array.isArray(f.state.array)).toBe(true); }
  });
  it("frames never share state objects, so playback cannot be corrupted by later steps", () => {
    const t = runArrayOps([1, 2, 3], "swap 0 2, swap 0 2");
    const first = t.frames[0].state.array, second = t.frames[1].state.array;
    expect(first).toEqual([1, 2, 3]);
    expect(second).toEqual([3, 2, 1]);
    expect(first).not.toBe(second);
  });
  it("every anchor used by a frame exists in all three code listings", () => {
    const check = (frames: { anchor: string }[], listing: typeof ARRAY_LISTING) => expect(missingAnchors(listing, frames.map((f) => f.anchor))).toEqual({ pseudocode: [], javascript: [], python: [] });
    check(runArrayOps([1, 2, 3, 4], "insert 2 9, insert 99 1, delete 1, delete 50, update 0 5, update 9 9, swap 0 3, swap 0 9, search 5, search 77").frames, ARRAY_LISTING);
    check(runTwoPointers([1, 3, 5, 8], 9).frames, TWO_POINTERS_LISTING);
    check(runTwoPointers([1, 3, 5, 8], 100).frames, TWO_POINTERS_LISTING);
    check(runSlidingWindow([1, 5, 2, 8, 3], 2).frames, SLIDING_LISTING);
    check(runGreedyCoins([4, 3, 1], 6).frames, GREEDY_LISTING);
    check(runGreedyCoins([5, 2], 3).frames, GREEDY_LISTING);
    check(runStringOp("level", "palindrome").frames, STRING_LISTING);
    check(runStringOp("abca", "palindrome").frames, STRING_LISTING);
    check(runStringOp("abc", "reverse").frames, STRING_LISTING);
  });
});

describe("array operations", () => {
  /** Plain reference model: the same operations written with Array.splice. */
  function model(start: number[], script: [string, ...number[]][]) {
    const a = [...start];
    for (const [op, x, y] of script) {
      if (op === "insert" && x >= 0 && x <= a.length && a.length < 16) a.splice(x, 0, y);
      else if (op === "delete" && x >= 0 && x < a.length) a.splice(x, 1);
      else if (op === "update" && x >= 0 && x < a.length) a[x] = y;
      else if (op === "swap" && x >= 0 && x < a.length && y >= 0 && y < a.length) [a[x], a[y]] = [a[y], a[x]];
    }
    return a;
  }
  it("matches Array.splice on 300 random operation scripts", () => {
    const r = rng(7);
    for (let n = 0; n < 300; n++) {
      const start = randArray(r, 8);
      const script: [string, ...number[]][] = Array.from({ length: randInt(r, 0, 7) }, () => {
        const op = ["insert", "delete", "update", "swap"][randInt(r, 0, 3)];
        return op === "delete" ? [op, randInt(r, -1, 9)] : [op, randInt(r, -1, 9), randInt(r, -5, 30)];
      });
      const text = script.map(([op, ...args]) => `${op} ${args.join(" ")}`).join(", ");
      expect(runArrayOps(start, text).result, `start ${JSON.stringify(start)} ops "${text}"`).toEqual(model(start, script));
    }
  });
  it("insert in the middle shifts exactly the values after the index", () => {
    const t = runArrayOps([10, 20, 30, 40], "insert 1 99");
    expect(t.result).toEqual([10, 99, 20, 30, 40]);
    expect(t.frames[t.frames.length - 1].stats.shifts).toBe(3);
  });
  it("delete shifts exactly the values after the index; deleting the last value shifts nothing", () => {
    expect(runArrayOps([10, 20, 30, 40], "delete 0").frames.at(-1)!.stats.shifts).toBe(3);
    expect(runArrayOps([10, 20, 30, 40], "delete 3").frames.at(-1)!.stats.shifts ?? 0).toBe(0);
  });
  it("search finds the first match, counts comparisons, and reports a miss", () => {
    const hit = runArrayOps([5, 7, 7, 9], "search 7");
    expect(hit.frames.at(-1)!.stats.comparisons).toBe(2);
    expect(hit.frames.at(-2)!.anchor).toBe("find-hit");
    const miss = runArrayOps([5, 7], "search 1");
    expect(miss.frames.at(-2)!.anchor).toBe("find-miss");
    expect(miss.frames.at(-1)!.stats.comparisons).toBe(2);
  });
  it("invalid operations leave the array unchanged and say so, instead of throwing", () => {
    const t = runArrayOps([1, 2, 3], "insert 9 1, delete -1, update 3 1, swap 0 5");
    expect(t.result).toEqual([1, 2, 3]);
    expect(t.frames.filter((f) => f.anchor.endsWith("-invalid")).length).toBe(4);
  });
  it("handles the empty array, duplicates and negatives", () => {
    expect(runArrayOps([], "").result).toEqual([]);
    expect(runArrayOps([], "delete 0, search 1, swap 0 0").result).toEqual([]);
    expect(runArrayOps([], "insert 0 -4, insert 1 -4").result).toEqual([-4, -4]);
    expect(runArrayOps([3, 3, 3], "delete 1").result).toEqual([3, 3]);
  });
  it("stops inserting at the 16-value visualizer limit instead of growing without bound", () => {
    const start = Array.from({ length: 16 }, (_, i) => i);
    const t = runArrayOps(start, "insert 0 99");
    expect(t.result).toEqual(start);
  });
  it("rejects bad input with InputError", () => {
    expect(() => runArrayOps([Number.NaN], "")).toThrow(InputError);
    expect(() => runArrayOps(Array.from({ length: 17 }, () => 1), "")).toThrow(InputError);
    expect(() => runArrayOps([1], "explode 1")).toThrow(InputError);
    expect(() => runArrayOps([1], "insert 1")).toThrow(InputError);
  });
});

describe("two pointers", () => {
  const brute = (a: number[], target: number) => { for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) if (a[i] + a[j] === target) return true; return false; };
  it("agrees with brute force on 400 random sorted arrays, and any pair it returns is valid", () => {
    const r = rng(11);
    for (let n = 0; n < 400; n++) {
      const a = randArray(r, 12).sort((x, y) => x - y), target = randInt(r, -12, 40);
      const res = runTwoPointers(a, target).result;
      expect(res !== null, `${JSON.stringify(a)} target ${target}`).toBe(brute(a, target));
      if (res) { expect(res[0]).toBeLessThan(res[1]); expect(a[res[0]] + a[res[1]]).toBe(target); }
    }
  });
  it("never does more than n − 1 comparisons", () => {
    const a = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    expect(runTwoPointers(a, 1000).frames.at(-1)!.stats.comparisons).toBeLessThanOrEqual(a.length - 1);
  });
  it("empty and single-element arrays find nothing", () => {
    expect(runTwoPointers([], 0).result).toBeNull();
    expect(runTwoPointers([4], 4).result).toBeNull();
  });
  it("rejects unsorted input and a non-finite target with InputError", () => {
    expect(() => runTwoPointers([3, 1, 2], 4)).toThrow(InputError);
    expect(() => runTwoPointers([1, 2], Number.NaN)).toThrow(InputError);
    expect(() => runTwoPointers([1, 2], Number.POSITIVE_INFINITY)).toThrow(InputError);
  });
});

describe("sliding window", () => {
  const brute = (a: number[], k: number) => { let best = -Infinity, start = 0; for (let i = 0; i + k <= a.length; i++) { const s = a.slice(i, i + k).reduce((x, y) => x + y, 0); if (s > best) { best = s; start = i; } } return { best, start }; };
  it("agrees with brute force on 400 random arrays and window sizes (first best window wins ties)", () => {
    const r = rng(23);
    for (let n = 0; n < 400; n++) {
      const a = randArray(r, 14, -8, 15); if (a.length === 0) continue;
      const k = randInt(r, 1, a.length);
      expect(runSlidingWindow(a, k).result, `${JSON.stringify(a)} k=${k}`).toEqual(brute(a, k));
    }
  });
  it("slides n − k times", () => {
    expect(runSlidingWindow([1, 2, 3, 4, 5, 6], 2).frames.at(-1)!.stats.slides).toBe(4);
    expect(runSlidingWindow([1, 2, 3], 3).frames.at(-1)!.stats.slides ?? 0).toBe(0);
  });
  it("rejects k that is not a whole number, is below 1, or is larger than the array", () => {
    expect(() => runSlidingWindow([1, 2, 3], 0)).toThrow(InputError);
    expect(() => runSlidingWindow([1, 2, 3], 1.5)).toThrow(InputError);
    expect(() => runSlidingWindow([1, 2, 3], 4)).toThrow(InputError);
    expect(() => runSlidingWindow([], 1)).toThrow(InputError);
  });
});

describe("greedy coin change", () => {
  /** Independent reference: breadth-first search over remaining amounts. */
  const minCoins = (coins: number[], amount: number): number | null => {
    const dist = new Map<number, number>([[0, 0]]); const q = [0];
    while (q.length) { const x = q.shift()!; for (const c of coins) { const y = x + c; if (y <= amount && !dist.has(y)) { dist.set(y, dist.get(x)! + 1); q.push(y); } } }
    return dist.get(amount) ?? null;
  };
  it("optimalCoinCount agrees with the BFS reference on 300 random coin sets", () => {
    const r = rng(31);
    for (let n = 0; n < 300; n++) {
      const coins = Array.from({ length: randInt(r, 1, 5) }, () => randInt(r, 1, 12)), amount = randInt(r, 0, 60);
      expect(optimalCoinCount(coins, amount), `${JSON.stringify(coins)} -> ${amount}`).toBe(minCoins(coins, amount));
    }
  });
  it("greedy picks always add up to the amount, and are never better than the optimum", () => {
    const r = rng(37);
    for (let n = 0; n < 300; n++) {
      const coins = Array.from({ length: randInt(r, 1, 5) }, () => randInt(r, 1, 12)), amount = randInt(r, 0, 60);
      const { picks, greedyCount, optimalCount } = runGreedyCoins(coins, amount).result;
      if (picks) { expect(picks.reduce((x, y) => x + y, 0)).toBe(amount); expect(greedyCount).toBe(picks.length); expect(optimalCount).not.toBeNull(); expect(greedyCount!).toBeGreaterThanOrEqual(optimalCount!); }
      else expect(greedyCount).toBeNull();
    }
  });
  it("shows the classic counter-example: coins 4, 3, 1 make 6 with three coins greedily but two optimally", () => {
    const res = runGreedyCoins([4, 3, 1], 6).result;
    expect(res).toEqual({ picks: [4, 1, 1], greedyCount: 3, optimalCount: 2 });
    expect(runGreedyCoins([4, 3, 1], 6).frames.at(-1)!.message).toMatch(/NOT optimal/);
  });
  it("is optimal for a standard coin system", () => {
    expect(runGreedyCoins([25, 10, 5, 1], 63).result).toEqual({ picks: [25, 25, 10, 1, 1, 1], greedyCount: 6, optimalCount: 6 });
  });
  it("reports failure when greedy gets stuck, even though no coin set can do better", () => {
    expect(runGreedyCoins([5, 2], 3).result).toEqual({ picks: null, greedyCount: null, optimalCount: null });
    expect(runGreedyCoins([5, 2], 3).frames.at(-1)!.anchor).toBe("fail");
  });
  it("greedy can fail where a solution exists", () => {
    // 5 then 3 then ... : coins 5,4: amount 8 -> greedy takes 5, leaves 3, stuck. optimal is 4+4.
    expect(runGreedyCoins([5, 4], 8).result).toEqual({ picks: null, greedyCount: null, optimalCount: 2 });
  });
  it("amount zero needs no coins", () => { expect(runGreedyCoins([1], 0).result).toEqual({ picks: [], greedyCount: 0, optimalCount: 0 }); });
  it("rejects bad coins and amounts with InputError", () => {
    expect(() => runGreedyCoins([], 5)).toThrow(InputError);
    expect(() => runGreedyCoins([0, 1], 5)).toThrow(InputError);
    expect(() => runGreedyCoins([-2, 1], 5)).toThrow(InputError);
    expect(() => runGreedyCoins([2.5], 5)).toThrow(InputError);
    expect(() => runGreedyCoins([1], -1)).toThrow(InputError);
    expect(() => runGreedyCoins([1], 501)).toThrow(InputError);
    expect(() => runGreedyCoins([1, 2, 3, 4, 5, 6, 7, 8, 9], 5)).toThrow(InputError);
  });
});

describe("strings", () => {
  it("reverse matches Array.reverse on 200 random words", () => {
    const r = rng(41); const alphabet = "abcXYZ019!?";
    for (let n = 0; n < 200; n++) {
      const word = Array.from({ length: randInt(r, 1, 14) }, () => alphabet[randInt(r, 0, alphabet.length - 1)]).join("");
      expect(runStringOp(word, "reverse").result.text, word).toBe([...word].reverse().join(""));
    }
  });
  it("palindrome matches the reference check on 200 random words, case-sensitively", () => {
    const r = rng(43);
    for (let n = 0; n < 200; n++) {
      const half = Array.from({ length: randInt(r, 0, 6) }, () => "abAB"[randInt(r, 0, 3)]).join("");
      const mid = ["", "x"][randInt(r, 0, 1)];
      const word = (half + mid + (r() < 0.7 ? [...half].reverse().join("") : half)) || "q";
      expect(runStringOp(word, "palindrome").result.palindrome, word).toBe(word === [...word].reverse().join(""));
    }
  });
  it("labels the cells with the characters", () => {
    const f = runStringOp("abc", "reverse").frames[0];
    expect(f.state.labels).toEqual(["a", "b", "c"]);
  });
  it("a palindrome stops at the first mismatch and so does less work", () => {
    expect(runStringOp("abxxxxxxxxxxba", "palindrome").frames.at(-1)!.stats.comparisons).toBe(7);
    expect(runStringOp("zbxxxxxxxxxxba", "palindrome").frames.at(-1)!.stats.comparisons).toBe(1);
  });
  it("single characters reverse to themselves and are palindromes", () => {
    expect(runStringOp("a", "reverse").result.text).toBe("a");
    expect(runStringOp("a", "palindrome").result.palindrome).toBe(true);
  });
  it("rejects empty, too long, space-containing text and wrong operation counts", () => {
    expect(() => runStringOp("", "reverse")).toThrow(InputError);
    expect(() => runStringOp("   ", "reverse")).toThrow(InputError);
    expect(() => runStringOp("a".repeat(15), "reverse")).toThrow(InputError);
    expect(() => runStringOp("a b", "reverse")).toThrow(InputError);
    expect(() => runStringOp("abc", "")).toThrow(InputError);
    expect(() => runStringOp("abc", "reverse, palindrome")).toThrow(InputError);
    expect(() => runStringOp("abc", "shuffle")).toThrow(InputError);
  });
});
