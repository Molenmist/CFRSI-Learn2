import { describe, expect, it } from "vitest";
import { GROWTH, crossover, formatBig, estimateSeconds, exactOperations, formatCount, formatDuration, operations, series } from "@/engine/complexity/growth";
import { countOps, measure } from "@/engine/complexity/measure";

describe("growth functions", () => {
  it("matches known values", () => {
    expect(operations("constant", 1e6)).toBe(1);
    expect(operations("log", 1024)).toBe(10);
    expect(operations("linear", 37)).toBe(37);
    expect(operations("nlogn", 8)).toBe(24);
    expect(operations("quadratic", 12)).toBe(144);
    expect(operations("exponential", 10)).toBe(1024);
    expect(operations("factorial", 10)).toBe(3628800);
  });
  it("handles edge cases", () => {
    expect(operations("log", 0)).toBe(0); expect(operations("log", 1)).toBe(0); expect(operations("nlogn", 1)).toBe(0);
    expect(operations("factorial", 0)).toBe(1); expect(operations("exponential", 0)).toBe(1);
    expect(operations("factorial", 171)).toBe(Infinity);
    expect(operations("exponential", 2000)).toBe(Infinity);
    expect(() => operations("linear", -1)).toThrow(RangeError);
    expect(() => operations("linear", NaN)).toThrow(RangeError);
    expect(() => operations("factorial", 2.5)).toThrow(RangeError);
  });
  it("is strictly ordered at n = 20", () => {
    const order = ["constant", "log", "linear", "nlogn", "quadratic", "exponential", "factorial"] as const;
    for (let i = 1; i < order.length; i++) expect(operations(order[i], 20)).toBeGreaterThan(operations(order[i - 1], 20));
  });
  it("doubling n behaves as the class predicts", () => {
    expect(operations("linear", 2000) / operations("linear", 1000)).toBe(2);
    expect(operations("quadratic", 2000) / operations("quadratic", 1000)).toBe(4);
    expect(operations("log", 2000) - operations("log", 1000)).toBeCloseTo(1, 10);
    expect(operations("exponential", 11) / operations("exponential", 10)).toBe(2);
  });
  it("exact values use bigint and agree with the float version", () => {
    expect(exactOperations("factorial", 25)).toBe(BigInt("15511210043330985984000000"));
    expect(exactOperations("exponential", 100)).toBe(BigInt(2) ** BigInt(100));
    expect(exactOperations("log", 8)).toBeNull();
    expect(exactOperations("linear", 2.5)).toBeNull();
    expect(Number(exactOperations("factorial", 15))).toBe(operations("factorial", 15));
  });
  it("crossover finds where classes overtake each other", () => {
    expect(crossover("quadratic", "linear")).toBe(2);
    expect(crossover("exponential", "quadratic")).toBe(5);
    expect(crossover("linear", "quadratic")).toBeNull();
    expect(crossover("factorial", "exponential")).toBe(4);
    expect(crossover("exponential", "factorial")).toBeNull();
  });
  it("series respects each curve's limit", () => {
    expect(series("factorial", 500)).toHaveLength(20);
    expect(series("linear", 50)).toHaveLength(50);
    expect(series("linear", 0)).toEqual([]);
    expect(GROWTH.every((g) => series(g.kind, g.maxN).every((p) => Number.isFinite(p.ops)))).toBe(true);
  });
});

describe("formatting and time estimates", () => {
  it("formats huge exact integers without losing the magnitude", () => {
    expect(formatBig(BigInt(1234))).toBe("1,234");
    expect(formatBig(BigInt(2) ** BigInt(100))).toBe("1.26 × 10^30");
    expect(formatBig(exactOperations("factorial", 1000)!)).toBe("4.02 × 10^2567");
  });
  it("formats counts", () => {
    expect(formatCount(7)).toBe("7"); expect(formatCount(2.5)).toBe("2.50");
    expect(formatCount(1234567)).toBe("1,234,567"); expect(formatCount(1e12)).toBe("1.00 × 10^12");
    expect(formatCount(Infinity)).toContain("more than");
  });
  it("formats durations and refuses absurd claims", () => {
    expect(formatDuration(0.5)).toBe("500.0 ms");
    expect(formatDuration(90)).toBe("1.5 minutes");
    expect(formatDuration(3.2e9 * 1)).toMatch(/years$/);
    expect(formatDuration(1e30)).toBe("longer than the age of the universe");
    expect(formatDuration(Infinity)).toBe("longer than the age of the universe");
    expect(formatDuration(1e-9)).toBe("under a microsecond");
  });
  it("estimates at 10^9 ops/s: 2^60 takes decades, not seconds", () => {
    expect(estimateSeconds(1e9, 1e9)).toBe(1);
    expect(estimateSeconds(operations("exponential", 60), 1e9) / 31557600).toBeGreaterThan(30);
    expect(() => estimateSeconds(1, 0)).toThrow(RangeError);
  });
});

describe("counted operations of real algorithms match theory", () => {
  it("linear search is n", () => { for (const n of [0, 1, 10, 1000]) expect(countOps("linear-search", n)).toBe(n); });
  it("binary search is floor(log2 n) + 1 for n ≥ 1", () => { for (const n of [1, 2, 7, 8, 1000, 1 << 16]) expect(countOps("binary-search", n)).toBe(Math.floor(Math.log2(n)) + 1); expect(countOps("binary-search", 0)).toBe(0); });
  it("bubble sort worst case is n(n−1)/2", () => { for (const n of [0, 1, 2, 10, 100]) expect(countOps("bubble-sort", n)).toBe(Math.max(0, (n * (n - 1)) / 2)); });
  it("merge sort stays within n·ceil(log2 n)", () => { for (const n of [2, 5, 64, 1000]) expect(countOps("merge-sort", n)).toBeLessThanOrEqual(n * Math.ceil(Math.log2(n))); expect(countOps("merge-sort", 1)).toBe(0); });
  it("measure uses the injected clock and validates input", () => {
    let t = 0; const m = measure("linear-search", [10, 20], () => (t += 5));
    expect(m).toEqual([{ n: 10, ops: 10, ms: 5 }, { n: 20, ops: 20, ms: 5 }]);
    expect(() => countOps("linear-search", -1)).toThrow(RangeError);
    expect(() => countOps("linear-search", 1.5)).toThrow(RangeError);
  });
});
