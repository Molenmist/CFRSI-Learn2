import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { ALGORITHM_GROUPS, ALGORITHM_LESSONS } from "@/content/dsa/algorithms";
import { checkTestCase } from "@/content/dsa/check";
import { missingAnchors } from "@/engine/execution/listing";
import { LANGUAGES } from "@/engine/visualization/types";
import { InputError } from "@/engine/execution/input";

const seed = readFileSync("prisma/data/roadmap.mjs", "utf8");
const knownProblems = new Set([...seed.matchAll(/'([a-z0-9-]+)'/g)].map((m) => m[1]));

describe("lesson registry", () => {
  it("has unique slugs and every lesson belongs to a listed group", () => {
    const slugs = ALGORITHM_LESSONS.map((l) => l.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(ALGORITHM_GROUPS.flatMap((g) => g.lessons).length).toBe(ALGORITHM_LESSONS.length);
  });

  describe.each(ALGORITHM_LESSONS.map((l) => [l.slug, l] as const))("%s", (_slug, l) => {
    it("has the required teaching content", () => {
      expect(l.concept.length).toBeGreaterThan(40);
      expect(l.useCases.length).toBeGreaterThanOrEqual(2);
      expect(l.steps.length).toBeGreaterThanOrEqual(3);
      for (const k of ["best", "average", "worst", "space"] as const) expect(l.complexity[k]).toMatch(/^O\(/);
      for (const lang of LANGUAGES) expect(l.listing[lang].code.length).toBeGreaterThan(30);
      expect(l.testCases.length).toBeGreaterThanOrEqual(4);
    });
    it("runs on its default input and every frame anchor resolves in all languages", () => {
      const run = l.run({ numbers: l.needsSorted ? [...l.defaultInput].sort((a, b) => a - b) : l.defaultInput, target: l.defaultTarget, ops: l.defaultOps, capacity: l.defaultCapacity, graph: l.defaultGraph ?? "", start: l.defaultStart ?? "", text: l.defaultText ?? "" });
      expect(run.trace.frames.length).toBeGreaterThan(2);
      const anchors = run.trace.frames.map((f) => f.anchor).filter((a) => a !== "done" || l.kind === "sort");
      expect(missingAnchors(l.listing, anchors)).toEqual({ pseudocode: [], javascript: [], python: [] });
      for (const f of run.trace.frames) { expect(typeof f.message).toBe("string"); expect(f.message.length).toBeGreaterThan(0); }
    });
    it("passes all of its own test cases", () => {
      for (const c of l.testCases) { const r = checkTestCase(l.slug, c); expect(r.ok, `${JSON.stringify(c)} -> ${r.got} (want ${r.want})`).toBe(true); }
    });
    it("only links to practice problems that exist in the seed data", () => {
      for (const p of l.practice) expect(knownProblems.has(p.slug), p.slug).toBe(true);
    });
    it("reports bad input as a friendly error, not a crash", () => {
      const bad = () => l.run({ numbers: ["slots", "tree", "graph"].includes(l.kind) ? [] : [Number.NaN], target: 0, ops: ["slots", "list", "tree", "heap"].includes(l.kind) ? "bogus 1" : "", capacity: l.kind === "slots" ? 3 : 0, graph: l.kind === "graph" ? "A-?" : "", start: l.defaultStart ?? "" });
      expect(bad).toThrow(InputError);
    });
  });
});
