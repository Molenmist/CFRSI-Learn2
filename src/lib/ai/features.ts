// Prompt construction and output guarding for the learning assistant. Pure: no network, no database.

export const AI_FEATURES = ["explain", "error", "hint", "review", "complexity", "quiz", "plan", "interview"] as const;
export type AiFeature = (typeof AI_FEATURES)[number];

export interface AiLimits { textChars: number; codeChars: number; maxTokens: number; perMinute: number; perHour: number }
export const AI_LIMITS: AiLimits = { textChars: 4000, codeChars: 12_000, maxTokens: 900, perMinute: 5, perHour: 30 };

/**
 * A small local model has a small context window (a 3B model is often run with 4096 tokens, roughly 12,000 characters
 * for prompt plus answer). Local limits are therefore tighter, and every value can be overridden by environment.
 * Tight limits matter more than usual here: a prompt that overflows the context makes llama-server fail.
 */
export function getAiLimits(provider: string, env: Record<string, string | undefined> = process.env): AiLimits {
  const local = provider === "llamacpp";
  const n = (k: string, d: number) => {
    const v = Number.parseInt(env[k] || "", 10);
    return Number.isFinite(v) && v > 0 ? v : d;
  };
  return {
    textChars: n("AI_MAX_TEXT_CHARS", local ? 1500 : AI_LIMITS.textChars),
    codeChars: n("AI_MAX_CODE_CHARS", local ? 3500 : AI_LIMITS.codeChars),
    maxTokens: n("AI_MAX_OUTPUT_TOKENS", local ? 600 : AI_LIMITS.maxTokens),
    perMinute: n("AI_RATE_PER_MINUTE", local ? 3 : AI_LIMITS.perMinute),
    perHour: n("AI_RATE_PER_HOUR", local ? 20 : AI_LIMITS.perHour),
  };
}

export interface PublicProblemContext {
  title: string;
  description: string;
  inputFormat: string;
  outputFormat: string;
  constraints: string;
}

export interface AiInput {
  feature: AiFeature;
  /** Free text: the concept, the error message, the goal, the topic. */
  text: string;
  code?: string;
  language?: string;
  level?: 1 | 2 | 3;
  /** Public statement fields only. The type deliberately has no place for tests, editorials or solutions. */
  problem?: PublicProblemContext;
  problemSolvedByUser?: boolean;
}

const BASE = [
  "You are the CFRSI Learn learning assistant, helping beginners and intermediate programmers.",
  "Be accurate, concise and encouraging. Use short paragraphs and Markdown. Say so when you are unsure.",
  "Never claim to have run code. Never ask for or repeat personal data. Refuse requests unrelated to learning programming.",
].join(" ");

const NO_SOLUTIONS =
  "IMPORTANT: this learner has NOT solved this problem yet. Never write a complete solution, never write the key algorithm as code, and do not include code blocks longer than two lines. Guide them to discover the answer.";

const SYSTEM: Record<AiFeature, string> = {
  explain: "Explain the concept clearly with one small example and one common mistake.",
  error: "Explain what the error message means, the most likely cause in the learner's code, and how to find and fix it. Point to the line to check rather than rewriting the whole program.",
  hint: "Give a progressive hint at the requested level. Level 1: restate the goal and name the concept to think about. Level 2: describe the approach in plain words. Level 3: give numbered pseudocode-style steps in words only. Never provide the finished code.",
  review: "Review the code for correctness, readability and edge cases. List at most five specific suggestions, most important first, and say what is already good.",
  complexity: "State the time and space complexity of the code and justify it step by step in plain language.",
  quiz: "Write 5 multiple-choice questions on the topic with four options each. After the questions, give an answer key with one-sentence explanations.",
  plan: "Create a realistic week-by-week study plan from the learner's goal and available time. Use a short list per week with concrete activities.",
  interview: "Act as an interviewer. Give 5 mock interview questions on the topic, from easy to hard, and one sentence on what a strong answer includes. Do not give full answers.",
};

export function buildPrompt(input: AiInput): { system: string; user: string } {
  const unsolved = !!input.problem && !input.problemSolvedByUser;
  const guards = (unsolved && ["hint", "error", "review", "complexity", "explain"].includes(input.feature)) ? ` ${NO_SOLUTIONS}` : "";
  const system = `${BASE} ${SYSTEM[input.feature]}${guards}`;
  const parts: string[] = [];
  if (input.problem) {
    const p = input.problem;
    parts.push(`Problem: ${p.title}\n${p.description}\nInput: ${p.inputFormat}\nOutput: ${p.outputFormat}\nConstraints: ${p.constraints}`);
  }
  if (input.feature === "hint") parts.push(`Hint level requested: ${input.level ?? 1}`);
  if (input.text.trim()) parts.push(`Learner's message:\n${input.text.trim()}`);
  if (input.code?.trim()) parts.push(`Learner's code${input.language ? ` (${input.language})` : ""}:\n\`\`\`\n${input.code.trim()}\n\`\`\``);
  return { system, user: parts.join("\n\n") };
}

const CODE_LINE = /^\s{2,}\S|^\s*(def |function |for |while |if |class |return |const |let |var |import |#include)/;

/**
 * Last line of defence for hints on unsolved problems. The prompt asks the model not to give solutions;
 * this removes what slips through: fenced code blocks of more than 2 lines, and runs of 5+ code-like lines.
 */
export function guardOutput(text: string, opts: { problemUnsolved: boolean }): { text: string; redacted: boolean } {
  if (!opts.problemUnsolved) return { text, redacted: false };
  let redacted = false;
  const note = "\n> *A code block was removed because this problem is not solved yet. Try the next hint level for more guidance.*\n";
  let out = text.replace(/```[^\n]*\n([\s\S]*?)```/g, (_m, body: string) => {
    if (body.trim().split("\n").length <= 2) return _m;
    redacted = true;
    return note;
  });
  const lines = out.split("\n");
  const kept: string[] = [];
  let run: string[] = [];
  const flush = () => {
    if (run.length >= 5) {
      redacted = true;
      kept.push(note.trim());
    } else kept.push(...run);
    run = [];
  };
  for (const line of lines) {
    if (CODE_LINE.test(line)) run.push(line);
    else {
      flush();
      kept.push(line);
    }
  }
  flush();
  out = kept.join("\n");
  return { text: out, redacted };
}

export function validateAiInput(i: { feature: string; text: string; code?: string }, limits: AiLimits = AI_LIMITS): string | null {
  if (!(AI_FEATURES as readonly string[]).includes(i.feature)) return "Unknown assistant feature.";
  if (i.text.length > limits.textChars) return `Keep your message under ${limits.textChars} characters.`;
  if ((i.code ?? "").length > limits.codeChars) return `Keep your code under ${limits.codeChars} characters.`;
  if (!i.text.trim() && !(i.code ?? "").trim() && i.feature !== "plan") return "Write a question or paste some code first.";
  return null;
}
