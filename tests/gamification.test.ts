import { describe, expect, it } from "vitest";
import { BADGES, computeStreak, dailyChallenge, challengeProgress, challengeWindow, dayKey, earnedBadgeCodes, levelForXp, problemXp, weekStart, weeklyChallenge, xpForLevel, type UserStats } from "@/lib/gamification/rules";

const stats = (over: Partial<UserStats> = {}): UserStats => ({ totalXp: 0, lessons: 0, exercises: 0, quizzesPassed: 0, problemsSolved: 0, projectsCompleted: 0, certificates: 0, streakCurrent: 0, streakLongest: 0, ...over });

describe("levels", () => {
  it("uses 50 * n * (n - 1) thresholds", () => {
    expect([1, 2, 3, 4].map(xpForLevel)).toEqual([0, 100, 300, 600]);
  });
  it("finds the level at and around each boundary", () => {
    expect(levelForXp(0).level).toBe(1);
    expect(levelForXp(99).level).toBe(1);
    expect(levelForXp(100).level).toBe(2);
    expect(levelForXp(299).level).toBe(2);
    expect(levelForXp(300).level).toBe(3);
  });
  it("reports progress inside a level and tolerates bad input", () => {
    expect(levelForXp(200)).toEqual({ level: 2, current: 100, next: 300, progressPercent: 50 });
    expect(levelForXp(-5).level).toBe(1);
    expect(levelForXp(12.9).level).toBe(1);
  });
  it("scales problem XP with difficulty", () => {
    expect(problemXp("EASY")).toBeLessThan(problemXp("MEDIUM"));
    expect(problemXp("MEDIUM")).toBeLessThan(problemXp("HARD"));
  });
});

describe("streaks", () => {
  it("is zero with no activity", () => {
    expect(computeStreak([], "2026-03-10")).toEqual({ current: 0, longest: 0 });
  });
  it("counts consecutive days ending today", () => {
    expect(computeStreak(["2026-03-08", "2026-03-09", "2026-03-10"], "2026-03-10")).toEqual({ current: 3, longest: 3 });
  });
  it("keeps a streak alive until the end of the next day", () => {
    expect(computeStreak(["2026-03-08", "2026-03-09"], "2026-03-10").current).toBe(2);
    expect(computeStreak(["2026-03-08", "2026-03-09"], "2026-03-11").current).toBe(0);
  });
  it("finds the longest run separately from the current one", () => {
    const r = computeStreak(["2026-03-01", "2026-03-02", "2026-03-03", "2026-03-04", "2026-03-09", "2026-03-10"], "2026-03-10");
    expect(r).toEqual({ current: 2, longest: 4 });
  });
  it("handles month and year boundaries and duplicates", () => {
    expect(computeStreak(["2025-12-31", "2026-01-01", "2026-01-01", "2026-01-02"], "2026-01-02")).toEqual({ current: 3, longest: 3 });
  });
});

describe("badges", () => {
  it("awards only what the stats justify", () => {
    expect(earnedBadgeCodes(stats())).toEqual([]);
    expect(earnedBadgeCodes(stats({ lessons: 1 }))).toEqual(["first-lesson"]);
    const many = earnedBadgeCodes(stats({ lessons: 10, problemsSolved: 10, streakLongest: 7, totalXp: 1500, quizzesPassed: 3, projectsCompleted: 1, certificates: 1 }));
    expect(many).toHaveLength(BADGES.length);
  });
  it("has unique codes", () => {
    expect(new Set(BADGES.map((b) => b.code)).size).toBe(BADGES.length);
  });
});

describe("challenges", () => {
  it("are deterministic for a date, and daily and weekly windows are correct", () => {
    const d = new Date("2026-03-11T15:30:00Z"); // a Wednesday
    expect(dailyChallenge(d)).toEqual(dailyChallenge(new Date("2026-03-11T01:00:00Z")));
    expect(dailyChallenge(d).id).toBe("daily:2026-03-11");
    expect(weekStart(d)).toBe("2026-03-09");
    expect(weeklyChallenge(d).id).toBe("weekly:2026-03-09");
    expect(challengeWindow(dailyChallenge(d))).toEqual({ start: new Date("2026-03-11T00:00:00Z"), end: new Date("2026-03-12T00:00:00Z") });
    expect(challengeWindow(weeklyChallenge(d)).end).toEqual(new Date("2026-03-16T00:00:00Z"));
  });
  it("starts the week on Monday, including for Sundays", () => {
    expect(weekStart(new Date("2026-03-15T23:59:59Z"))).toBe("2026-03-09");
    expect(weekStart(new Date("2026-03-16T00:00:00Z"))).toBe("2026-03-16");
  });
  it("rotates through the daily list", () => {
    const ids = new Set(Array.from({ length: 8 }, (_, i) => `${dailyChallenge(new Date(Date.UTC(2026, 2, 1 + i))).metric}`));
    expect(ids.size).toBeGreaterThan(1);
  });
  it("caps progress at the target and flags completion", () => {
    const c = { ...dailyChallenge(new Date("2026-03-11T00:00:00Z")) };
    expect(challengeProgress(c, 0).complete).toBe(false);
    expect(challengeProgress(c, c.target).complete).toBe(true);
    expect(challengeProgress(c, c.target + 5).done).toBe(c.target);
  });
  it("dayKey is UTC", () => {
    expect(dayKey(new Date("2026-03-11T23:59:59Z"))).toBe("2026-03-11");
  });
});
