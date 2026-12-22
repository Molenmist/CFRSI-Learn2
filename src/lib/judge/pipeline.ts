import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ServiceError } from "@/lib/service-error";
import { getJudgeBackend } from "@/lib/judge/client";
import { judgeTests, toStoredResults } from "@/lib/judge/verdict";
import type { JudgeLanguage, JudgeOutcome } from "@/lib/judge/types";
import { loadTestsForJudging } from "@/lib/problems";
import { awardXp } from "@/lib/gamification/service";
import { problemXp } from "@/lib/gamification/rules";

function requireBackend() {
  const backend = getJudgeBackend();
  if (!backend) {
    throw new ServiceError(
      503,
      "JUDGE_UNAVAILABLE",
      "Code execution is not configured on this server. Start the judge service and set JUDGE_URL and JUDGE_TOKEN (see the Phase 3 section of the README).",
    );
  }
  return backend;
}

async function loadProblemLimits(problemId: string) {
  const p = await prisma.problem.findUnique({ where: { id: problemId }, select: { timeLimitMs: true, memoryLimitMb: true } });
  if (!p) throw new ServiceError(404, "NOT_FOUND", "Problem not found.");
  return p;
}

/** A problem only accepts languages it ships a starter for (SQL problems must not be answered in Python, and so on). */
async function assertLanguageOffered(problemId: string, language: JudgeLanguage) {
  const n = await prisma.problemStarter.count({ where: { problemId, language } });
  if (n === 0) throw new ServiceError(400, "UNSUPPORTED_LANGUAGE", "This problem is not available in that language.");
}

/** "Run": public tests only, nothing is stored. */
export async function runAgainstPublicTests(problemId: string, language: JudgeLanguage, source: string): Promise<JudgeOutcome> {
  const backend = requireBackend();
  await assertLanguageOffered(problemId, language);
  const [limits, tests] = await Promise.all([loadProblemLimits(problemId), loadTestsForJudging(problemId, true)]);
  if (tests.length === 0) throw new ServiceError(409, "NO_TESTS", "This problem has no public tests.");
  return judgeTests({ backend, language, source, tests, timeLimitMs: limits.timeLimitMs, memoryLimitMb: limits.memoryLimitMb });
}

export interface SubmitInput {
  userId: string;
  problemId: string;
  language: JudgeLanguage;
  source: string;
  contest?: { id: string; mode: "LIVE" | "VIRTUAL" };
  /** The instant used for any deadline check. It is stored as the submission time. */
  receivedAt?: Date;
}

/**
 * "Submit": public and hidden tests. The Submission row is created first with the receipt time, so a contest
 * deadline is decided by when the request arrived, not by how long judging takes.
 */
export async function submitSolution(input: SubmitInput) {
  const backend = requireBackend();
  await assertLanguageOffered(input.problemId, input.language);
  const [limits, tests] = await Promise.all([loadProblemLimits(input.problemId), loadTestsForJudging(input.problemId, false)]);
  if (tests.length === 0) throw new ServiceError(409, "NO_TESTS", "This problem has no tests.");

  const row = await prisma.submission.create({
    data: {
      userId: input.userId, problemId: input.problemId, language: input.language, sourceCode: input.source,
      status: "RUNNING", totalTests: tests.length, createdAt: input.receivedAt ?? new Date(),
      contestId: input.contest?.id ?? null, contestMode: input.contest?.mode ?? null,
    },
    select: { id: true },
  });

  let outcome: JudgeOutcome;
  try {
    outcome = await judgeTests({ backend, language: input.language, source: input.source, tests, timeLimitMs: limits.timeLimitMs, memoryLimitMb: limits.memoryLimitMb });
  } catch {
    await prisma.submission.update({ where: { id: row.id }, data: { status: "INTERNAL_ERROR" } });
    throw new ServiceError(500, "INTERNAL_ERROR", "The judge failed. Your submission was recorded as an internal error and is not counted against you.");
  }

  await prisma.submission.update({
    where: { id: row.id },
    data: {
      status: outcome.status, runtimeMs: outcome.runtimeMs, memoryKb: outcome.memoryKb,
      passedTests: outcome.passedTests, totalTests: outcome.totalTests,
      testResults: toStoredResults(outcome.tests) as unknown as Prisma.InputJsonValue,
    },
  });
  if (outcome.status === "ACCEPTED") {
    const pr = await prisma.problem.findUnique({ where: { id: input.problemId }, select: { difficulty: true } });
    // One award per problem, whichever language or how many times it is solved.
    await awardXp(input.userId, "problem", input.problemId, problemXp(pr?.difficulty ?? "EASY"));
  }
  return { submissionId: row.id, outcome };
}
