/** Growth functions for the Big-O lab. Pure and deterministic. */
export type GrowthKind = "constant" | "log" | "linear" | "nlogn" | "quadratic" | "exponential" | "factorial";

export interface GrowthInfo { kind: GrowthKind; label: string; formula: string; color: string; example: string; maxN: number }

/** maxN keeps the numbers meaningful: beyond it the value overflows doubles or is absurd. */
export const GROWTH: GrowthInfo[] = [
  { kind: "constant", label: "O(1)", formula: "1", color: "#0f766e", example: "Reading arr[i], push on a stack", maxN: 1000 },
  { kind: "log", label: "O(log n)", formula: "log₂ n", color: "#0369a1", example: "Binary search", maxN: 1000 },
  { kind: "linear", label: "O(n)", formula: "n", color: "#4d7c0f", example: "Linear search, one pass over an array", maxN: 1000 },
  { kind: "nlogn", label: "O(n log n)", formula: "n · log₂ n", color: "#a16207", example: "Merge sort, heap sort", maxN: 1000 },
  { kind: "quadratic", label: "O(n²)", formula: "n²", color: "#c2410c", example: "Bubble, selection and insertion sort", maxN: 1000 },
  { kind: "exponential", label: "O(2ⁿ)", formula: "2ⁿ", color: "#be123c", example: "Naive recursive Fibonacci, all subsets", maxN: 60 },
  { kind: "factorial", label: "O(n!)", formula: "n!", color: "#7e22ce", example: "Trying every ordering (brute-force travelling salesman)", maxN: 20 },
];

export const growthInfo = (k: GrowthKind): GrowthInfo => GROWTH.find((g) => g.kind === k)!;

function assertN(n: number) {
  if (!Number.isFinite(n) || n < 0) throw new RangeError("n must be a non-negative finite number");
}

/** Number of basic operations for input size n. Returns Infinity if a double overflows. */
export function operations(kind: GrowthKind, n: number): number {
  assertN(n);
  switch (kind) {
    case "constant": return 1;
    case "log": return n <= 1 ? 0 : Math.log2(n);
    case "linear": return n;
    case "nlogn": return n <= 1 ? 0 : n * Math.log2(n);
    case "quadratic": return n * n;
    case "exponential": return 2 ** n;
    case "factorial": {
      if (!Number.isInteger(n)) throw new RangeError("n! needs an integer n");
      let f = 1;
      for (let i = 2; i <= n; i++) { f *= i; if (!Number.isFinite(f)) return Infinity; }
      return f;
    }
  }
}

/** Exact integer value where one exists (not for log or n log n). */
export function exactOperations(kind: GrowthKind, n: number): bigint | null {
  assertN(n);
  if (!Number.isInteger(n)) return null;
  const b = BigInt(n);
  switch (kind) {
    case "constant": return BigInt(1);
    case "linear": return b;
    case "quadratic": return b * b;
    case "exponential": return BigInt(2) ** b;
    case "factorial": { let f = BigInt(1); for (let i = BigInt(2); i <= b; i++) f *= i; return f; }
    default: return null;
  }
}

/** Compact text: 1,234 / 1.23e+12 / "more than 10³⁰⁸". */
export function formatCount(x: number): string {
  if (x === Infinity) return "more than 1.8 × 10³⁰⁸";
  if (x < 1000) return Number.isInteger(x) ? String(x) : x.toFixed(2);
  if (x < 1e9) return Math.round(x).toLocaleString("en-US");
  return x.toExponential(2).replace("e+", " × 10^");
}

/** Compact text for exact integers of any size: 12,345 / 1.07 × 10^301. */
export function formatBig(b: bigint): string {
  const s = b.toString();
  if (s.length <= 12) return Number(b).toLocaleString("en-US");
  return `${s[0]}.${s.slice(1, 3)} × 10^${s.length - 1}`;
}

const UNITS: [number, string][] = [[31557600, "year"], [86400, "day"], [3600, "hour"], [60, "minute"], [1, "second"]];
export const UNIVERSE_AGE_SECONDS = 4.35e17;

/** Time at a given operation rate. Honest about scale: beyond the age of the universe says so. */
export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds > UNIVERSE_AGE_SECONDS) return "longer than the age of the universe";
  if (seconds < 1e-6) return "under a microsecond";
  if (seconds < 1e-3) return `${(seconds * 1e6).toFixed(1)} µs`;
  if (seconds < 1) return `${(seconds * 1e3).toFixed(1)} ms`;
  for (const [size, name] of UNITS) if (seconds >= size) { const v = seconds / size; const r = v >= 100 ? Math.round(v).toLocaleString("en-US") : v.toFixed(1); return `${r} ${name}${r === "1.0" ? "" : "s"}`; }
  return `${seconds.toFixed(2)} s`;
}

export const estimateSeconds = (ops: number, opsPerSecond: number): number => {
  if (!(opsPerSecond > 0)) throw new RangeError("opsPerSecond must be positive");
  return ops / opsPerSecond;
};

/**
 * Smallest n from which `a` costs strictly more than `b` for every larger n up to the limit, i.e. where
 * `a` overtakes `b` for good. Early blips (2ⁿ briefly beats n² at n = 1) are ignored. Null if it never does.
 */
export function crossover(a: GrowthKind, b: GrowthKind, maxN = 1000): number | null {
  const lim = Math.min(maxN, growthInfo(a).maxN, growthInfo(b).maxN);
  let n = lim;
  while (n >= 1 && operations(a, n) > operations(b, n)) n--;
  return n === lim ? null : n + 1;
}

/** Points for a chart. Stops at the curve's maxN so curves never show meaningless overflow. */
export function series(kind: GrowthKind, upTo: number): { n: number; ops: number }[] {
  const lim = Math.min(Math.floor(upTo), growthInfo(kind).maxN);
  return Array.from({ length: Math.max(0, lim) }, (_, i) => ({ n: i + 1, ops: operations(kind, i + 1) }));
}
