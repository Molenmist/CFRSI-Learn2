import type { SortState } from "@/engine/execution/sorting";
import type { SearchState } from "@/engine/execution/searching";

/** Normalised view model so one renderer serves sorting and searching. */
export interface ArrayView {
  array: number[];
  compare: number[];
  swapped: number[];
  sorted: number[];
  pivot: number | null;
  /** indices outside the active range are faded */
  active: [number, number] | null;
  faded: number[];
  found: number | null;
  current: number | null;
  markers: Record<string, number>;
  aux: number[] | null;
  auxCompare: number[];
  labels: string[] | null;
}

export function sortView(s: SortState): ArrayView {
  return { array: s.array, compare: s.compare, swapped: s.swapped, sorted: s.sorted, pivot: s.pivot, active: s.range, faded: [], found: null, current: null, markers: s.markers, aux: s.aux, auxCompare: s.auxCompare, labels: s.labels ?? null };
}

export function searchView(s: SearchState): ArrayView {
  const markers: Record<string, number> = {};
  // Labels that share an index are stacked by ArrayStage, so plain labels are enough.
  if (s.low !== null) markers.low = s.low;
  if (s.mid !== null) markers.mid = s.mid;
  if (s.high !== null) markers.high = s.high;
  if (s.current !== null) markers.i = s.current;
  return { array: s.array, compare: s.mid !== null && s.found === null ? [s.mid] : [], swapped: [], sorted: [], pivot: null, active: null, faded: s.eliminated, found: s.found, current: s.current, markers, aux: null, auxCompare: [], labels: null };
}
