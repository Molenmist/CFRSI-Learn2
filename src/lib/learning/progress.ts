import { z } from "zod";
import { CATALOG } from "@/content/catalog";
import { ServiceError } from "@/lib/service-error";

/** Seconds that one heartbeat can credit at most. */
export const MAX_HEARTBEAT_SECONDS = 60;
export const XP_LESSON = 10; // same value as XP.lesson in gamification/rules.ts

const slug = z.string().min(1).max(64).regex(/^[a-z0-9-]+$/);
export const progressSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("visit"), slug }).strict(),
  z.object({ action: z.literal("complete"), slug }).strict(),
  z.object({ action: z.literal("uncomplete"), slug }).strict(),
  z.object({ action: z.literal("time"), slug, seconds: z.number().int().min(1).max(120) }).strict(),
]);
export type ProgressInput = z.infer<typeof progressSchema>;

export interface ProgressRow { slug: string; completedAt: Date | null; secondsSpent: number; lastVisitedAt: Date }
export interface ProgressStore {
  get(userId: string, slug: string): Promise<ProgressRow | null>;
  /** Insert or update the single row for (user, slug). Never creates duplicates. */
  save(userId: string, row: ProgressRow): Promise<void>;
  list(userId: string): Promise<ProgressRow[]>;
  /** Counts today as a learning day for the streak. Idempotent. */
  markActivityDay(userId: string, now: Date): Promise<void>;
}

export const knownLessonSlugs = (): string[] => CATALOG.map((l) => l.slug);

/**
 * Time is credited by the server, never trusted from the client: at most MAX_HEARTBEAT_SECONDS per call, at most what the client
 * asked for, and never more than the wall-clock time since this lesson was last seen. So hammering the endpoint adds nothing.
 */
export function creditSeconds(requested: number, lastSeen: Date | null, now: Date): number {
  if (!lastSeen) return 0;
  const elapsed = Math.max(0, Math.floor((now.getTime() - lastSeen.getTime()) / 1000));
  return Math.max(0, Math.min(requested, MAX_HEARTBEAT_SECONDS, elapsed));
}

export async function applyProgress(
  store: ProgressStore, userId: string, input: ProgressInput,
  deps: { now?: Date; awardXp: (userId: string, kind: "lesson", refId: string, points: number) => Promise<void>; slugs?: string[] },
): Promise<ProgressRow> {
  const now = deps.now ?? new Date();
  if (!(deps.slugs ?? knownLessonSlugs()).includes(input.slug)) throw new ServiceError(404, "NOT_FOUND", "Lesson not found.");
  const existing = await store.get(userId, input.slug);
  const row: ProgressRow = existing ? { ...existing } : { slug: input.slug, completedAt: null, secondsSpent: 0, lastVisitedAt: now };

  switch (input.action) {
    case "visit":
      row.lastVisitedAt = now;
      break;
    case "complete":
      row.completedAt = row.completedAt ?? now;
      row.lastVisitedAt = now;
      await deps.awardXp(userId, "lesson", `builtin:${input.slug}`, XP_LESSON); // once per (user, lesson): unique in XpEvent, so re-completing never adds XP
      break;
    case "uncomplete":
      row.completedAt = null;
      break;
    case "time": {
      const credit = creditSeconds(input.seconds, existing ? existing.lastVisitedAt : null, now);
      row.secondsSpent += credit;
      row.lastVisitedAt = now;
      if (credit > 0) await store.markActivityDay(userId, now);
      break;
    }
  }
  await store.save(userId, row);
  return row;
}

export interface ProgressSummary {
  total: number; completed: number; percent: number; secondsTotal: number;
  completedSlugs: string[];
  /** most recently visited lesson that is not finished yet */
  current: string | null;
  /** first unfinished lesson in course order */
  next: string | null;
  bySlug: Record<string, { completed: boolean; seconds: number }>;
}

export function summarize(rows: ProgressRow[], slugs: string[] = knownLessonSlugs()): ProgressSummary {
  const valid = new Set(slugs);
  const mine = rows.filter((r) => valid.has(r.slug)); // lessons that no longer exist are ignored, not counted
  const bySlug: ProgressSummary["bySlug"] = {};
  for (const r of mine) bySlug[r.slug] = { completed: r.completedAt !== null, seconds: r.secondsSpent };
  const completedSlugs = slugs.filter((s) => bySlug[s]?.completed);
  const current = [...mine].filter((r) => r.completedAt === null).sort((a, b) => b.lastVisitedAt.getTime() - a.lastVisitedAt.getTime())[0]?.slug ?? null;
  return {
    total: slugs.length, completed: completedSlugs.length, percent: slugs.length ? Math.round((completedSlugs.length / slugs.length) * 100) : 0,
    secondsTotal: mine.reduce((n, r) => n + r.secondsSpent, 0), completedSlugs, current,
    next: slugs.find((s) => !bySlug[s]?.completed) ?? null, bySlug,
  };
}

export function formatStudyTime(seconds: number): string {
  if (seconds < 60) return seconds <= 0 ? "no time yet" : "under a minute";
  const m = Math.floor(seconds / 60);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60), r = m % 60;
  return r ? `${h} h ${r} min` : `${h} h`;
}
