import { z } from "zod";

const slug = z.string().trim().min(2).max(80).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, digits and single dashes.");
const text = (max: number) => z.string().max(max);

export const courseSchema = z.object({
  slug, title: text(120).min(2), description: text(2000).min(2), category: text(60).min(2), level: z.enum(["Beginner", "Intermediate", "Advanced"]), published: z.boolean(),
}).strict();

export const lessonSchema = z.object({
  courseSlug: slug, moduleTitle: text(120).min(1), slug, title: text(160).min(2), content: text(60_000).min(1), position: z.number().int().min(1).max(999),
}).strict();

export const docSchema = z.object({
  technology: z.enum(["html", "css", "javascript", "python", "sql", "git", "http"]), slug, title: text(160).min(2), definition: text(1000).min(2), syntax: text(2000), explanation: text(8000),
  parameters: z.array(z.object({ name: text(80), description: text(500) }).strict()).max(30), returns: text(500).nullable().optional(),
  examples: z.array(z.object({ title: text(120), language: text(20), code: text(4000), explanation: text(500).optional() }).strict()).max(10),
  commonMistakes: z.array(text(300)).max(10), related: z.array(text(80)).max(10), tags: z.array(text(30)).max(10), published: z.boolean(),
}).strict();

export const problemSchema = z.object({
  slug, title: text(160).min(2), description: text(20_000), difficulty: z.enum(["EASY", "MEDIUM", "HARD"]),
  category: z.enum(["FOUNDATIONS", "ARRAYS", "STRINGS", "SEARCHING_SORTING", "LINKED_LISTS", "STACKS_QUEUES", "HASHING", "TREES", "HEAPS", "GRAPHS", "DYNAMIC_PROGRAMMING", "ADVANCED"]),
  tags: z.array(text(30)).max(10), inputFormat: text(2000), outputFormat: text(2000), constraints: text(2000),
  samples: z.array(z.object({ input: text(5000), output: text(5000), explanation: text(500).optional() }).strict()).min(1).max(5),
  hints: z.array(text(500)).max(6), editorial: text(10_000).nullable().optional(), timeComplexity: text(100).nullable().optional(), spaceComplexity: text(100).nullable().optional(),
  timeLimitMs: z.number().int().min(100).max(10_000), memoryLimitMb: z.number().int().min(16).max(512), relatedSlugs: z.array(slug).max(6), published: z.boolean(),
  starters: z.record(z.enum(["python", "javascript", "sql"]), text(8000)),
  tests: z.array(z.object({ input: text(4_000_000), expected: text(4_000_000), isPublic: z.boolean() }).strict()).min(2).max(80)
    .refine((t) => t.some((x) => x.isPublic) && t.some((x) => !x.isPublic), "Include at least one public and one hidden test."),
}).strict();

export const contestSchema = z.object({
  slug, title: text(120).min(2), description: text(2000), startsAt: z.string().datetime(), endsAt: z.string().datetime(), penaltyMinutes: z.number().int().min(0).max(120),
  published: z.boolean(), problems: z.array(slug).min(1).max(12),
}).strict().refine((c) => Date.parse(c.endsAt) > Date.parse(c.startsAt), { message: "The contest must end after it starts.", path: ["endsAt"] });

const question = z.object({
  type: z.enum(["MULTIPLE_CHOICE", "TRUE_FALSE", "FILL_BLANK", "OUTPUT_PREDICTION"]), prompt: text(1000).min(2), codeSnippet: text(2000).nullable().optional(),
  options: z.array(text(300)).min(2).max(8).nullable().optional(), answer: z.union([z.number().int(), z.boolean(), z.array(text(300)).min(1)]), explanation: text(1000).min(1),
  section: text(60).nullable().optional(), skill: text(60).nullable().optional(), points: z.number().int().min(1).max(10),
}).strict().superRefine((q, ctx) => {
  const bad = (m: string) => ctx.addIssue({ code: "custom", message: m, path: ["answer"] });
  if (q.type === "MULTIPLE_CHOICE" && !(typeof q.answer === "number" && q.options && q.answer >= 0 && q.answer < q.options.length)) bad("A multiple-choice answer must be a valid option number.");
  if (q.type === "TRUE_FALSE" && typeof q.answer !== "boolean") bad("A true/false answer must be true or false.");
  if ((q.type === "FILL_BLANK" || q.type === "OUTPUT_PREDICTION") && !Array.isArray(q.answer)) bad("Give a list of accepted answers.");
});

export const quizSchema = z.object({
  slug, title: text(160).min(2), description: text(1000), topic: text(60).min(2), kind: z.enum(["QUIZ", "ASSESSMENT"]), timeLimitSec: z.number().int().min(30).max(14_400).nullable(),
  passMarkPercent: z.number().int().min(1).max(100), maxAttempts: z.number().int().min(1).max(50).nullable(), shuffleQuestions: z.boolean(), published: z.boolean(),
  questions: z.array(question).min(1).max(100),
}).strict();

export const projectSchema = z.object({
  slug, title: text(160).min(2), summary: text(600), requirements: text(10_000), objectives: z.array(text(300)).max(10),
  milestones: z.array(z.object({ title: text(120), description: text(500) }).strict()).max(10), criteria: z.array(z.object({ text: text(300) }).strict()).max(15),
  rubric: z.array(z.object({ name: text(80), maxPoints: z.number().int().min(1).max(100), description: text(300) }).strict()).max(12),
  starterFiles: z.array(z.object({ name: z.string().regex(/^[A-Za-z0-9_][A-Za-z0-9_.-]{0,39}$/), content: text(20_000) }).strict()).max(8), status: z.enum(["DRAFT", "PUBLISHED"]),
}).strict();

export const roleChangeSchema = z.object({ role: z.enum(["STUDENT", "INSTRUCTOR", "ADMIN", "SUPER_ADMIN", "MODERATOR", "CONTENT_MANAGER"]) }).strict();
export const suspendSchema = z.object({ suspended: z.boolean(), reason: text(300).optional() }).strict();
export const announceSchema = z.object({ title: text(120).min(3), body: text(500).min(3) }).strict();
export const settingsSchema = z.object({ key: z.enum(["blockedPhrases", "siteNotice"]), value: z.union([z.array(text(80)).max(100), text(300)]) }).strict();
export const reportActionSchema = z.object({ action: z.enum(["HIDE", "REMOVE", "RESTORE", "WARN", "DISMISS"]), note: text(300).optional() }).strict();
export const reviewSchema = z.object({ status: z.enum(["CHANGES_REQUESTED", "COMPLETED"]), feedback: text(4000).min(3), rubricScores: z.record(z.string().max(80), z.number()).optional() }).strict();
