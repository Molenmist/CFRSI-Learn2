/**
 * Counts the operations real algorithms perform (deterministic, testable) and optionally times them.
 * Counted operations match theory exactly; wall-clock time does not, which is the point of the lab.
 */
export type Measured = "constant" | "linear-search" | "binary-search" | "merge-sort" | "bubble-sort";

export interface Measurement { n: number; ops: number; ms: number | null }

/** Worst-case inputs: absent target for searches, reverse-sorted for sorts. */
export function countOps(algo: Measured, n: number): number {
  if (!Number.isInteger(n) || n < 0) throw new RangeError("n must be a non-negative integer");
  switch (algo) {
    case "constant": return 1;
    case "linear-search": { let c = 0; for (let i = 0; i < n; i++) c++; return c; }
    case "binary-search": { let lo = 0, hi = n - 1, c = 0; while (lo <= hi) { c++; const mid = (lo + hi) >> 1; if (mid < n) lo = mid + 1; else hi = mid - 1; } return c; }
    case "bubble-sort": { const a = Array.from({ length: n }, (_, i) => n - i); let c = 0; for (let i = 0; i < n - 1; i++) for (let j = 0; j < n - i - 1; j++) { c++; if (a[j] > a[j + 1]) [a[j], a[j + 1]] = [a[j + 1], a[j]]; } return c; }
    case "merge-sort": {
      let c = 0;
      const sort = (a: number[]): number[] => {
        if (a.length < 2) return a;
        const m = a.length >> 1, l = sort(a.slice(0, m)), r = sort(a.slice(m)), out: number[] = [];
        let i = 0, j = 0;
        while (i < l.length && j < r.length) { c++; out.push(l[i] <= r[j] ? l[i++] : r[j++]); }
        return out.concat(l.slice(i), r.slice(j));
      };
      sort(Array.from({ length: n }, (_, i) => n - i));
      return c;
    }
  }
}

/** Counts and times. `now` is injectable so tests stay deterministic. */
export function measure(algo: Measured, sizes: number[], now: () => number = () => performance.now()): Measurement[] {
  return sizes.map((n) => { const t0 = now(); const ops = countOps(algo, n); return { n, ops, ms: Math.max(0, now() - t0) }; });
}
