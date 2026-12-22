import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { isTechnology, paginate, parseSearchTerms, rankDocs } from "@/lib/docs/search";

const MAX_CANDIDATES = 300;

export function buildDocWhere(opts: { terms: string[]; technology?: string; tag?: string }): Prisma.DocEntryWhereInput {
  const and: Prisma.DocEntryWhereInput[] = [{ published: true }];
  if (opts.technology && isTechnology(opts.technology)) and.push({ technology: opts.technology });
  if (opts.tag) and.push({ tags: { has: opts.tag } });
  for (const term of opts.terms) {
    and.push({
      OR: [
        { title: { contains: term, mode: "insensitive" } },
        { definition: { contains: term, mode: "insensitive" } },
        { explanation: { contains: term, mode: "insensitive" } },
        { tags: { has: term } },
        { technology: { equals: term, mode: "insensitive" } },
      ],
    });
  }
  return { AND: and };
}

/**
 * Database filter first (so only matching rows are loaded), then relevance ranking in memory.
 * The candidate cap keeps memory bounded; with the current library size it is never reached.
 */
export async function searchDocs(input: { q?: string; technology?: string; tag?: string; page: number; pageSize: number }) {
  const terms = parseSearchTerms(input.q);
  const rows = await prisma.docEntry.findMany({
    where: buildDocWhere({ terms, technology: input.technology, tag: input.tag }),
    take: MAX_CANDIDATES,
    select: { id: true, technology: true, slug: true, title: true, definition: true, explanation: true, tags: true },
  });
  const ranked = rankDocs(rows, terms);
  const page = paginate(ranked, input.page, input.pageSize);
  return {
    ...page,
    items: page.items.map(({ explanation: _explanation, ...rest }) => rest),
    query: terms.join(" "),
  };
}

export async function getDocFacets() {
  const rows = await prisma.docEntry.findMany({ where: { published: true }, select: { technology: true, tags: true } });
  const technologies = new Map<string, number>();
  const tags = new Map<string, number>();
  for (const r of rows) {
    technologies.set(r.technology, (technologies.get(r.technology) ?? 0) + 1);
    for (const t of r.tags) tags.set(t, (tags.get(t) ?? 0) + 1);
  }
  return {
    technologies: [...technologies.entries()].map(([name, count]) => ({ name, count })),
    tags: [...tags.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 30).map(([name, count]) => ({ name, count })),
  };
}

export async function getDocEntry(technology: string, slug: string) {
  return prisma.docEntry.findFirst({ where: { technology, slug, published: true } });
}
