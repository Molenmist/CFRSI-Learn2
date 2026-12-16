import type { Prisma } from "@prisma/client";
import type { ZodType, ZodTypeDef } from "zod";
import { prisma } from "@/lib/prisma";
import { ServiceError } from "@/lib/service-error";
import { audit } from "@/lib/authz";
import { can } from "@/lib/permissions";
import type { Viewer } from "@/lib/community/service";
import { contestSchema, courseSchema, docSchema, lessonSchema, problemSchema, projectSchema, quizSchema } from "@/lib/validation/admin";

export const ENTITIES = ["course", "lesson", "quiz", "project", "doc", "problem", "contest"] as const;
export type Entity = (typeof ENTITIES)[number];
/** Instructors may manage their OWN items of these kinds. Everything else needs content.manage. */
const INSTRUCTOR_ENTITIES: Entity[] = ["course", "lesson", "quiz", "project"];
const PAGE = 25;
const J = (v: unknown) => v as Prisma.InputJsonValue;

function scope(entity: Entity, v: Viewer): "all" | "own" {
  if (can(v.role, "content.manage")) return "all";
  if (INSTRUCTOR_ENTITIES.includes(entity) && can(v.role, "instructor.courses")) return "own";
  throw new ServiceError(403, "FORBIDDEN", "You do not have permission to manage this content.");
}

function parse<T>(schema: ZodType<T, ZodTypeDef, unknown>, data: unknown): T {
  const r = schema.safeParse(data);
  if (!r.success) {
    const i = r.error.issues[0];
    throw new ServiceError(400, "VALIDATION_ERROR", `${i.path.join(".") || "content"}: ${i.message}`);
  }
  return r.data;
}
const notFound = () => new ServiceError(404, "NOT_FOUND", "Item not found.");
const ownerOnly = (sc: "all" | "own", viewerId: string, ownerId: string | null) => {
  if (sc === "own" && ownerId !== viewerId) throw new ServiceError(403, "FORBIDDEN", "You can only change items you created.");
};

export async function listEntity(entity: Entity, v: Viewer, page: number) {
  const sc = scope(entity, v);
  const skip = (page - 1) * PAGE;
  const own = (field: string) => (sc === "own" ? { [field]: v.id } : {});
  const out = async (total: number, items: { id: string; label: string; sub: string }[]) => ({ total, page, totalPages: Math.max(1, Math.ceil(total / PAGE)), items });
  switch (entity) {
    case "course": { const w = own("ownerId"); const [t, r] = await Promise.all([prisma.course.count({ where: w }), prisma.course.findMany({ where: w, orderBy: { title: "asc" }, skip, take: PAGE, select: { id: true, title: true, slug: true, published: true } })]); return out(t, r.map((x) => ({ id: x.id, label: x.title, sub: `${x.slug} · ${x.published ? "published" : "draft"}` }))); }
    case "lesson": { const w: Prisma.LessonWhereInput = sc === "own" ? { module: { course: { ownerId: v.id } } } : {}; const [t, r] = await Promise.all([prisma.lesson.count({ where: w }), prisma.lesson.findMany({ where: w, orderBy: { title: "asc" }, skip, take: PAGE, select: { id: true, title: true, slug: true, module: { select: { course: { select: { slug: true } } } } } })]); return out(t, r.map((x) => ({ id: x.id, label: x.title, sub: `${x.module.course.slug}/${x.slug}` }))); }
    case "quiz": { const w = own("ownerId"); const [t, r] = await Promise.all([prisma.quiz.count({ where: w }), prisma.quiz.findMany({ where: w, orderBy: { title: "asc" }, skip, take: PAGE, select: { id: true, title: true, slug: true, kind: true, published: true } })]); return out(t, r.map((x) => ({ id: x.id, label: x.title, sub: `${x.slug} · ${x.kind.toLowerCase()} · ${x.published ? "published" : "draft"}` }))); }
    case "project": { const w = own("createdById"); const [t, r] = await Promise.all([prisma.project.count({ where: w }), prisma.project.findMany({ where: w, orderBy: { title: "asc" }, skip, take: PAGE, select: { id: true, title: true, slug: true, status: true } })]); return out(t, r.map((x) => ({ id: x.id, label: x.title, sub: `${x.slug} · ${x.status.toLowerCase()}` }))); }
    case "doc": { const [t, r] = await Promise.all([prisma.docEntry.count(), prisma.docEntry.findMany({ orderBy: [{ technology: "asc" }, { title: "asc" }], skip, take: PAGE, select: { id: true, title: true, technology: true, slug: true } })]); return out(t, r.map((x) => ({ id: x.id, label: x.title, sub: `${x.technology}/${x.slug}` }))); }
    case "problem": { const [t, r] = await Promise.all([prisma.problem.count(), prisma.problem.findMany({ orderBy: { title: "asc" }, skip, take: PAGE, select: { id: true, title: true, slug: true, difficulty: true, published: true } })]); return out(t, r.map((x) => ({ id: x.id, label: x.title, sub: `${x.slug} · ${x.difficulty.toLowerCase()} · ${x.published ? "published" : "draft"}` }))); }
    case "contest": { const [t, r] = await Promise.all([prisma.contest.count(), prisma.contest.findMany({ orderBy: { startsAt: "desc" }, skip, take: PAGE, select: { id: true, title: true, slug: true, startsAt: true } })]); return out(t, r.map((x) => ({ id: x.id, label: x.title, sub: `${x.slug} · starts ${x.startsAt.toISOString().slice(0, 16)}Z` }))); }
  }
}

