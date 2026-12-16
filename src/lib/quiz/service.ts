import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { advisoryLock } from "@/lib/db-lock";
import { ServiceError } from "@/lib/service-error";
import { awardXp } from "@/lib/gamification/service";
import { XP } from "@/lib/gamification/rules";
import { toPublicQuestion, type PublicQuestion } from "@/lib/quiz/public";
import {
  buildReport,
  deadlineState,
  orderQuestionIds,
  scoreAttempt,
  type AnswerValue,
  type GradableQuestion,
  type QuestionResult,
  type QuestionType,
} from "@/lib/quiz/scoring";

export const GRACE_MS = 5000;
type Tx = Prisma.TransactionClient;

function stringArray(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
}

type FullQuestionRow = {
  id: string; type: QuestionType; prompt: string; options: unknown; answer: unknown; explanation: string;
  points: number; section: string | null; skill: string | null;
};

function toGradable(row: FullQuestionRow): GradableQuestion {
  return {
    id: row.id, type: row.type, prompt: row.prompt, options: row.type === "MULTIPLE_CHOICE" ? stringArray(row.options) : null,
    answer: row.answer, explanation: row.explanation, points: row.points, section: row.section, skill: row.skill,
  };
}

// ------------------------------------------------------------------ listing and overview (no answers)

export async function listQuizzes(kind: "QUIZ" | "ASSESSMENT", userId: string | null) {
  const quizzes = await prisma.quiz.findMany({
    where: { published: true, kind },
    orderBy: { title: "asc" },
    select: {
      id: true, slug: true, title: true, description: true, topic: true, timeLimitSec: true,
      passMarkPercent: true, maxAttempts: true, _count: { select: { questions: true } },
    },
  });
  const best = new Map<string, number>();
  if (userId && quizzes.length) {
    const attempts = await prisma.quizAttempt.findMany({
      where: { userId, quizId: { in: quizzes.map((q) => q.id) }, status: "SUBMITTED" },
      select: { quizId: true, scorePercent: true },
    });
    for (const a of attempts) if (a.scorePercent !== null) best.set(a.quizId, Math.max(best.get(a.quizId) ?? 0, a.scorePercent));
  }
  return quizzes.map(({ id, _count, ...q }) => ({ ...q, questionCount: _count.questions, bestScore: best.get(id) ?? null }));
}

export async function getQuizOverview(slug: string, kind: "QUIZ" | "ASSESSMENT", userId: string | null) {
  const quiz = await prisma.quiz.findFirst({
    where: { slug, kind, published: true },
    select: {
      id: true, slug: true, title: true, description: true, topic: true, kind: true, timeLimitSec: true,
      passMarkPercent: true, maxAttempts: true, shuffleQuestions: true, _count: { select: { questions: true } },
    },
  });
  if (!quiz) return null;
  const history = userId
    ? await prisma.quizAttempt.findMany({
        where: { userId, quizId: quiz.id },
        orderBy: { startedAt: "desc" },
        select: { id: true, status: true, startedAt: true, submittedAt: true, scorePercent: true, passed: true, expiresAt: true, tabSwitchCount: true },
      })
    : [];
  const now = Date.now();
  const open = history.find((h) => h.status === "IN_PROGRESS" && (!h.expiresAt || h.expiresAt.getTime() + GRACE_MS > now)) ?? null;
  const used = history.length;
  return {
    quiz: { ...quiz, questionCount: quiz._count.questions },
    history,
    openAttemptId: open?.id ?? null,
    attemptsRemaining: quiz.maxAttempts === null ? null : Math.max(0, quiz.maxAttempts - used),
  };
}

// ------------------------------------------------------------------ attempts

async function gradeAndStore(
  tx: Tx,
  attempt: { id: string; questionOrder: unknown; quizId: string },
  passMark: number,
  answers: Record<string, AnswerValue>,
  status: "SUBMITTED" | "TIMED_OUT",
  now: Date,
) {
  const rows = await tx.quizQuestion.findMany({
    where: { quizId: attempt.quizId },
    select: { id: true, type: true, prompt: true, options: true, answer: true, explanation: true, points: true, section: true, skill: true },
  });
  const byId = new Map(rows.map((r) => [r.id, toGradable(r)]));
  const ordered = stringArray(attempt.questionOrder).map((id) => byId.get(id)).filter((q): q is GradableQuestion => !!q);
  const known: Record<string, AnswerValue> = {};
  for (const [id, v] of Object.entries(answers)) if (byId.has(id)) known[id] = v;
  const score = scoreAttempt(ordered, status === "TIMED_OUT" ? {} : known, passMark);
  return tx.quizAttempt.update({
    where: { id: attempt.id },
    data: {
      status,
      submittedAt: now,
      answers: status === "TIMED_OUT" ? undefined : (known as Prisma.InputJsonValue),
      results: score.results as unknown as Prisma.InputJsonValue,
      pointsEarned: score.pointsEarned,
      pointsPossible: score.pointsPossible,
      scorePercent: score.scorePercent,
      passed: score.passed,
    },
  });
}

