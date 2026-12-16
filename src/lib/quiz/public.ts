import type { QuestionType } from "@/lib/quiz/scoring";

/** The ONLY question shape that may be sent to a client before an attempt is submitted. */
export interface PublicQuestion {
  id: string;
  type: QuestionType;
  prompt: string;
  codeSnippet: string | null;
  options: string[] | null;
  section: string | null;
  points: number;
}

/** Explicit whitelist. Fields not listed here (answer, explanation, skill) can never leak by accident. */
export function toPublicQuestion(q: {
  id: string;
  type: QuestionType;
  prompt: string;
  codeSnippet?: string | null;
  options?: unknown;
  section?: string | null;
  points: number;
}): PublicQuestion {
  return {
    id: q.id,
    type: q.type,
    prompt: q.prompt,
    codeSnippet: q.codeSnippet ?? null,
    options: Array.isArray(q.options) ? q.options.filter((o): o is string => typeof o === "string") : null,
    section: q.section ?? null,
    points: q.points,
  };
}