/** The editable JSON for one item. Problems include their tests; only content managers can reach them. */
export async function getEntity(entity: Entity, v: Viewer, id: string): Promise<Record<string, unknown>> {
  const sc = scope(entity, v);
  switch (entity) {
    case "course": { const c = await prisma.course.findUnique({ where: { id } }); if (!c) throw notFound(); ownerOnly(sc, v.id, c.ownerId); return { slug: c.slug, title: c.title, description: c.description, category: c.category, level: c.level, published: c.published }; }
    case "lesson": { const l = await prisma.lesson.findUnique({ where: { id }, include: { module: { include: { course: true } } } }); if (!l) throw notFound(); ownerOnly(sc, v.id, l.module.course.ownerId); return { courseSlug: l.module.course.slug, moduleTitle: l.module.title, slug: l.slug, title: l.title, content: l.content, position: l.position }; }
    case "quiz": { const q = await prisma.quiz.findUnique({ where: { id }, include: { questions: { orderBy: { position: "asc" } } } }); if (!q) throw notFound(); ownerOnly(sc, v.id, q.ownerId); return { slug: q.slug, title: q.title, description: q.description, topic: q.topic, kind: q.kind, timeLimitSec: q.timeLimitSec, passMarkPercent: q.passMarkPercent, maxAttempts: q.maxAttempts, shuffleQuestions: q.shuffleQuestions, published: q.published, questions: q.questions.map((x) => ({ type: x.type, prompt: x.prompt, codeSnippet: x.codeSnippet, options: x.options, answer: x.answer, explanation: x.explanation, section: x.section, skill: x.skill, points: x.points })) }; }
    case "project": { const p = await prisma.project.findUnique({ where: { id } }); if (!p) throw notFound(); ownerOnly(sc, v.id, p.createdById); return { slug: p.slug, title: p.title, summary: p.summary, requirements: p.requirements, objectives: p.objectives, milestones: p.milestones, criteria: p.criteria, rubric: p.rubric, starterFiles: p.starterFiles, status: p.status }; }
    case "doc": { const d = await prisma.docEntry.findUnique({ where: { id } }); if (!d) throw notFound(); return { technology: d.technology, slug: d.slug, title: d.title, definition: d.definition, syntax: d.syntax, explanation: d.explanation, parameters: d.parameters, returns: d.returns, examples: d.examples, commonMistakes: d.commonMistakes, related: d.related, tags: d.tags, published: d.published }; }
    case "problem": { const p = await prisma.problem.findUnique({ where: { id }, include: { starters: true, testCases: { orderBy: { position: "asc" } } } }); if (!p) throw notFound(); return { slug: p.slug, title: p.title, description: p.description, difficulty: p.difficulty, category: p.category, tags: p.tags, inputFormat: p.inputFormat, outputFormat: p.outputFormat, constraints: p.constraints, samples: p.samples, hints: p.hints, editorial: p.editorial, timeComplexity: p.timeComplexity, spaceComplexity: p.spaceComplexity, timeLimitMs: p.timeLimitMs, memoryLimitMb: p.memoryLimitMb, relatedSlugs: p.relatedSlugs, published: p.published, starters: Object.fromEntries(p.starters.map((s) => [s.language, s.code])), tests: p.testCases.map((t) => ({ input: t.input, expected: t.expected, isPublic: t.isPublic })) }; }
    case "contest": { const c = await prisma.contest.findUnique({ where: { id }, include: { problems: { orderBy: { position: "asc" }, include: { problem: { select: { slug: true } } } } } }); if (!c) throw notFound(); return { slug: c.slug, title: c.title, description: c.description, startsAt: c.startsAt.toISOString(), endsAt: c.endsAt.toISOString(), penaltyMinutes: c.penaltyMinutes, published: c.published, problems: c.problems.map((p) => p.problem.slug) }; }
  }
}

