import { prisma } from "@/lib/prisma";
import { ServiceError } from "@/lib/service-error";
import { awardXp } from "@/lib/gamification/service";
import { XP } from "@/lib/gamification/rules";
import { checkExercise, type ExerciseType } from "@/lib/exercises/check";

function stringArray(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
}

export interface PublicExercise {
  slug: string;
  title: string;
  type: ExerciseType;
  checkMode: "AUTO" | "SELF_CHECK";
  instructions: string;
  starterCode: string;
  language: string;
  fields: string[];
}

export async function listExercises(userId: string | null) {
  const rows = await prisma.exercise.findMany({
    where: { published: true },
    orderBy: { position: "asc" },
    select: { id: true, slug: true, title: true, type: true, checkMode: true, language: true },
  });
  const done = new Set<string>();
  if (userId && rows.length) {
    const attempts = await prisma.exerciseAttempt.findMany({
      where: { userId, exerciseId: { in: rows.map((r) => r.id) }, OR: [{ correct: true }, { selfChecked: true }] },
      select: { exerciseId: true },
    });
    for (const a of attempts) done.add(a.exerciseId);
  }
  return rows.map(({ id, ...r }) => ({ ...r, completed: done.has(id) }));
}

/** Returns only fields that are safe before solving. answer, solution and explanation are never selected. */
export async function getPublicExercise(slug: string): Promise<PublicExercise | null> {
  const e = await prisma.exercise.findFirst({
    where: { slug, published: true },
    select: { slug: true, title: true, type: true, checkMode: true, instructions: true, starterCode: true, language: true, fields: true },
  });
  return e ? { ...e, fields: stringArray(e.fields) } : null;
}

export async function isExerciseCompleted(userId: string, slug: string): Promise<boolean> {
  const n = await prisma.exerciseAttempt.count({
    where: { userId, exercise: { slug }, OR: [{ correct: true }, { selfChecked: true }] },
  });
  return n > 0;
}

export type ExerciseOutcome =
  | { kind: "CHECKED"; correct: boolean; perField: boolean[]; explanation: string | null; solution: string | null }
  | { kind: "REVEALED"; explanation: string; solution: string }
  | { kind: "COMPLETED" };

export async function processExercise(userId: string, slug: string, action: "check" | "reveal" | "complete", values: string[]): Promise<ExerciseOutcome> {
  const ex = await prisma.exercise.findFirst({ where: { slug, published: true } });
  if (!ex) throw new ServiceError(404, "NOT_FOUND", "Exercise not found.");

  if (ex.checkMode === "SELF_CHECK") {
    if (action === "check") throw new ServiceError(400, "SELF_CHECK_ONLY", "This exercise is self-checked. Reveal the solution and compare.");
    if (action === "reveal") {
      await prisma.exerciseAttempt.create({ data: { userId, exerciseId: ex.id, values, correct: null } });
      return { kind: "REVEALED", explanation: ex.explanation, solution: ex.solution };
    }
    await prisma.exerciseAttempt.create({ data: { userId, exerciseId: ex.id, values: [], correct: null, selfChecked: true } });
    await awardXp(userId, "exercise", ex.id, XP.exercise);
    return { kind: "COMPLETED" };
  }

  if (action === "complete") throw new ServiceError(400, "AUTO_CHECKED", "This exercise is checked automatically.");

  if (action === "reveal") {
    // Revealing before any attempt would defeat the exercise.
    const tried = await prisma.exerciseAttempt.count({ where: { userId, exerciseId: ex.id } });
    if (tried === 0) throw new ServiceError(409, "TRY_FIRST", "Try the exercise at least once before revealing the solution.");
    return { kind: "REVEALED", explanation: ex.explanation, solution: ex.solution };
  }

  const result = checkExercise(ex.type, ex.answer, values);
  if (!result) throw new ServiceError(400, "WRONG_FIELD_COUNT", `Expected ${stringArray(ex.fields).length} answer field(s).`);
  await prisma.exerciseAttempt.create({ data: { userId, exerciseId: ex.id, values, correct: result.correct } });
  if (result.correct) await awardXp(userId, "exercise", ex.id, XP.exercise);
  return {
    kind: "CHECKED",
    correct: result.correct,
    perField: result.perField,
    explanation: result.correct ? ex.explanation : null,
    solution: result.correct ? ex.solution : null,
  };
}
