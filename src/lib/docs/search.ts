export const TECHNOLOGIES = ["html", "css", "javascript", "python", "sql", "git", "http"] as const;
export type Technology = (typeof TECHNOLOGIES)[number];

export const TECHNOLOGY_LABELS: Record<Technology, string> = {
  html: "HTML",
  css: "CSS",
  javascript: "JavaScript",
  python: "Python",
  sql: "SQL",
  git: "Git",
  http: "HTTP",
};

export function isTechnology(value: string): value is Technology {
  return (TECHNOLOGIES as readonly string[]).includes(value);
}

/** Lowercased search terms, at most 6, each between 1 and 40 characters. Empty input gives no terms. */
export function parseSearchTerms(raw: string | null | undefined): string[] {
  if (!raw) return [];
  const terms = raw
    .toLowerCase()
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 0)
    .map((t) => t.slice(0, 40));
  return [...new Set(terms)].slice(0, 6);
}

export interface SearchableDoc {
  technology: string;
  slug: string;
  title: string;
  definition: string;
  explanation: string;
  tags: string[];
}

/** Relevance: exact title 20, title hit 10, tag exact 6, definition 3, explanation 1, per term. 0 means no match. */
export function scoreDoc(doc: SearchableDoc, terms: string[]): number {
  if (terms.length === 0) return 0;
  const title = doc.title.toLowerCase();
  const def = doc.definition.toLowerCase();
  const exp = doc.explanation.toLowerCase();
  const tags = doc.tags.map((t) => t.toLowerCase());
  let total = 0;
  for (const term of terms) {
    let s = 0;
    if (title === term) s += 20;
    else if (title.includes(term)) s += 10;
    if (tags.includes(term)) s += 6;
    else if (tags.some((t) => t.includes(term))) s += 2;
    if (def.includes(term)) s += 3;
    if (exp.includes(term)) s += 1;
    if (doc.technology.toLowerCase() === term) s += 1;
    if (s === 0) return 0; // every term must match somewhere
    total += s;
  }
  return total;
}

export function rankDocs<T extends SearchableDoc>(docs: T[], terms: string[]): T[] {
  if (terms.length === 0) return docs.slice().sort((a, b) => a.title.localeCompare(b.title));
  return docs
    .map((d) => ({ d, s: scoreDoc(d, terms) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || a.d.title.localeCompare(b.d.title))
    .map((x) => x.d);
}

export function paginate<T>(items: T[], page: number, pageSize: number) {
  const size = Math.min(Math.max(1, Math.floor(pageSize)), 50);
  const totalPages = Math.max(1, Math.ceil(items.length / size));
  const current = Math.min(Math.max(1, Math.floor(page)), totalPages);
  return { items: items.slice((current - 1) * size, current * size), page: current, pageSize: size, total: items.length, totalPages };
}