export async function saveEntity(entity: Entity, v: Viewer, id: string | null, data: unknown): Promise<{ id: string }> {
  const sc = scope(entity, v);
  const done = async (rid: string, label: string) => { await audit(v.id, `content.${id ? "update" : "create"}`, entity, rid, `${id ? "Updated" : "Created"} ${entity} ${label}`); return { id: rid }; };
  const conflict = (what: string) => new ServiceError(409, "CONFLICT", `${what} already exists.`);

  switch (entity) {
    case "course": {
      const d = parse(courseSchema, data);
      if (id) { const c = await prisma.course.findUnique({ where: { id }, select: { ownerId: true } }); if (!c) throw notFound(); ownerOnly(sc, v.id, c.ownerId); }
      const clash = await prisma.course.findFirst({ where: { slug: d.slug, ...(id ? { id: { not: id } } : {}) }, select: { id: true } });
      if (clash) throw conflict("A course with that slug");
      const row = id ? await prisma.course.update({ where: { id }, data: d }) : await prisma.course.create({ data: { ...d, ownerId: v.id } });
      return done(row.id, d.slug);
    }
    case "lesson": {
      const d = parse(lessonSchema, data);
      const course = await prisma.course.findUnique({ where: { slug: d.courseSlug }, select: { id: true, ownerId: true } });
      if (!course) throw new ServiceError(404, "NOT_FOUND", "No course with that slug.");
      ownerOnly(sc, v.id, course.ownerId);
      const clash = await prisma.lesson.findFirst({ where: { slug: d.slug, module: { courseId: course.id }, ...(id ? { id: { not: id } } : {}) }, select: { id: true } });
      if (clash) throw conflict("A lesson with that slug in this course");
      let mod = await prisma.courseModule.findFirst({ where: { courseId: course.id, title: d.moduleTitle } });
      if (!mod) {
        const last = await prisma.courseModule.findFirst({ where: { courseId: course.id }, orderBy: { position: "desc" }, select: { position: true } });
        mod = await prisma.courseModule.create({ data: { courseId: course.id, title: d.moduleTitle, position: (last?.position ?? 0) + 1 } });
      }
      const body = { moduleId: mod.id, slug: d.slug, title: d.title, content: d.content, position: d.position };
      if (id) { const existing = await prisma.lesson.findUnique({ where: { id }, select: { module: { select: { course: { select: { ownerId: true } } } } } }); if (!existing) throw notFound(); ownerOnly(sc, v.id, existing.module.course.ownerId); }
      const row = id ? await prisma.lesson.update({ where: { id }, data: body }) : await prisma.lesson.create({ data: body });
      return done(row.id, `${d.courseSlug}/${d.slug}`);
    }
    case "quiz": {
      const d = parse(quizSchema, data);
      if (id) { const q = await prisma.quiz.findUnique({ where: { id }, select: { ownerId: true } }); if (!q) throw notFound(); ownerOnly(sc, v.id, q.ownerId); }
      const clash = await prisma.quiz.findFirst({ where: { slug: d.slug, ...(id ? { id: { not: id } } : {}) }, select: { id: true } });
      if (clash) throw conflict("A quiz with that slug");
      const { questions, ...scalar } = d;
      const row = await prisma.$transaction(async (tx) => {
        const quiz = id ? await tx.quiz.update({ where: { id }, data: scalar }) : await tx.quiz.create({ data: { ...scalar, ownerId: v.id } });
        for (const [i, q] of questions.entries()) {
          const qd = { type: q.type, prompt: q.prompt, codeSnippet: q.codeSnippet ?? null, options: q.options ? J(q.options) : undefined, answer: J(q.answer), explanation: q.explanation, section: q.section ?? null, skill: q.skill ?? null, points: q.points };
          await tx.quizQuestion.upsert({ where: { quizId_position: { quizId: quiz.id, position: i + 1 } }, update: qd, create: { quizId: quiz.id, position: i + 1, ...qd } });
        }
        await tx.quizQuestion.deleteMany({ where: { quizId: quiz.id, position: { gt: questions.length } } });
        return quiz;
      });
      return done(row.id, d.slug);
    }
    case "project": {
      const d = parse(projectSchema, data);
      if (id) { const p = await prisma.project.findUnique({ where: { id }, select: { createdById: true } }); if (!p) throw notFound(); ownerOnly(sc, v.id, p.createdById); }
      const clash = await prisma.project.findFirst({ where: { slug: d.slug, ...(id ? { id: { not: id } } : {}) }, select: { id: true } });
      if (clash) throw conflict("A project with that slug");
      const body = { ...d, milestones: J(d.milestones), criteria: J(d.criteria), rubric: J(d.rubric), starterFiles: J(d.starterFiles) };
      const row = id ? await prisma.project.update({ where: { id }, data: body }) : await prisma.project.create({ data: { ...body, createdById: v.id } });
      return done(row.id, d.slug);
    }
    case "doc": {
      const d = parse(docSchema, data);
      const clash = await prisma.docEntry.findFirst({ where: { technology: d.technology, slug: d.slug, ...(id ? { id: { not: id } } : {}) }, select: { id: true } });
      if (clash) throw conflict("A reference entry with that technology and slug");
      const body = { ...d, returns: d.returns ?? null, parameters: J(d.parameters), examples: J(d.examples) };
      const row = id ? await prisma.docEntry.update({ where: { id }, data: body }) : await prisma.docEntry.create({ data: body });
      return done(row.id, `${d.technology}/${d.slug}`);
    }
    case "problem": {
      const d = parse(problemSchema, data);
      const clash = await prisma.problem.findFirst({ where: { slug: d.slug, ...(id ? { id: { not: id } } : {}) }, select: { id: true } });
      if (clash) throw conflict("A problem with that slug");
      const { starters, tests, ...scalar } = d;
      const row = await prisma.$transaction(async (tx) => {
        const body = { ...scalar, samples: J(scalar.samples), editorial: scalar.editorial ?? null, timeComplexity: scalar.timeComplexity ?? null, spaceComplexity: scalar.spaceComplexity ?? null };
        const p = id ? await tx.problem.update({ where: { id }, data: body }) : await tx.problem.create({ data: body });
        const langs = Object.keys(starters);
        for (const language of langs) await tx.problemStarter.upsert({ where: { problemId_language: { problemId: p.id, language } }, update: { code: starters[language as keyof typeof starters]! }, create: { problemId: p.id, language, code: starters[language as keyof typeof starters]! } });
        await tx.problemStarter.deleteMany({ where: { problemId: p.id, language: { notIn: langs } } });
        for (const [i, t] of tests.entries()) await tx.testCase.upsert({ where: { problemId_position: { problemId: p.id, position: i + 1 } }, update: t, create: { problemId: p.id, position: i + 1, ...t } });
        await tx.testCase.deleteMany({ where: { problemId: p.id, position: { gt: tests.length } } });
        return p;
      });
      return done(row.id, d.slug);
    }
    case "contest": {
      const d = parse(contestSchema, data);
      const clash = await prisma.contest.findFirst({ where: { slug: d.slug, ...(id ? { id: { not: id } } : {}) }, select: { id: true } });
      if (clash) throw conflict("A contest with that slug");
      const probs = await prisma.problem.findMany({ where: { slug: { in: d.problems } }, select: { id: true, slug: true } });
      if (probs.length !== new Set(d.problems).size) throw new ServiceError(400, "VALIDATION_ERROR", "problems: every slug must be an existing problem.");
      const byslug = new Map(probs.map((p) => [p.slug, p.id]));
      if (id) {
        const cur = await prisma.contest.findUnique({ where: { id }, include: { problems: { include: { problem: { select: { slug: true } } }, orderBy: { position: "asc" } } } });
        if (!cur) throw notFound();
        // Integrity: once a contest has started, its clock and problem set are frozen.
        if (cur.startsAt.getTime() <= Date.now()) {
          const same = cur.startsAt.toISOString() === new Date(d.startsAt).toISOString() && cur.endsAt.toISOString() === new Date(d.endsAt).toISOString() && cur.penaltyMinutes === d.penaltyMinutes && JSON.stringify(cur.problems.map((p) => p.problem.slug)) === JSON.stringify(d.problems);
          if (!same) throw new ServiceError(409, "CONTEST_STARTED", "A contest that has started cannot change its times, penalty or problems.");
        }
      }
      const row = await prisma.$transaction(async (tx) => {
        const body = { slug: d.slug, title: d.title, description: d.description, startsAt: new Date(d.startsAt), endsAt: new Date(d.endsAt), penaltyMinutes: d.penaltyMinutes, published: d.published };
        const c = id ? await tx.contest.update({ where: { id }, data: body }) : await tx.contest.create({ data: body });
        if (!id || (await tx.contestProblem.count({ where: { contestId: c.id } })) === 0 || c.startsAt.getTime() > Date.now()) {
          await tx.contestProblem.deleteMany({ where: { contestId: c.id } });
          await tx.contestProblem.createMany({ data: d.problems.map((s, i) => ({ contestId: c.id, problemId: byslug.get(s)!, label: String.fromCharCode(65 + i), position: i + 1 })) });
        }
        return c;
      });
      return done(row.id, d.slug);
    }
  }
}

