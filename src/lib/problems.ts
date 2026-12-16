import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

/**
 * Problems that belong to a published contest which has not finished are hidden from the public library,
 * the API and search. Their statements, hints and editorials open to everyone once the contest ends.
 */
export async function lockedProblemIds(now: Date = new Date()): Promise<string[]> {
  const rows = await prisma.contestProblem.findMany({
    where: { contest: { published: true, endsAt: { gt: now } } },
    select: { problemId: true },
  });
  return [...new Set(rows.map((r) => r.problemId))];
}

export async function listProblems(
  filters: { q?: string; difficulty?: "EASY" | "MEDIUM" | "HARD"; category?: string; page: number; pageSize: number },
  userId: string | null,
) {
  const locked = await lockedProblemIds();
  const where: Prisma.ProblemWhereInput = {
    published: true,
    ...(locked.length ? { id: { notIn: locked } } : {}),
    ...(filters.difficulty ? { difficulty: filters.difficulty } : {}),
    ...(filters.category ? { category: filters.category as Prisma.ProblemWhereInput["category"] } : {}),
    ...(filters.q ? { OR: [{ title: { contains: filters.q, mode: "insensitive" } }, { tags: { has: filters.q.toLowerCase() } }] } : {}),
  };
  const [total, rows] = await Promise.all([
    prisma.problem.count({ where }),
    prisma.problem.findMany({
      where,
      orderBy: [{ difficulty: "asc" }, { title: "asc" }],
      skip: (filters.page - 1) * filters.pageSize,
      take: filters.pageSize,
      select: { id: true, slug: true, title: true, difficulty: true, category: true, tags: true },
    }),
  ]);
  const solved = new Set<string>();
  if (userId && rows.length) {
    const subs = await prisma.submission.findMany({
      where: { userId, status: "ACCEPTED", problemId: { in: rows.map((r) => r.id) } },
      select: { problemId: true },
      distinct: ["problemId"],
    });
    for (const s of subs) solved.add(s.problemId);
  }
  return {
    total,
    page: filters.page,
    pageSize: filters.pageSize,
    totalPages: Math.max(1, Math.ceil(total / filters.pageSize)),
    items: rows.map(({ id, ...r }) => ({ ...r, solved: solved.has(id) })),
  };
}

export interface ProblemDetail {
  id: string;
  slug: string;
  title: string;
  description: string;
  difficulty: "EASY" | "MEDIUM" | "HARD";
  category: string;
  tags: string[];
  inputFormat: string;
  outputFormat: string;
  constraints: string;
  samples: { input: string; output: string; explanation?: string }[];
  hints: string[];
  editorial: string | null;
  timeComplexity: string | null;
  spaceComplexity: string | null;
  timeLimitMs: number;
  memoryLimitMb: number;
  starters: Record<string, string>;
  related: { slug: string; title: string }[];
}

function parseSamples(v: unknown): ProblemDetail["samples"] {
  if (!Array.isArray(v)) return [];
  return v.flatMap((s) => {
    if (!s || typeof s !== "object") return [];
    const o = s as Record<string, unknown>;
    if (typeof o.input !== "string" || typeof o.output !== "string") return [];
    return [{ input: o.input, output: o.output, ...(typeof o.explanation === "string" ? { explanation: o.explanation } : {}) }];
  });
}

/**
 * Loads a problem for display. TestCase rows are never selected here, so hidden tests cannot reach a page or API response.
 * When `includeLocked` is true (contest pages, after their own access check) a contest problem may be returned;
 * editorial and complexity are withheld unless `showEditorial` is true.
 */
export async function getProblemDetail(slug: string, opts: { includeLocked?: boolean; showEditorial?: boolean } = {}): Promise<ProblemDetail | null> {
  const p = await prisma.problem.findFirst({
    where: { slug, published: true },
    select: {
      id: true, slug: true, title: true, description: true, difficulty: true, category: true, tags: true,
      inputFormat: true, outputFormat: true, constraints: true, samples: true, hints: true, editorial: true,
      timeComplexity: true, spaceComplexity: true, timeLimitMs: true, memoryLimitMb: true, relatedSlugs: true,
      starters: { select: { language: true, code: true } },
    },
  });
  if (!p) return null;
  const locked = await lockedProblemIds();
  const isLocked = locked.includes(p.id);
  if (isLocked && !opts.includeLocked) return null;
  const showEditorial = !isLocked || opts.showEditorial === true;

  const relatedRows = p.relatedSlugs.length
    ? await prisma.problem.findMany({
        where: { slug: { in: p.relatedSlugs }, published: true, ...(locked.length ? { id: { notIn: locked } } : {}) },
        select: { slug: true, title: true },
      })
    : [];
  return {
    id: p.id, slug: p.slug, title: p.title, description: p.description, difficulty: p.difficulty, category: p.category,
    tags: p.tags, inputFormat: p.inputFormat, outputFormat: p.outputFormat, constraints: p.constraints,
    samples: parseSamples(p.samples),
    hints: showEditorial ? p.hints : [],
    editorial: showEditorial ? p.editorial : null,
    timeComplexity: showEditorial ? p.timeComplexity : null,
    spaceComplexity: showEditorial ? p.spaceComplexity : null,
    timeLimitMs: p.timeLimitMs, memoryLimitMb: p.memoryLimitMb,
    starters: Object.fromEntries(p.starters.map((s) => [s.language, s.code])),
    related: relatedRows,
  };
}

/** Server-only. Never expose the return value of this function to a client. */
export async function loadTestsForJudging(problemId: string, publicOnly: boolean) {
  const rows = await prisma.testCase.findMany({
    where: { problemId, ...(publicOnly ? { isPublic: true } : {}) },
    orderBy: { position: "asc" },
    select: { position: true, isPublic: true, input: true, expected: true },
  });
  return rows.map((r) => ({ index: r.position, isPublic: r.isPublic, input: r.input, expected: r.expected }));
}
