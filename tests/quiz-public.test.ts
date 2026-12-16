import { describe, expect, it } from "vitest";
import { toPublicQuestion } from "@/lib/quiz/public";

describe("toPublicQuestion (answer leak protection)", () => {
  const row = {
    id: "q1",
    type: "MULTIPLE_CHOICE" as const,
    prompt: "Pick one",
    codeSnippet: null,
    options: ["x", "y"],
    section: "S",
    points: 2,
    // Fields that must never reach a client:
    answer: 1,
    explanation: "SECRET-EXPLANATION",
    skill: "SECRET-SKILL",
  };
  it("drops the answer, explanation and skill even when the source row contains them", () => {
    const json = JSON.stringify(toPublicQuestion(row));
    expect(json).not.toContain("SECRET-EXPLANATION");
    expect(json).not.toContain("SECRET-SKILL");
    expect(json).not.toContain("answer");
    expect(Object.keys(toPublicQuestion(row)).sort()).toEqual(["codeSnippet", "id", "options", "points", "prompt", "section", "type"]);
  });
  it("tolerates malformed options", () => {
    expect(toPublicQuestion({ ...row, options: { bad: true } }).options).toBeNull();
    expect(toPublicQuestion({ ...row, options: [1, "ok"] }).options).toEqual(["ok"]);
  });
});
