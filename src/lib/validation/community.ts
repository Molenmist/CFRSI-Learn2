import { z } from "zod";

export const postSchema = z.object({
  kind: z.enum(["QUESTION", "DISCUSSION"]), title: z.string().max(200), body: z.string().max(20_000), tags: z.array(z.string().max(40)).max(8).default([]), groupId: z.string().max(40).optional(),
}).strict();
export const editPostSchema = z.object({ title: z.string().max(200), body: z.string().max(20_000) }).strict();
export const replySchema = z.object({ kind: z.enum(["ANSWER", "COMMENT"]), body: z.string().max(10_000), parentId: z.string().max(40).optional() }).strict();
export const editReplySchema = z.object({ body: z.string().max(10_000) }).strict();
export const voteSchema = z.object({ targetType: z.enum(["POST", "REPLY"]), targetId: z.string().min(1).max(40), value: z.number().int().min(-1).max(1) }).strict();
export const followSchema = z.object({ targetType: z.enum(["USER", "TAG"]), targetId: z.string().min(1).max(40) }).strict();
export const saveSchema = z.object({ postId: z.string().min(1).max(40) }).strict();
export const acceptSchema = z.object({ replyId: z.string().min(1).max(40) }).strict();
export const reportSchema = z.object({ targetType: z.enum(["POST", "REPLY"]), targetId: z.string().min(1).max(40), reason: z.enum(["SPAM", "ABUSE", "OFFTOPIC", "OTHER"]), details: z.string().max(500).optional() }).strict();
export const groupSchema = z.object({ name: z.string().trim().min(3).max(60), description: z.string().trim().min(3).max(500), visibility: z.enum(["PUBLIC", "PRIVATE"]) }).strict();
export const memberSchema = z.object({ username: z.string().trim().min(3).max(30).optional() }).strict();
export const postListSchema = z.object({
  q: z.string().trim().max(100).optional(), tag: z.string().trim().toLowerCase().max(30).optional(), kind: z.enum(["QUESTION", "DISCUSSION"]).optional(), sort: z.enum(["new", "top"]).default("new"),
  saved: z.enum(["1"]).optional(), following: z.enum(["1"]).optional(), group: z.string().max(40).optional(), page: z.coerce.number().int().min(1).max(1000).default(1),
});
export const claimSchema = z.object({ kind: z.enum(["COURSE", "SKILL"]), slug: z.string().min(1).max(80) }).strict();
export const aiSchema = z.object({
  feature: z.enum(["explain", "error", "hint", "review", "complexity", "quiz", "plan", "interview"]), text: z.string().max(10_000).default(""), code: z.string().max(40_000).optional(),
  language: z.string().max(20).optional(), level: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(), problemSlug: z.string().max(80).optional(),
}).strict();
export const searchSchema = z.object({
  q: z.string().max(100).default(""), type: z.enum(["courses", "lessons", "docs", "problems", "projects", "discussions", "users"]).optional(), sort: z.enum(["relevance", "new"]).default("relevance"),
  page: z.coerce.number().int().min(1).max(500).default(1), difficulty: z.enum(["EASY", "MEDIUM", "HARD"]).optional(), tag: z.string().max(30).optional(),
});
export const notifySchema = z.object({ id: z.string().max(40).optional() }).strict();
