import { beforeEach, describe, expect, it, vi } from "vitest";

// These tests mock Prisma. They verify service behaviour (no answer leaks, attempt limits, ownership, timeouts)
// but do not exercise a real database. Run them with `npm test`.
const db = vi.hoisted(() => {
  const m = {
    quiz: { findFirst: vi.fn() },
    quizAttempt: { findFirst: vi.fn(), findMany: vi.fn(), findUnique: vi.fn(), count: vi.fn(), create: vi.fn(), update: vi.fn() },
    quizQuestion: { findMany: vi.fn() },
    $executeRaw: vi.fn(async () => 1),
    $transaction: vi.fn(),
  };
  m.$transaction.mockImplementation(async (fn: (tx: unknown) => unknown) => fn(m));
  return m;
});
vi.mock("@/lib/prisma", () => ({ prisma: db }));
vi.mock("@/lib/gamification/service", () => ({ awardXp: vi.fn(async () => undefined) }));

import { startAttempt, submitAttempt, getAttemptView } from "@/lib/quiz/service";

const secretRow = (id: string, over: Record<string, unknown> = {}) => ({
  id, type: "MULTIPLE_CHOICE", prompt: `Question ${id}`, codeSnippet: null, options: ["a", "b"], section: null, skill: "SECRET-SKILL",
  points: 1, position: 1, answer: 1, explanation: "SECRET-EXPLANATION", ...over,
});
const quiz = { id: "quiz1", timeLimitSec: 600, maxAttempts: 3, passMarkPercent: 70, shuffleQuestions: true };

beforeEach(() => {
  vi.clearAllMocks();
  db.$transaction.mockImplementation(async (fn: (tx: unknown) => unknown) => fn(db));
  db.quizAttempt.findMany.mockResolvedValue([]);
  db.quizAttempt.findFirst.mockResolvedValue(null);
  db.quizAttempt.count.mockResolvedValue(0);
  db.quizQuestion.findMany.mockResolvedValue([secretRow("q1"), secretRow("q2", { position: 2 })]);
  db.quizAttempt.create.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({ id: "att1", quizId: "quiz1", ...data }));
});

describe("startAttempt", () => {
  it("never returns answers, explanations or skills, even if the database rows contain them", async () => {
    db.quiz.findFirst.mockResolvedValue(quiz);
    const started = await startAttempt("user1", "js-basics");
    const json = JSON.stringify(started);
    expect(json).not.toContain("SECRET-EXPLANATION");
    expect(json).not.toContain("SECRET-SKILL");
    expect(json).not.toContain('"answer"');
    expect(started.questions).toHaveLength(2);
  });
  it("sets a server-side deadline from the time limit", async () => {
    db.quiz.findFirst.mockResolvedValue(quiz);
    const before = Date.now();
    const started = await startAttempt("user1", "js-basics");
    expect(started.expiresAt!.getTime()).toBeGreaterThanOrEqual(before + 599_000);
  });
  it("refuses a new attempt once the limit is used", async () => {
    db.quiz.findFirst.mockResolvedValue(quiz);
    db.quizAttempt.count.mockResolvedValue(3);
    await expect(startAttempt("user1", "js-basics")).rejects.toMatchObject({ code: "ATTEMPT_LIMIT", status: 409 });
    expect(db.quizAttempt.create).not.toHaveBeenCalled();
  });
  it("resumes an open attempt instead of creating another", async () => {
    db.quiz.findFirst.mockResolvedValue(quiz);
    db.quizAttempt.findFirst.mockResolvedValue({ id: "open1", quizId: "quiz1", questionOrder: ["q2", "q1"], expiresAt: null });
    const started = await startAttempt("user1", "js-basics");
    expect(started.resumed).toBe(true);
    expect(started.questions.map((q) => q.id)).toEqual(["q2", "q1"]);
    expect(db.quizAttempt.create).not.toHaveBeenCalled();
  });
  it("404s for an unpublished or missing quiz", async () => {
    db.quiz.findFirst.mockResolvedValue(null);
    await expect(startAttempt("user1", "nope")).rejects.toMatchObject({ status: 404 });
  });
});

describe("submitAttempt", () => {
  const attemptRow = (over: Record<string, unknown> = {}) => ({
    id: "att1", userId: "user1", quizId: "quiz1", status: "IN_PROGRESS", expiresAt: new Date(Date.now() + 60_000),
    questionOrder: ["q1", "q2"], quiz: { passMarkPercent: 50 }, ...over,
  });
  beforeEach(() => {
    db.quizAttempt.update.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({ id: "att1", ...data }));
  });

  it("hides other users' attempts behind a 404", async () => {
    db.quizAttempt.findUnique.mockResolvedValue(attemptRow({ userId: "someone-else" }));
    await expect(submitAttempt("user1", "att1", { q1: 1 })).rejects.toMatchObject({ status: 404 });
    expect(db.quizAttempt.update).not.toHaveBeenCalled();
  });
  it("scores on the server and ignores answers for unknown questions", async () => {
    db.quizAttempt.findUnique.mockResolvedValue(attemptRow());
    await submitAttempt("user1", "att1", { q1: 1, ghost: 4 });
    const data = db.quizAttempt.update.mock.calls[0][0].data;
    expect(data.status).toBe("SUBMITTED");
    expect(data.pointsEarned).toBe(1);
    expect(data.scorePercent).toBe(50);
    expect(Object.keys(data.answers)).toEqual(["q1"]);
  });
  it("records a timeout with zero score when the deadline plus grace has passed", async () => {
    db.quizAttempt.findUnique.mockResolvedValue(attemptRow({ expiresAt: new Date(Date.now() - 60_000) }));
    const r = await submitAttempt("user1", "att1", { q1: 1, q2: 1 });
    const data = db.quizAttempt.update.mock.calls[0][0].data;
    expect(r.timedOut).toBe(true);
    expect(data.status).toBe("TIMED_OUT");
    expect(data.scorePercent).toBe(0);
  });
  it("accepts a submission inside the grace window", async () => {
    db.quizAttempt.findUnique.mockResolvedValue(attemptRow({ expiresAt: new Date(Date.now() - 1000) }));
    const r = await submitAttempt("user1", "att1", { q1: 1 });
    expect(r.timedOut).toBe(false);
  });
  it("rejects a second submission", async () => {
    db.quizAttempt.findUnique.mockResolvedValue(attemptRow({ status: "SUBMITTED" }));
    await expect(submitAttempt("user1", "att1", {})).rejects.toMatchObject({ code: "ALREADY_SUBMITTED" });
  });
});

describe("getAttemptView", () => {
  it("returns no results or explanations while the attempt is in progress", async () => {
    db.quizAttempt.findUnique.mockResolvedValue({
      id: "att1", userId: "user1", quizId: "quiz1", status: "IN_PROGRESS", expiresAt: new Date(Date.now() + 60_000), questionOrder: ["q1"],
      results: [{ explanation: "SECRET-EXPLANATION" }], quiz: { slug: "s", title: "T", kind: "QUIZ", passMarkPercent: 70 },
    });
    const view = await getAttemptView("user1", "att1");
    expect(view.state).toBe("IN_PROGRESS");
    expect(JSON.stringify(view)).not.toContain("SECRET-EXPLANATION");
  });
});