/** Closes attempts whose deadline plus grace has passed. Their answers are discarded and the score is zero. */
async function finalizeExpired(tx: Tx, userId: string, quizId: string, passMark: number, now: Date) {
  const stale = await tx.quizAttempt.findMany({
    where: { userId, quizId, status: "IN_PROGRESS", expiresAt: { lt: new Date(now.getTime() - GRACE_MS) } },
    select: { id: true, questionOrder: true, quizId: true },
  });
  for (const a of stale) await gradeAndStore(tx, a, passMark, {}, "TIMED_OUT", now);
}

export interface StartedAttempt {
  attemptId: string;
  resumed: boolean;
  expiresAt: Date | null;
  questions: PublicQuestion[];
}

export async function startAttempt(userId: string, slug: string): Promise<StartedAttempt> {
  const quiz = await prisma.quiz.findFirst({
    where: { slug, published: true },
    select: { id: true, timeLimitSec: true, maxAttempts: true, passMarkPercent: true, shuffleQuestions: true },
  });
  if (!quiz) throw new ServiceError(404, "NOT_FOUND", "Quiz not found.");

  const attempt = await prisma.$transaction(async (tx) => {
    await advisoryLock(tx, `quiz:${userId}:${quiz.id}`);
    const now = new Date();
    await finalizeExpired(tx, userId, quiz.id, quiz.passMarkPercent, now);

    const open = await tx.quizAttempt.findFirst({ where: { userId, quizId: quiz.id, status: "IN_PROGRESS" } });
    if (open) return { row: open, resumed: true };

    if (quiz.maxAttempts !== null) {
      const used = await tx.quizAttempt.count({ where: { userId, quizId: quiz.id } });
      if (used >= quiz.maxAttempts) throw new ServiceError(409, "ATTEMPT_LIMIT", "You have used all attempts for this quiz.");
    }
    const questions = await tx.quizQuestion.findMany({ where: { quizId: quiz.id }, select: { id: true, section: true, position: true } });
    if (questions.length === 0) throw new ServiceError(409, "EMPTY_QUIZ", "This quiz has no questions yet.");

    const row = await tx.quizAttempt.create({
      data: {
        userId, quizId: quiz.id,
        expiresAt: quiz.timeLimitSec ? new Date(now.getTime() + quiz.timeLimitSec * 1000) : null,
        questionOrder: orderQuestionIds(questions, quiz.shuffleQuestions),
      },
    });
    return { row, resumed: false };
  });

  const questions = await publicQuestionsFor(attempt.row.quizId, attempt.row.questionOrder);
  return { attemptId: attempt.row.id, resumed: attempt.resumed, expiresAt: attempt.row.expiresAt, questions };
}

async function publicQuestionsFor(quizId: string, order: unknown): Promise<PublicQuestion[]> {
  // The select list is the first line of defence: answer and explanation are never read here.
  const rows = await prisma.quizQuestion.findMany({
    where: { quizId },
    select: { id: true, type: true, prompt: true, codeSnippet: true, options: true, section: true, points: true },
  });
  const byId = new Map(rows.map((r) => [r.id, r]));
  return stringArray(order).map((id) => byId.get(id)).filter((r): r is NonNullable<typeof r> => !!r).map(toPublicQuestion);
}

export async function submitAttempt(userId: string, attemptId: string, answers: Record<string, AnswerValue>) {
  return prisma.$transaction(async (tx) => {
    await advisoryLock(tx, `attempt:${attemptId}`);
    const attempt = await tx.quizAttempt.findUnique({
      where: { id: attemptId },
      select: { id: true, userId: true, quizId: true, status: true, expiresAt: true, questionOrder: true, quiz: { select: { passMarkPercent: true } } },
    });
    // 404 rather than 403 so attempt ids of other users cannot be probed.
    if (!attempt || attempt.userId !== userId) throw new ServiceError(404, "NOT_FOUND", "Attempt not found.");
    if (attempt.status !== "IN_PROGRESS") throw new ServiceError(409, "ALREADY_SUBMITTED", "This attempt was already submitted.");

    const now = new Date();
    const state = deadlineState(attempt.expiresAt, now, GRACE_MS);
    const updated = await gradeAndStore(tx, attempt, attempt.quiz.passMarkPercent, answers, state === "EXPIRED" ? "TIMED_OUT" : "SUBMITTED", now);
    return { attemptId: updated.id, status: updated.status, timedOut: state === "EXPIRED", passed: updated.passed === true, quizId: attempt.quizId };
  }).then(async (r) => {
    // XP is awarded after the transaction commits, once per quiz, and never blocks the learner's result.
    if (r.passed) await awardXp(userId, "quiz_pass", r.quizId, XP.quiz_pass);
    return { attemptId: r.attemptId, status: r.status, timedOut: r.timedOut };
  });
}

