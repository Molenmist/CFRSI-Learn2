export type NodeKind = "client" | "service" | "store" | "edge";
export type GraphNode = { id: string; label: string; x: number; y: number; kind?: NodeKind };
export type GraphDiagram = { type: "graph"; nodes: GraphNode[]; edges: [string, string][] };
export type BarsDiagram = { type: "bars"; values: number[] };
export type CellsDiagram = { type: "cells"; values: (string | number)[] };
export type Diagram = GraphDiagram | BarsDiagram | CellsDiagram;

export type Step = {
  title: string;
  caption: string;
  badge?: string;
  activeNodes?: string[];
  activeEdges?: [string, string][];
  activeBars?: number[];
  activeCells?: number[];
  dimCells?: number[];
  /** labels drawn under a cell, e.g. { 4: "mid" } */
  pointers?: Record<number, string>;
  /** replaces the diagram's cell values for this step (push/pop, insert...) */
  values?: (string | number)[];
};

export type Lesson = { diagram: Diagram; steps: Step[] };
export type LessonMeta = { slug: string; title: string; summary: string };
export type CourseModule = { slug: string; title: string; lessons: LessonMeta[] };
export type Course = { id: string; title: string; tagline: string; basePath: string; modules: CourseModule[] };
