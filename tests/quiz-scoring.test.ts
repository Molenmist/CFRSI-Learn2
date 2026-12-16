import { describe, expect, it } from "vitest";
import {
  buildReport,
  deadlineState,
  gradeAnswer,
  normalizeBlank,
  normalizeOutput,
  orderQuestionIds,
  scoreAttempt,
  shuffle,
  type GradableQuestion,
} from "@/lib/quiz/scoring";

const q = (over: Partial<GradableQuestion> & { id: string }): GradableQuestion => ({
  type: "MULTIPLE_CHOICE",
  prompt: "p",
  options: ["a", "b", "c"],
  answer: 1,
  explanation: "because",
  points: 1,
  section: null,
  skill: null,
  ...over,
});

const mc = q({ id: "mc", answer: 1 });
const tf = q({ id: "tf", type: "TRUE_FALSE", options: null, answer: true });
const fb = q({ id: "fb", type: "FILL_BLANK", options: null, answer: ["flex", "display: flex"] });
const out = q({ id: "out", type: "OUTPUT_PREDICTION", options: null, answer: ["3\n4"] });

describe("gradeAnswer", () => {
  it("grades multiple choice by index and never coerces types", () => {
    expect(gradeAnswer(mc, 1)).toBe(true);
    expect(gradeAnswer(mc, 0)).toBe(false);
    expect(gradeAnswer(mc, "1")).toBe(false);
    expect(gradeAnswer(mc, 1.5)).toBe(false);
  });
  it("grades true/false strictly", () => {
    expect(gradeAnswer(tf, true)).toBe(true);
    expect(gradeAnswer(tf, false)).toBe(false);
    expect(gradeAnswer(tf, "true")).toBe(false);
  });
  it("ignores case and extra whitespace for fill in the blank, and accepts any listed variant", () => {
    expect(gradeAnswer(fb, "  FLEX ")).toBe(true);
    expect(gradeAnswer(fb, "display:   flex")).toBe(true);
    expect(gradeAnswer(fb, "display: flex")).toBe(true);
    expect(gradeAnswer(fb, "grid")).toBe(false);
  });
  it("output prediction is case sensitive and ignores trailing whitespace", () => {
    expect(gradeAnswer(out, "3\n4  \n\n")).toBe(true);
    expect(gradeAnswer(out, "3\r\n4")).toBe(true);
    expect(gradeAnswer(out, "3 4")).toBe(false);
  });
  it("treats missing and blank answers as incorrect", () => {
    expect(gradeAnswer(mc, undefined)).toBe(false);
    expect(gradeAnswer(mc, null)).toBe(false);
    expect(gradeAnswer(fb, "   ")).toBe(false);
  });
  it("normalisers behave", () => {
    expect(normalizeBlank("  A   B ")).toBe("a b");
    expect(normalizeOutput("x \ny\n\n")).toBe("x\ny");
  });
});

describe("scoreAttempt", () => {
  const all = [mc, tf, fb, out];
  it("handles no answers", () => {
    const s = scoreAttempt(all, {}, 70);
    expect(s.pointsEarned).toBe(0);
    expect(s.pointsPossible).toBe(4);
    expect(s.scorePercent).toBe(0);
    expect(s.passed).toBe(false);
    expect(s.results.every((r) => !r.answered)).toBe(true);
  });
  it("handles all correct", () => {
    const s = scoreAttempt(all, { mc: 1, tf: true, fb: "flex", out: "3\n4" }, 70);
    expect(s.scorePercent).toBe(100);
    expect(s.passed).toBe(true);
  });
  it("applies the pass mark inclusively", () => {
    const s = scoreAttempt(all, { mc: 1, tf: true, fb: "x", out: "x" }, 50);
    expect(s.scorePercent).toBe(50);
    expect(s.passed).toBe(true);
    expect(scoreAttempt(all, { mc: 1, tf: true, fb: "x", out: "x" }, 51).passed).toBe(false);
  });
  it("weights questions by points", () => {
    const heavy = q({ id: "h", answer: 0, points: 3 });
    const s = scoreAttempt([heavy, mc], { h: 0 }, 70);
    expect(s.pointsEarned).toBe(3);
    expect(s.pointsPossible).toBe(4);
    expect(s.scorePercent).toBe(75);
  });
  it("never passes a quiz with no questions", () => {
    const s = scoreAttempt([], {}, 0);
    expect(s.passed).toBe(false);
    expect(s.scorePercent).toBe(0);
  });
  it("ignores answers for unknown question ids", () => {
    const s = scoreAttempt([mc], { mc: 1, ghost: 5 }, 70);
    expect(s.results).toHaveLength(1);
  });
});

describe("deadlineState (timeouts)", () => {
  const exp = new Date("2026-01-01T00:10:00Z");
  it("is OPEN with no deadline", () => expect(deadlineState(null, new Date(), 0)).toBe("OPEN"));
  it("is OPEN exactly at the deadline", () => expect(deadlineState(exp, exp, 5000)).toBe("OPEN"));
  it("is GRACE inside the grace window", () => expect(deadlineState(exp, new Date(exp.getTime() + 5000), 5000)).toBe("GRACE"));
  it("is EXPIRED after the grace window", () => expect(deadlineState(exp, new Date(exp.getTime() + 5001), 5000)).toBe("EXPIRED"));
});

describe("ordering", () => {
  const qs = [
    { id: "a1", section: "A", position: 1 },
    { id: "a2", section: "A", position: 2 },
    { id: "b1", section: "B", position: 3 },
    { id: "b2", section: "B", position: 4 },
  ];
  it("keeps the authored order when shuffling is off", () => {
    expect(orderQuestionIds(qs, false)).toEqual(["a1", "a2", "b1", "b2"]);
  });
  it("shuffles only inside sections and keeps section order", () => {
    for (let i = 0; i < 20; i++) {
      const ids = orderQuestionIds(qs, true, Math.random);
      expect(ids.slice(0, 2).sort()).toEqual(["a1", "a2"]);
      expect(ids.slice(2).sort()).toEqual(["b1", "b2"]);
    }
  });
  it("shuffle returns a permutation and does not mutate the input", () => {
    const input = [1, 2, 3, 4, 5];
    const copy = input.slice();
    expect(shuffle(input).sort()).toEqual(copy);
    expect(input).toEqual(copy);
  });
});

describe("buildReport", () => {
  it("breaks scores down by section and skill and lists weak skills", () => {
    const qs = [
      q({ id: "1", answer: 0, section: "Web", skill: "HTML" }),
      q({ id: "2", answer: 0, section: "Web", skill: "CSS" }),
      q({ id: "3", answer: 0, section: "JS", skill: "CSS" }),
    ];
    const s = scoreAttempt(qs, { "1": 0 }, 70);
    const r = buildReport(s.results);
    expect(r.sections.find((x) => x.name === "Web")?.percent).toBe(50);
    expect(r.sections.find((x) => x.name === "JS")?.percent).toBe(0);
    expect(r.skills.find((x) => x.name === "HTML")?.percent).toBe(100);
    expect(r.weakestSkills).toEqual(["CSS"]);
    expect(r.unanswered).toBe(2);
  });
});