export async function deleteEntity(entity: Entity, v: Viewer, id: string) {
  const sc = scope(entity, v);
  const label = async () => {
    switch (entity) {
      case "course": { const c = await prisma.course.findUnique({ where: { id }, select: { slug: true, ownerId: true } }); if (!c) throw notFound(); ownerOnly(sc, v.id, c.ownerId); await prisma.course.delete({ where: { id } }); return c.slug; }
      case "lesson": { const l = await prisma.lesson.findUnique({ where: { id }, select: { slug: true, module: { select: { course: { select: { ownerId: true } } } } } }); if (!l) throw notFound(); ownerOnly(sc, v.id, l.module.course.ownerId); await prisma.lesson.delete({ where: { id } }); return l.slug; }
      case "quiz": { const q = await prisma.quiz.findUnique({ where: { id }, select: { slug: true, ownerId: true } }); if (!q) throw notFound(); ownerOnly(sc, v.id, q.ownerId); await prisma.quiz.delete({ where: { id } }); return q.slug; }
      case "project": { const p = await prisma.project.findUnique({ where: { id }, select: { slug: true, createdById: true } }); if (!p) throw notFound(); ownerOnly(sc, v.id, p.createdById); await prisma.project.delete({ where: { id } }); return p.slug; }
      case "doc": { const d = await prisma.docEntry.findUnique({ where: { id }, select: { slug: true } }); if (!d) throw notFound(); await prisma.docEntry.delete({ where: { id } }); return d.slug; }
      case "problem": { const p = await prisma.problem.findUnique({ where: { id }, select: { slug: true } }); if (!p) throw notFound(); await prisma.problem.delete({ where: { id } }); return p.slug; }
      case "contest": { const c = await prisma.contest.findUnique({ where: { id }, select: { slug: true, startsAt: true } }); if (!c) throw notFound(); if (c.startsAt.getTime() <= Date.now()) throw new ServiceError(409, "CONTEST_STARTED", "A contest that has started cannot be deleted. Unpublish it instead."); await prisma.contest.delete({ where: { id } }); return c.slug; }
    }
  };
  const slug = await label();
  await audit(v.id, "content.delete", entity, id, `Deleted ${entity} ${slug}`);
}
