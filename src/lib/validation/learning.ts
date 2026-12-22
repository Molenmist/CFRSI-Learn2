import { z } from "zod";

const slug = z.string().trim().min(1).max(120).regex(/^[a-z0-9-]+$/, "Invalid identifier.");

/** One value per question id. Types are checked per question during grading. */
export const submitAnswersSchema = z
  .object({
    answers: z
      .record(z.string().min(1).max(64), z.union([z.number().int().min(0).max(50), z.boolean(), z.string().max(2000)]))
      .refine((r) => Object.keys(r).length <= 200, "Too many answers."),
  })
  .strict();

export const attemptEventSchema = z.object({ type: z.literal("TAB_SWITCH") }).strict();

export const exerciseCheckSchema = z
  .object({
    action: z.enum(["check", "reveal", "complete"]).default("check"),
    values: z.array(z.string().max(2000)).max(20).default([]),
  })
  .strict();

export const bookmarkSchema = z
  .object({ itemType: z.enum(["LESSON", "DOC", "BUILTIN"]), itemId: z.string().min(1).max(64) })
  .strict();

export const docSearchSchema = z.object({
  q: z.string().trim().max(120).optional(),
  technology: z.string().trim().max(20).optional(),
  tag: z.string().trim().toLowerCase().max(40).optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(12),
});

export const slugParam = slug;
