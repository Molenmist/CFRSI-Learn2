import { prisma } from "@/lib/prisma";
import { notify } from "@/lib/notifications";
import {
  BADGES, XP, challengeProgress, challengeWindow, computeStreak, dailyChallenge, dayKey, earnedBadgeCodes, levelForXp,
  weeklyChallenge, type ChallengeDef, type UserStats, type XpKind,
} from "@/lib/gamification/rules";

/**
 * Awards XP exactly once per (user, kind, refId): the unique index makes repeats no-ops, so retries, double clicks
 * and re-submissions can never inflate XP. Everything is decided here on the server. Never throws.
 */
export async function awardXp(userId: string, kind: XpKind, refId: string, points: number): Promise<void> {
  try {
    const created = await prisma.xpEvent.createMany({ data: [{ userId, kind, refId, points }], skipDuplicates: true });
    await prisma.activityDay.createMany({ data: [{ userId, day: dayKey(new Date()) }], skipDuplicates: true });
    if (created.count > 0) {
      await evaluateBadges(userId);
      await settleChallenges(userId);
    }
  } catch (e) {
    console.error("awardXp failed:", e instanceof Error ? e.message : "unknown");
  }
}

export async function getStats(userId: string): Promise<UserStats> {
  const [xp, kinds, days, certificates] = await Promise.all([
    prisma.xpEvent.aggregate({ where: { userId }, _sum: { points: true } }),
    prisma.xpEvent.groupBy({ by: ["kind"], where: { userId }, _count: { _all: true } }),
    prisma.activityDay.findMany({ where: { userId }, select: { day: true } }),
    prisma.certificate.count({ where: { userId, status: "ISSUED" } }),
  ]);
  const count = (k: string) => kinds.find((x) => x.kind === k)?._count._all ?? 0;
  const streak = computeStreak(days.map((d) => d.day), dayKey(new Date()));
  return {
    totalXp: xp._sum.points ?? 0, lessons: count("lesson"), exercises: count("exercise"), quizzesPassed: count("quiz_pass"),
    problemsSolved: count("problem"), projectsCompleted: count("project"), certificates,
    streakCurrent: streak.current, streakLongest: streak.longest,
  };
}

async function evaluateBadges(userId: string) {
  const codes = earnedBadgeCodes(await getStats(userId));
  if (!codes.length) return;
  const have = new Set((await prisma.userBadge.findMany({ where: { userId }, select: { code: true } })).map((b) => b.code));
  for (const code of codes.filter((c) => !have.has(c))) {
    const made = await prisma.userBadge.createMany({ data: [{ userId, code }], skipDuplicates: true });
    if (made.count > 0) {
      const def = BADGES.find((b) => b.code === code);
      if (def) await notify(userId, { type: "ACHIEVEMENT", title: `Badge earned: ${def.name}`, body: def.description, href: "/achievements" });
    }
  }
}

async function metricCount(userId: string, c: ChallengeDef): Promise<number> {
  const { start, end } = challengeWindow(c);
  const kind = c.metric === "quiz_pass" ? "quiz_pass" : c.metric;
  return prisma.xpEvent.count({ where: { userId, kind, createdAt: { gte: start, lt: end } } });
}

/** A completed challenge pays out once, because its reward is an XP event keyed by the challenge id. */
async function settleChallenges(userId: string) {
  const now = new Date();
  for (const c of [dailyChallenge(now), weeklyChallenge(now)]) {
    if (!challengeProgress(c, await metricCount(userId, c)).complete) continue;
    const made = await prisma.xpEvent.createMany({ data: [{ userId, kind: "challenge", refId: c.id, points: c.xp }], skipDuplicates: true });
    if (made.count > 0) await notify(userId, { type: "ACHIEVEMENT", title: "Challenge complete", body: `${c.title}: +${c.xp} XP`, href: "/achievements" });
  }
}

export async function getAchievements(userId: string) {
  const now = new Date();
  const stats = await getStats(userId);
  const [owned, recent] = await Promise.all([
    prisma.userBadge.findMany({ where: { userId } }),
    prisma.xpEvent.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 10, select: { kind: true, points: true, createdAt: true } }),
  ]);
  const have = new Set(owned.map((b) => b.code));
  const challenges = await Promise.all([dailyChallenge(now), weeklyChallenge(now)].map(async (c) => ({ ...c, ...challengeProgress(c, await metricCount(userId, c)) })));
  return {
    stats, level: levelForXp(stats.totalXp), challenges, recent,
    badges: BADGES.map((b) => ({ code: b.code, name: b.name, description: b.description, earned: have.has(b.code) })),
    xpTable: XP,
  };
}
