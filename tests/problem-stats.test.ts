import { describe, expect, it } from "vitest";
import { computeProblemStats } from "@/lib/judge/stats";

describe("computeProblemStats", () => {
  it("returns zeros for no submissions", () => {
    expect(computeProblemStats([])).toEqual({ totalSubmissions: 0, acceptedSubmissions: 0, accuracyPercent: 0, solvedProblemIds: [] });
  });
  it("counts distinct solved problems and accuracy", () => {
    const r = computeProblemStats([
      { problemId: "a", status: "WRONG_ANSWER" },
      { problemId: "a", status: "ACCEPTED" },
      { problemId: "a", status: "ACCEPTED" },
      { problemId: "b", status: "RUNTIME_ERROR" },
    ]);
    expect(r.solvedProblemIds).toEqual(["a"]);
    expect(r.totalSubmissions).toBe(4);
    expect(r.accuracyPercent).toBe(50);
  });
  it("ignores pending, running and internal errors", () => {
    const r = computeProblemStats([
      { problemId: "a", status: "PENDING" },
      { problemId: "a", status: "RUNNING" },
      { problemId: "a", status: "INTERNAL_ERROR" },
      { problemId: "a", status: "ACCEPTED" },
    ]);
    expect(r.totalSubmissions).toBe(1);
    expect(r.accuracyPercent).toBe(100);
  });
});
