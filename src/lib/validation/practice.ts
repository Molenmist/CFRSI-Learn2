import { z } from "zod";
import { SUPPORTED_LANGUAGES } from "@/lib/judge/types";

// Source and input limits. The Phase 3 judge enforces its own limits as well.
export const MAX_SOURCE_BYTES = 64 * 1024;

export const runSchema = z
  .object({
    language: z.enum(SUPPORTED_LANGUAGES),
    source: z.string().min(1, "Write some code first.").max(MAX_SOURCE_BYTES, "Source code is too large (64 KB maximum)."),
  })
  .strict();

export const submitSchema = runSchema;

export const problemListSchema = z.object({
  q: z.string().trim().max(80).optional(),
  difficulty: z.enum(["EASY", "MEDIUM", "HARD"]).optional(),
  category: z
    .enum(["FOUNDATIONS", "ARRAYS", "STRINGS", "SEARCHING_SORTING", "LINKED_LISTS", "STACKS_QUEUES", "HASHING", "TREES", "HEAPS", "GRAPHS", "DYNAMIC_PROGRAMMING", "ADVANCED"])
    .optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});
