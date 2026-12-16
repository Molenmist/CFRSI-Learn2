import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { lockedProblemIds } from "@/lib/problems";

export const SEARCH_TYPES = ["courses", "lessons", "docs", "problems", "projects", "discussions", "users"] as const;
export type SearchType = (typeof SEARCH_TYPES)[number];
export interface SearchHit { type: SearchType; id: string; title: string; snippet: string; href: string; createdAt?: Date }

const ci = (q: string) => ({ contains: q, mode: "insensitive" as const });
const clip = (s: string, n = 160) => (s.length > n ? `${s.slice(0, n)}…` : s);

/** One search function per entity; each applies its own visibility rules and returns total + one page of hits. */
async function run(type: SearchType, q: string, o: { sort: "relevance" | "new"; skip: number; take: number; difficulty?: string; tag?: string }): Promise<{ total: number; hits: SearchHit[] }> {
  const order = o.sort === "new" ? ({ createdAt: "desc" } as const) : undefined;
  switch (type) {
    case "courses": {
      const where: Prisma.CourseWhereInput = { published: true, OR: [{ title: ci(q) }, { description: ci(q) }, { category: ci(q) }] };
      const [total, rows] = await Promise.all([prisma.course.count({ where }), prisma.course.findMany({ where, orderBy: order ?? { title: "asc" }, skip: o.skip, take: o.take, select: { id: true, slug: true, title: true, description: true, createdAt: true } })]);
      return { total, hits: rows.map((r) => ({ type, id: r.id, title: r.title, snippet: clip(r.description), href: `/learn/${r.slug}`, createdAt: r.createdAt })) };
    }
    case "lessons": {
      const where: Prisma.LessonWhereInput = { module: { course: { published: true } }, OR: [{ title: ci(q) }, { content: ci(q) }] };
      const [total, rows] = await Promise.all([prisma.lesson.count({ where }), prisma.lesson.findMany({ where, orderBy: { title: "asc" }, skip: o.skip, take: o.take, select: { id: true, slug: true, title: true, content: true, module: { select: { course: { select: { slug: true, title: true } } } } } })]);
      return { total, hits: rows.map((r) => ({ type, id: r.id, title: r.title, snippet: `${r.module.course.title} · ${clip(r.content.replace(/[#*`]/g, ""), 120)}`, href: `/learn/${r.module.course.slug}/${r.slug}` })) };
    }
    case "docs": {
      const where: Prisma.DocEntryWhereInput = { published: true, ...(o.tag ? { tags: { has: o.tag } } : {}), OR: [{ title: ci(q) }, { definition: ci(q) }, { tags: { has: q.toLowerCase() } }] };
      const [total, rows] = await Promise.all([prisma.docEntry.count({ where }), prisma.docEntry.findMany({ where, orderBy: order ?? { title: "asc" }, skip: o.skip, take: o.take, select: { id: true, technology: true, slug: true, title: true, definition: true, createdAt: true } })]);
      return { total, hits: rows.map((r) => ({ type, id: r.id, title: r.title, snippet: clip(r.definition), href: `/reference/${r.technology}/${r.slug}`, createdAt: r.createdAt })) };
    }
    case "problems": {
      const locked = await lockedProblemIds();
      const where: Prisma.ProblemWhereInput = { published: true, ...(locked.length ? { id: { notIn: locked } } : {}), ...(o.difficulty ? { difficulty: o.difficulty as "EASY" | "MEDIUM" | "HARD" } : {}), OR: [{ title: ci(q) }, { tags: { has: q.toLowerCase() } }, { description: ci(q) }] };
      const [total, rows] = await Promise.all([prisma.problem.count({ where }), prisma.problem.findMany({ where, orderBy: order ?? { title: "asc" }, skip: o.skip, take: o.take, select: { id: true, slug: true, title: true, difficulty: true, category: true, createdAt: true } })]);
      return { total, hits: rows.map((r) => ({ type, id: r.id, title: r.title, snippet: `${r.difficulty.toLowerCase()} · ${r.category.replace(/_/g, " ").toLowerCase()}`, href: `/practice/${r.slug}`, createdAt: r.createdAt })) };
    }
    case "projects": {
      const where: Prisma.ProjectWhereInput = { status: "PUBLISHED", OR: [{ title: ci(q) }, { summary: ci(q) }] };
      const [total, rows] = await Promise.all([prisma.project.count({ where }), prisma.project.findMany({ where, orderBy: order ?? { title: "asc" }, skip: o.skip, take: o.take, select: { id: true, slug: true, title: true, summary: true, createdAt: true } })]);
      return { total, hits: rows.map((r) => ({ type, id: r.id, title: r.title, snippet: clip(r.summary), href: `/projects/${r.slug}`, createdAt: r.createdAt })) };
    }
    case "discussions": {
      // Published, public (non-group) posts only. Hidden, removed and group content never appears in search.
      const where: Prisma.PostWhereInput = { status: "PUBLISHED", groupId: null, ...(o.tag ? { tags: { some: { tag: { name: o.tag } } } } : {}), OR: [{ title: ci(q) }, { body: ci(q) }] };
      const [total, rows] = await Promise.all([prisma.post.count({ where }), prisma.post.findMany({ where, orderBy: o.sort === "new" ? { createdAt: "desc" } : [{ score: "desc" }, { createdAt: "desc" }], skip: o.skip, take: o.take, select: { id: true, title: true, body: true, createdAt: true } })]);
      return { total, hits: rows.map((r) => ({ type, id: r.id, title: r.title, snippet: clip(r.body), href: `/community/${r.id}`, createdAt: r.createdAt })) };
    }
    case "users": {
      // Only public profiles that chose a username. Never email addresses.
      const where: Prisma.UserWhereInput = { suspendedAt: null, profileVisibility: "PUBLIC", username: { not: null }, OR: [{ username: ci(q) }, { name: ci(q) }] };
      const [total, rows] = await Promise.all([prisma.user.count({ where }), prisma.user.findMany({ where, orderBy: { username: "asc" }, skip: o.skip, take: o.take, select: { id: true, username: true, name: true, bio: true } })]);
      return { total, hits: rows.map((r) => ({ type, id: r.id, title: r.username ?? r.name ?? "Learner", snippet: clip(r.bio ?? r.name ?? ""), href: `/u/${r.username}` })) };
    }
  }
}

export async function search(input: { q: string; type?: SearchType; sort: "relevance" | "new"; page: number; pageSize: number; difficulty?: string; tag?: string }) {
  const q = input.q.trim().slice(0, 100);
  if (q.length < 2) return { q, type: input.type ?? null, groups: [] as { type: SearchType; total: number; hits: SearchHit[] }[], page: 1, totalPages: 1 };
  if (input.type) {
    const r = await run(input.type, q, { sort: input.sort, skip: (input.page - 1) * input.pageSize, take: input.pageSize, difficulty: input.difficulty, tag: input.tag });
    return { q, type: input.type, groups: [{ type: input.type, ...r }], page: input.page, totalPages: Math.max(1, Math.ceil(r.total / input.pageSize)) };
  }
  // "All": the top few hits of each kind, with a link into the filtered, paginated view.
  const groups = await Promise.all(SEARCH_TYPES.map(async (t) => ({ type: t, ...(await run(t, q, { sort: input.sort, skip: 0, take: 4 })) })));
  return { q, type: null, groups: groups.filter((g) => g.total > 0), page: 1, totalPages: 1 };
}
