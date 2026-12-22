import { prisma } from "@/lib/prisma";
import { dayKey } from "@/lib/gamification/rules";
import type { ProgressRow, ProgressStore } from "./progress";

const toRow = (r: { lessonSlug: string; completedAt: Date | null; secondsSpent: number; lastVisitedAt: Date }): ProgressRow =>
  ({ slug: r.lessonSlug, completedAt: r.completedAt, secondsSpent: r.secondsSpent, lastVisitedAt: r.lastVisitedAt });

export const prismaProgressStore: ProgressStore = {
  async get(userId, slug) {
    const r = await prisma.contentProgress.findUnique({ where: { userId_lessonSlug: { userId, lessonSlug: slug } } });
    return r ? toRow(r) : null;
  },
  async save(userId, row) {
    const data = { completedAt: row.completedAt, secondsSpent: row.secondsSpent, lastVisitedAt: row.lastVisitedAt };
    await prisma.contentProgress.upsert({ where: { userId_lessonSlug: { userId, lessonSlug: row.slug } }, update: data, create: { userId, lessonSlug: row.slug, ...data } });
  },
  async list(userId) {
    return (await prisma.contentProgress.findMany({ where: { userId } })).map(toRow);
  },
  async markActivityDay(userId, now) {
    await prisma.activityDay.createMany({ data: [{ userId, day: dayKey(now) }], skipDuplicates: true });
  },
};
