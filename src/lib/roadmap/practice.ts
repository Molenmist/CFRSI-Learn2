import type { RoadmapModuleView } from "@/lib/roadmap/service";

export type Difficulty = "EASY" | "MEDIUM" | "HARD";
export const DIFFICULTIES: Difficulty[] = ["EASY", "MEDIUM", "HARD"];

export interface PracticeItem { id: string; title: string; href: string; difficulty: string; done: boolean; module: string; topic: string }
export interface PracticeFilter { difficulty?: string; status?: string; q?: string }

/** Every DSA practice problem from the roadmap, once each (a problem can appear under more than one topic). */
export function flattenProblems(modules: Pick<RoadmapModuleView, "title" | "topics">[]): PracticeItem[] {
  const seen = new Set<string>(), out: PracticeItem[] = [];
  for (const m of modules) for (const t of m.topics) for (const p of t.problems) {
    if (seen.has(p.id)) continue;
    seen.add(p.id);
    out.push({ id: p.id, title: p.title, href: p.href, difficulty: p.difficulty, done: p.done, module: m.title, topic: t.title });
  }
  return out;
}

export function filterProblems(items: PracticeItem[], f: PracticeFilter): PracticeItem[] {
  const q = (f.q ?? "").trim().toLowerCase();
  return items.filter((p) =>
    (!f.difficulty || f.difficulty === "all" || p.difficulty === f.difficulty.toUpperCase())
    && (!f.status || f.status === "all" || (f.status === "done" ? p.done : f.status === "todo" ? !p.done : true))
    && (!q || `${p.title} ${p.topic} ${p.module}`.toLowerCase().includes(q)));
}

export function practiceSummary(items: PracticeItem[]) {
  const by = Object.fromEntries(DIFFICULTIES.map((d) => [d, { total: 0, done: 0 }])) as Record<Difficulty, { total: number; done: number }>;
  for (const p of items) { const k = p.difficulty as Difficulty; if (by[k]) { by[k].total++; if (p.done) by[k].done++; } }
  const done = items.filter((p) => p.done).length;
  return { total: items.length, done, percent: items.length ? Math.round((done / items.length) * 100) : 0, byDifficulty: by };
}
