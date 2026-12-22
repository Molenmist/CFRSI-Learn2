/**
 * Shared frame model. Every algorithm in src/engine/execution emits a Trace: an ordered list of
 * Frames. A Frame is a complete snapshot (state, variables, counters, code anchor), so playback is
 * just "show frame N" and can never drift from the algorithm that produced it.
 */
export type Scalar = string | number | boolean | null;
export type VarValue = Scalar | Scalar[];
export type Vars = Record<string, VarValue>;

export interface Frame<S> {
  /** Named code position. Resolved to a line per language through a CodeListing. */
  anchor: string;
  /** Plain-language description of what is happening in this step. */
  message: string;
  /** Variables as they are at this step (shown in the variable inspector). */
  vars: Vars;
  /** Running operation counters, e.g. comparisons and swaps, up to and including this frame. */
  stats: Record<string, number>;
  /** Visualizer-specific snapshot. Always a deep copy, never shared between frames. */
  state: S;
}

export interface Trace<S, R = unknown> {
  algorithm: string;
  frames: Frame<S>[];
  result: R;
}

export interface Listing {
  code: string;
  /** anchor name -> 1-based line numbers to highlight */
  anchors: Record<string, number[]>;
}

export interface CodeListing {
  pseudocode: Listing;
  javascript: Listing;
  python: Listing;
}

export type Language = keyof CodeListing;
export const LANGUAGES: Language[] = ["pseudocode", "javascript", "python"];
