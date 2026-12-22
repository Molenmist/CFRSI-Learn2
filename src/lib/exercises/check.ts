import { normalizeOutput } from "@/lib/quiz/scoring";

export type ExerciseType = "FILL_CODE" | "FIX_ERROR" | "PREDICT_OUTPUT";

/** Whitespace-insensitive comparison for code. Spaces around punctuation and operators do not matter. */
export function normalizeCode(value: string): string {
  return value
    .trim()
    .replace(/\s+/g, " ")
    .replace(/\s*([()[\]{},;:.=+\-*/<>!&|?%])\s*/g, "$1");
}

export function acceptedAnswers(answer: unknown): string[][] | null {
  if (!Array.isArray(answer)) return null;
  const out: string[][] = [];
  for (const field of answer) {
    if (!Array.isArray(field) || !field.every((a) => typeof a === "string")) return null;
    out.push(field as string[]);
  }
  return out;
}

export interface ExerciseCheck {
  correct: boolean;
  perField: boolean[];
}

/** Returns null when the stored answer is malformed or the number of values does not match. */
export function checkExercise(type: ExerciseType, answer: unknown, values: string[]): ExerciseCheck | null {
  const accepted = acceptedAnswers(answer);
  if (!accepted || accepted.length !== values.length) return null;
  const norm = type === "PREDICT_OUTPUT" ? normalizeOutput : normalizeCode;
  const perField = accepted.map((options, i) => {
    const given = values[i];
    if (given.trim().length === 0) return false;
    return options.some((a) => norm(a) === norm(given));
  });
  return { correct: perField.length > 0 && perField.every(Boolean), perField };
}
