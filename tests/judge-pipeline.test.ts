import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  problem: { findUnique: vi.fn(), findFirst: vi.fn(), findMany: vi.fn() },
  testCase: { findMany: vi.fn() },
  submission: { create: vi.fn(), update: vi.fn() },
  contestProblem: { findMany: vi.fn() },
  problemStarter: { count: vi.fn() },
}));
vi.mock("@/lib/prisma", () => ({ prisma: db }));
vi.mock("@/lib/gamification/service", () => ({ awardXp: vi.fn(async () => undefined) }));

import { submitSolution, runAgainstPublicTests } from "@/lib/judge/pipeline";
import { getProblemDetail } from "@/lib/problems";

const saved = process.env.JUDGE_URL;
beforeEach(() => {
  vi.clearAllMocks();
  db.problem.findUnique.mockResolvedValue({ timeLimitMs: 2000, memoryLimitMb: 256 });
  db.testCase.findMany.mockResolvedValue([{ position: 1, isPublic: true, input: "1\n", expected: "1\n" }]);
  db.contestProblem.findMany.mockResolvedValue([]);
  db.problemStarter.count.mockResolvedValue(1);
});
afterEach(() => {
  if (saved === undefined) delete process.env.JUDGE_URL;
  else process.env.JUDGE_URL = saved;
});

describe("without a configured judge (Phase 3 not set up)", () => {
  it("submit fails with 503 JUDGE_UNAVAILABLE and records nothing", async () => {
    delete process.env.JUDGE_URL;
    await expect(submitSolution({ userId: "u", problemId: "p", language: "python", source: "print(1)" })).rejects.toMatchObject({ status: 503, code: "JUDGE_UNAVAILABLE" });
    expect(db.submission.create).not.toHaveBeenCalled();
  });
  it("run fails with 503 and never executes anything in-process", async () => {
    delete process.env.JUDGE_URL;
    await expect(runAgainstPublicTests("p", "python", "print(1)")).rejects.toMatchObject({ status: 503 });
  });
});

describe("language offered by the problem", () => {
  it("rejects a language the problem has no starter for, before touching the judge", async () => {
    process.env.JUDGE_URL = "http://judge.invalid";
    db.problemStarter.count.mockResolvedValue(0);
    await expect(submitSolution({ userId: "u", problemId: "p", language: "sql", source: "SELECT 1" })).rejects.toMatchObject({ status: 400, code: "UNSUPPORTED_LANGUAGE" });
    expect(db.submission.create).not.toHaveBeenCalled();
  });
});

describe("hidden test protection", () => {
  it("problem detail never selects test cases", async () => {
    db.problem.findFirst.mockResolvedValue({
      id: "p1", slug: "s", title: "T", description: "d", difficulty: "EASY", category: "ARRAYS", tags: [], inputFormat: "", outputFormat: "", constraints: "",
      samples: [], hints: [], editorial: null, timeComplexity: null, spaceComplexity: null, timeLimitMs: 1, memoryLimitMb: 1, relatedSlugs: [], starters: [],
    });
    await getProblemDetail("s");
    const select = db.problem.findFirst.mock.calls[0][0].select;
    expect(Object.keys(select)).not.toContain("testCases");
    expect(db.testCase.findMany).not.toHaveBeenCalled();
  });
  it("a problem inside a running contest is hidden from the public library", async () => {
    db.problem.findFirst.mockResolvedValue({
      id: "p1", slug: "s", title: "T", description: "d", difficulty: "EASY", category: "ARRAYS", tags: [], inputFormat: "", outputFormat: "", constraints: "",
      samples: [], hints: ["h"], editorial: "E", timeComplexity: null, spaceComplexity: null, timeLimitMs: 1, memoryLimitMb: 1, relatedSlugs: [], starters: [],
    });
    db.contestProblem.findMany.mockResolvedValue([{ problemId: "p1" }]);
    expect(await getProblemDetail("s")).toBeNull();
    const forContest = await getProblemDetail("s", { includeLocked: true, showEditorial: false });
    expect(forContest?.editorial).toBeNull();
    expect(forContest?.hints).toEqual([]);
  });
});
