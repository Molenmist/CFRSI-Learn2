// Pure quiz and assessment logic. No database, no I/O. Everything here is unit tested.

export type QuestionType = "MULTIPLE_CHOICE" | "TRUE_FALSE" | "FILL_BLANK" | "OUTPUT_PREDICTION";
export type AnswerValue = number | boolean | string;

/** A question including its server-only answer and explanation. Never send this shape to a client. */
export interface GradableQuestion {
  id: string;
  type: QuestionType;
  prompt: string;
  options: string[] | null;
  answer: unknown;
  explanation: string;
  points: number;
  section: string | null;
  skill: string | null;
}

export interface QuestionResult {
  questionId: string;
  type: QuestionType;
  prompt: string;
  options: string[] | null;
  section: string | null;
  skill: string | null;
  points: number;
  earned: number;
  answered: boolean;
  correct: boolean;
  given: AnswerValue | null;
  correctAnswer: unknown;
  explanation: string;
}

export interface AttemptScore {
  pointsEarned: number;
  pointsPossible: number;
  scorePercent: number;
  passed: boolean;
  results: QuestionResult[];
}

/** Case-insensitive, whitespace-collapsing comparison used for fill-in-the-blank answers. */
export function normalizeBlank(value: string): string {
  return value.trim().replace(/\s+/g, " ").toLowerCase();
}

/** Output prediction is case-sensitive. Trailing whitespace per line and trailing blank lines are ignored. */
export function normalizeOutput(value: string): string {
  return value
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => line.replace(/\s+$/, ""))
    .join("\n")
    .replace(/\n+$/, "")
    .replace(/^\n+/, "");
}

function acceptedList(answer: unknown): string[] {
  if (Array.isArray(answer)) return answer.filter((a): a is string => typeof a === "string");
  if (typeof answer === "string") return [answer];
  return [];
}

export function isAnswered(value: AnswerValue | undefined | null): boolean {
  if (value === undefined || value === null) return false;
  if (typeof value === "string") return value.trim().length > 0;
  return true;
}

/** Returns true only when the given answer is valid for the question type and matches. Never coerces types. */
export function gradeAnswer(q: GradableQuestion, given: AnswerValue | undefined | null): boolean {
  if (!isAnswered(given)) return false;
  switch (q.type) {
    case "MULTIPLE_CHOICE":
      return typeof given === "number" && Number.isInteger(given) && given === q.answer;
    case "TRUE_FALSE":
      return typeof given === "boolean" && given === q.answer;
    case "FILL_BLANK":
      return typeof given === "string" && acceptedList(q.answer).some((a) => normalizeBlank(a) === normalizeBlank(given));
    case "OUTPUT_PREDICTION":
      return typeof given === "string" && acceptedList(q.answer).some((a) => normalizeOutput(a) === normalizeOutput(given));
    default:
      return false;
  }
}

export function scoreAttempt(
  questions: GradableQuestion[],
  answers: Record<string, AnswerValue | undefined | null>,
  passMarkPercent: number,
): AttemptScore {
  const results: QuestionResult[] = questions.map((q) => {
    const given = answers[q.id] ?? null;
    const correct = gradeAnswer(q, given);
    return {
      questionId: q.id,
      type: q.type,
      prompt: q.prompt,
      options: q.options,
      section: q.section,
      skill: q.skill,
      points: q.points,
      earned: correct ? q.points : 0,
      answered: isAnswered(given),
      correct,
      given: isAnswered(given) ? given : null,
      correctAnswer: q.answer,
      explanation: q.explanation,
    };
  });
  const pointsPossible = results.reduce((n, r) => n + r.points, 0);
  const pointsEarned = results.reduce((n, r) => n + r.earned, 0);
  const scorePercent = pointsPossible === 0 ? 0 : Math.round((pointsEarned / pointsPossible) * 1000) / 10;
  return { pointsEarned, pointsPossible, scorePercent, passed: pointsPossible > 0 && scorePercent >= passMarkPercent, results };
}

/** Fisher-Yates. The random source is injectable so tests are deterministic. */
export function shuffle<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Returns question ids in presentation order. Sections keep their original order (first appearance);
 * with shuffling on, questions are shuffled inside each section only.
 */
export function orderQuestionIds(
  questions: { id: string; section: string | null; position: number }[],
  shuffleQuestions: boolean,
  rng: () => number = Math.random,
): string[] {
  const sorted = questions.slice().sort((a, b) => a.position - b.position);
  const sectionOrder: string[] = [];
  const bySection = new Map<string, string[]>();
  for (const q of sorted) {
    const key = q.section ?? "";
    if (!bySection.has(key)) {
      bySection.set(key, []);
      sectionOrder.push(key);
    }
    bySection.get(key)!.push(q.id);
  }
  return sectionOrder.flatMap((key) => (shuffleQuestions ? shuffle(bySection.get(key)!, rng) : bySection.get(key)!));
}

export type DeadlineState = "OPEN" | "GRACE" | "EXPIRED";

/**
 * No deadline means OPEN. Within graceMs after the deadline (network latency) answers are still accepted.
 * Beyond that the attempt is EXPIRED and is recorded as timed out with no scored answers.
 */
export function deadlineState(expiresAt: Date | null, now: Date, graceMs: number): DeadlineState {
  if (!expiresAt) return "OPEN";
  const t = now.getTime();
  const e = expiresAt.getTime();
  if (t <= e) return "OPEN";
  if (t <= e + graceMs) return "GRACE";
  return "EXPIRED";
}

export interface BreakdownRow {
  name: string;
  earned: number;
  possible: number;
  percent: number;
}

function breakdown(results: QuestionResult[], key: "section" | "skill"): BreakdownRow[] {
  const map = new Map<string, { earned: number; possible: number }>();
  for (const r of results) {
    const name = r[key];
    if (!name) continue;
    const row = map.get(name) ?? { earned: 0, possible: 0 };
    row.earned += r.earned;
    row.possible += r.points;
    map.set(name, row);
  }
  return [...map.entries()].map(([name, v]) => ({
    name,
    earned: v.earned,
    possible: v.possible,
    percent: v.possible === 0 ? 0 : Math.round((v.earned / v.possible) * 1000) / 10,
  }));
}

export function buildReport(results: QuestionResult[]) {
  const unanswered = results.filter((r) => !r.answered).length;
  const skills = breakdown(results, "skill").sort((a, b) => a.percent - b.percent);
  return {
    sections: breakdown(results, "section"),
    skills,
    unanswered,
    weakestSkills: skills.filter((s) => s.percent < 60).map((s) => s.name),
  };
}
