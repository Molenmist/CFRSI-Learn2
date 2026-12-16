import { z } from "zod";
import { MAX_FILES, MAX_STDIN_BYTES, byteLength, validateProject, type PlaygroundLanguage } from "@/lib/playground/files";

const file = z.object({ name: z.string().max(40), content: z.string().max(65536) }).strict();
const files = z.array(file).min(1).max(MAX_FILES);
const stdin = z.string().refine((s) => byteLength(s) <= MAX_STDIN_BYTES, "Input is larger than 64 KB.");

export const runPlaygroundSchema = z
  .object({ language: z.enum(["javascript", "python", "sql"]), files, entry: z.string().max(40).optional(), stdin: stdin.default("") })
  .strict()
  .superRefine((v, ctx) => {
    const problem = validateProject(v.files, v.language as PlaygroundLanguage);
    if (problem) ctx.addIssue({ code: "custom", message: problem, path: ["files"] });
    if (v.entry && !v.files.some((f) => f.name === v.entry)) ctx.addIssue({ code: "custom", message: "Entry file does not exist.", path: ["entry"] });
  });

export const saveProjectSchema = z
  .object({ title: z.string().trim().min(1, "Give the project a title.").max(80), language: z.enum(["javascript", "python", "sql", "web"]), files, stdin: stdin.default("") })
  .strict()
  .superRefine((v, ctx) => {
    const problem = validateProject(v.files, v.language);
    if (problem) ctx.addIssue({ code: "custom", message: problem, path: ["files"] });
  });

export const shareSchema = z.object({ enabled: z.boolean() }).strict();
export const shareIdParam = z.string().regex(/^[A-Za-z0-9_-]{10,40}$/);
