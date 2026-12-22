// Pure gamification rules. XP, levels, streaks, badges and challenges are all computed on the server from
// stored events; the browser only displays them.

export const XP = {
  lesson: 10,
  exercise: 10,
  quiz_pass: 25,
  problem_EASY: 20,
  problem_MEDIUM: 40,
  problem_HARD: 80,
  project: 100,
  certificate: 50,
  contest: 15,
  challenge_daily: 20,
  challenge_weekly: 75,
} as const;
export type XpKind = "lesson" | "exercise" | "quiz_pass" | "problem" | "project" | "certificate" | "contest" | "challenge";

export function problemXp(difficulty: string): number {
  return difficulty === "HARD" ? XP.problem_HARD : difficulty === "MEDIUM" ? XP.problem_MEDIUM : XP.problem_EASY;
}

/** Total XP needed to reach level n: 50 * n * (n - 1). Level 1 starts at 0, level 2 at 100, level 3 at 300. */
export function xpForLevel(level: number): number {
  return 50 * level * (level - 1);
}

export function levelForXp(xp: number): { level: number; current: number; next: number; progressPercent: number } {
  const safe = Math.max(0, Math.floor(xp));
  let level = 1;
  while (xpForLevel(level + 1) <= safe) level++;
  const current = xpForLevel(level);
  const next = xpForLevel(level + 1);
  return { level, current, next, progressPercent: Math.floor(((safe - current) / (next - current)) * 100) };
}

export const dayKey = (d: Date) => d.toISOString().slice(0, 10);

function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return dayKey(d);
}

/**
 * Streak of consecutive UTC days with activity. The current streak is still alive if the last active day was
 * today or yesterday, so a learner is not told they lost it before the day is over.
 */
export function computeStreak(days: string[], today: string): { current: number; longest: number } {
  const set = new Set(days);
  let longest = 0;
  for (const d of set) {
    if (set.has(addDays(d, -1))) continue; // not the start of a run
    let n = 1;
    while (set.has(addDays(d, n))) n++;
    longest = Math.max(longest, n);
  }
  let cursor = set.has(today) ? today : set.has(addDays(today, -1)) ? addDays(today, -1) : null;
  let current = 0;
  while (cursor && set.has(cursor)) {
    current++;
    cursor = addDays(cursor, -1);
  }
  return { current, longest };
}

export interface UserStats {
  totalXp: number;
  lessons: number;
  exercises: number;
  quizzesPassed: number;
  problemsSolved: number;
  projectsCompleted: number;
  certificates: number;
  streakCurrent: number;
  streakLongest: number;
}

export interface BadgeDef { code: string; name: string; description: string; earned: (s: UserStats) => boolean }
export const BADGES: BadgeDef[] = [
  { code: "first-lesson", name: "First steps", description: "Complete your first lesson.", earned: (s) => s.lessons >= 1 },
  { code: "lesson-10", name: "Bookworm", description: "Complete 10 lessons.", earned: (s) => s.lessons >= 10 },
  { code: "first-problem", name: "Problem solver", description: "Solve your first coding problem.", earned: (s) => s.problemsSolved >= 1 },
  { code: "problem-10", name: "Code crusher", description: "Solve 10 coding problems.", earned: (s) => s.problemsSolved >= 10 },
  { code: "quiz-ace", name: "Quiz ace", description: "Pass 3 quizzes or assessments.", earned: (s) => s.quizzesPassed >= 3 },
  { code: "streak-3", name: "On a roll", description: "Learn 3 days in a row.", earned: (s) => s.streakLongest >= 3 },
  { code: "streak-7", name: "Week warrior", description: "Learn 7 days in a row.", earned: (s) => s.streakLongest >= 7 },
  { code: "builder", name: "Builder", description: "Have a project marked complete.", earned: (s) => s.projectsCompleted >= 1 },
  { code: "certified", name: "Certified", description: "Earn a CFRSI Learn certificate.", earned: (s) => s.certificates >= 1 },
  { code: "level-5", name: "Level 5", description: "Reach level 5.", earned: (s) => levelForXp(s.totalXp).level >= 5 },
];

export function earnedBadgeCodes(stats: UserStats): string[] {
  return BADGES.filter((b) => b.earned(stats)).map((b) => b.code);
}

// ---- challenges: derived from XP events, so they are idempotent and cannot be claimed twice ----
export type ChallengeMetric = "lesson" | "exercise" | "problem" | "quiz_pass";
export interface ChallengeDef { id: string; period: "daily" | "weekly"; metric: ChallengeMetric; target: number; title: string; xp: number }

const DAILY: Omit<ChallengeDef, "id" | "period" | "xp">[] = [
  { metric: "lesson", target: 2, title: "Complete 2 lessons" },
  { metric: "exercise", target: 3, title: "Finish 3 exercises" },
  { metric: "problem", target: 1, title: "Solve 1 coding problem" },
  { metric: "quiz_pass", target: 1, title: "Pass 1 quiz" },
];
const WEEKLY: Omit<ChallengeDef, "id" | "period" | "xp">[] = [
  { metric: "lesson", target: 7, title: "Complete 7 lessons this week" },
  { metric: "problem", target: 4, title: "Solve 4 coding problems this week" },
  { metric: "exercise", target: 10, title: "Finish 10 exercises this week" },
];

/** ISO-style week key: the UTC date of the Monday that starts the week. */
export function weekStart(d: Date): string {
  const day = (d.getUTCDay() + 6) % 7; // Monday = 0
  const m = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day));
  return dayKey(m);
}

export function dailyChallenge(d: Date): ChallengeDef {
  const day = dayKey(d);
  const idx = Math.floor(Date.parse(`${day}T00:00:00Z`) / 86_400_000) % DAILY.length;
  return { id: `daily:${day}`, period: "daily", xp: XP.challenge_daily, ...DAILY[idx] };
}
export function weeklyChallenge(d: Date): ChallengeDef {
  const start = weekStart(d);
  const idx = Math.floor(Date.parse(`${start}T00:00:00Z`) / (7 * 86_400_000)) % WEEKLY.length;
  return { id: `weekly:${start}`, period: "weekly", xp: XP.challenge_weekly, ...WEEKLY[idx] };
}

/** The UTC window [start, end) a challenge counts events in. */
export function challengeWindow(c: ChallengeDef): { start: Date; end: Date } {
  const key = c.id.split(":")[1];
  const start = new Date(`${key}T00:00:00Z`);
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + (c.period === "daily" ? 1 : 7));
  return { start, end };
}

export function challengeProgress(c: ChallengeDef, count: number) {
  const done = Math.min(count, c.target);
  return { done, target: c.target, complete: count >= c.target };
}
