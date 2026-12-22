import type { SimKey } from "@/engine/simulation/registry";
import type { SimState } from "@/engine/simulation/core";

export type SdGroup = "Fundamentals" | "Networking" | "Databases" | "Caching" | "Distributed systems" | "Architecture design";
export const SD_GROUPS: SdGroup[] = ["Fundamentals", "Networking", "Databases", "Caching", "Distributed systems", "Architecture design"];

/** [id, label, column, row, sub-label?]  Boxes are drawn in columns, left to right. */
export type NodeSpec = [string, string, number, number, string?];
/** [from, to, label?] */
export type LinkSpec = [string, string, string?];

export interface SdLesson {
  slug: string; title: string; group: SdGroup; summary: string;
  /** what it is and why it matters, in plain language */
  explanation: string[];
  diagram: { nodes: NodeSpec[]; links: LinkSpec[] };
  /** numbered steps of one request through the system */
  requestFlow: string[];
  components: { name: string; role: string }[];
  /** how data moves and where it is stored */
  dataFlow: string[];
  scalability: string[];
  failures: { scenario: string; effect: string; mitigation: string }[];
  tradeoffs: { choice: string; gain: string; cost: string }[];
  simulation: { key: SimKey; preset?: Record<string, string | number>; tryThis: string };
}

export const L = (l: SdLesson): SdLesson => l;

export function diagramState(d: SdLesson["diagram"]): SimState {
  return { nodes: d.nodes.map(([id, label, col, row, sub]) => ({ id, label, col, row, sub })), links: d.links.map(([from, to, label]) => ({ from, to, label })), readouts: [] };
}