export async function recordTabSwitch(userId: string, attemptId: string) {
  // Counted only, never used to punish automatically. Capped so the column cannot grow without limit.
  const r = await prisma.quizAttempt.updateMany({
    where: { id: attemptId, userId, status: "IN_PROGRESS", tabSwitchCount: { lt: 500 } },
    data: { tabSwitchCount: { increment: 1 } },
  });
  return r.count > 0;
}

// ------------------------------------------------------------------ viewing an attempt

export type AttemptView =
  | {
      state: "IN_PROGRESS";
      attemptId: string;
      quiz: { slug: string; title: string; kind: "QUIZ" | "ASSESSMENT" };
      expiresAt: Date | null;
      serverNow: Date;
      questions: PublicQuestion[];
    }
  | {
      state: "FINISHED";
      attemptId: string;
      quiz: { slug: string; title: string; kind: "QUIZ" | "ASSESSMENT"; passMarkPercent: number };
      status: "SUBMITTED" | "TIMED_OUT";
      startedAt: Date;
      submittedAt: Date | null;
      scorePercent: number;
      pointsEarned: number;
      pointsPossible: number;
      passed: boolean;
      tabSwitchCount: number;
      results: QuestionResult[];
      report: ReturnType<typeof buildReport>;
    };

function parseResults(v: unknown): QuestionResult[] {
  return Array.isArray(v) ? (v as QuestionResult[]) : [];
}

export async function getAttemptView(userId: string, attemptId: string): Promise<AttemptView> {
  const attempt = await prisma.quizAttempt.findUnique({
    where: { id: attemptId },
    include: { quiz: { select: { slug: true, title: true, kind: true, passMarkPercent: true } } },
  });
  if (!attempt || attempt.userId !== userId) throw new ServiceError(404, "NOT_FOUND", "Attempt not found.");

  let row = attempt;
  const now = new Date();
  if (row.status === "IN_PROGRESS" && deadlineState(row.expiresAt, now, GRACE_MS) === "EXPIRED") {
    await prisma.$transaction(async (tx) => {
      await advisoryLock(tx, `attempt:${attemptId}`);
      const fresh = await tx.quizAttempt.findUnique({ where: { id: attemptId }, select: { id: true, status: true, quizId: true, questionOrder: true } });
      if (fresh && fresh.status === "IN_PROGRESS") await gradeAndStore(tx, fresh, attempt.quiz.passMarkPercent, {}, "TIMED_OUT", now);
    });
    const reloaded = await prisma.quizAttempt.findUnique({
      where: { id: attemptId },
      include: { quiz: { select: { slug: true, title: true, kind: true, passMarkPercent: true } } },
    });
    if (!reloaded) throw new ServiceError(404, "NOT_FOUND", "Attempt not found.");
    row = reloaded;
  }

  if (row.status === "IN_PROGRESS") {
    return {
      state: "IN_PROGRESS",
      attemptId: row.id,
      quiz: { slug: row.quiz.slug, title: row.quiz.title, kind: row.quiz.kind },
      expiresAt: row.expiresAt,
      serverNow: now,
      questions: await publicQuestionsFor(row.quizId, row.questionOrder),
    };
  }

  const results = parseResults(row.results);
  return {
    state: "FINISHED",
    attemptId: row.id,
    quiz: { slug: row.quiz.slug, title: row.quiz.title, kind: row.quiz.kind, passMarkPercent: row.quiz.passMarkPercent },
    status: row.status === "TIMED_OUT" ? "TIMED_OUT" : "SUBMITTED",
    startedAt: row.startedAt,
    submittedAt: row.submittedAt,
    scorePercent: row.scorePercent ?? 0,
    pointsEarned: row.pointsEarned ?? 0,
    pointsPossible: row.pointsPossible ?? 0,
    passed: row.passed ?? false,
    tabSwitchCount: row.tabSwitchCount,
    results,
    report: buildReport(results),
  };
}
