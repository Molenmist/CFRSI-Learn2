import { describe, expect, it } from "vitest";
import { MAX_HEARTBEAT_SECONDS, applyProgress, creditSeconds, formatStudyTime, knownLessonSlugs, progressSchema, summarize, type ProgressRow, type ProgressStore } from "@/lib/learning/progress";
import { ServiceError } from "@/lib/service-error";

const SLUGS = ["a", "b", "c", "d"];
const t = (s: number) => new Date(1_800_000_000_000 + s * 1000);

function fakeStore() {
  const rows = new Map<string, ProgressRow>(); const activity: string[] = []; let saves = 0;
  const store: ProgressStore = {
    async get(u, s) { const r = rows.get(`${u}:${s}`); return r ? { ...r } : null; },
    async save(u, r) { saves++; rows.set(`${u}:${r.slug}`, { ...r }); },
    async list(u) { return [...rows.entries()].filter(([k]) => k.startsWith(`${u}:`)).map(([, r]) => ({ ...r })); },
    async markActivityDay(u) { activity.push(u); },
  };
  const xp: string[] = [];
  const deps = (now: Date) => ({ now, slugs: SLUGS, awardXp: async (u: string, k: "lesson", ref: string, p: number) => { xp.push(`${u}|${k}|${ref}|${p}`); } });
  return { store, rows, activity, xp, deps, get saves() { return saves; } };
}
const run = (s: ReturnType<typeof fakeStore>, input: Parameters<typeof applyProgress>[2], at: number, user = "u1") => applyProgress(s.store, user, input, s.deps(t(at)));

describe("creditSeconds: time is credited by the server, not trusted from the client", () => {
  it("credits at most what was asked, at most the heartbeat cap, and at most the real elapsed time", () => {
    expect(creditSeconds(30, t(0), t(100))).toBe(30);
    expect(creditSeconds(120, t(0), t(1000))).toBe(MAX_HEARTBEAT_SECONDS);
    expect(creditSeconds(60, t(0), t(5))).toBe(5);
    expect(creditSeconds(60, t(0), t(0))).toBe(0);
  });
  it("credits nothing without a previous visit, or when the clock goes backwards", () => {
    expect(creditSeconds(60, null, t(100))).toBe(0);
    expect(creditSeconds(60, t(100), t(0))).toBe(0);
  });
});

describe("applyProgress", () => {
  it("rejects lessons that do not exist", async () => {
    const s = fakeStore();
    await expect(run(s, { action: "visit", slug: "nope" }, 0)).rejects.toMatchObject({ status: 404 });
    await expect(run(s, { action: "complete", slug: "nope" }, 0)).rejects.toBeInstanceOf(ServiceError);
    expect(s.rows.size).toBe(0); expect(s.xp).toEqual([]);
  });
  it("a visit creates exactly one row, and repeating it never duplicates", async () => {
    const s = fakeStore();
    for (let i = 0; i < 5; i++) await run(s, { action: "visit", slug: "a" }, i);
    expect(s.rows.size).toBe(1); expect(s.rows.get("u1:a")).toMatchObject({ completedAt: null, secondsSpent: 0 });
  });
  it("progress belongs to one user only", async () => {
    const s = fakeStore(); await run(s, { action: "complete", slug: "a" }, 0, "u1"); await run(s, { action: "visit", slug: "a" }, 1, "u2");
    expect(s.rows.get("u1:a")?.completedAt).not.toBeNull(); expect(s.rows.get("u2:a")?.completedAt).toBeNull();
    expect((await s.store.list("u2")).length).toBe(1);
  });
  it("completing records the first completion time and never moves it", async () => {
    const s = fakeStore();
    await run(s, { action: "complete", slug: "a" }, 10); await run(s, { action: "complete", slug: "a" }, 500);
    expect(s.rows.get("u1:a")?.completedAt).toEqual(t(10)); expect(s.rows.size).toBe(1);
  });
  it("XP is requested under one stable key per lesson, so repeated completing cannot farm XP", async () => {
    const s = fakeStore();
    await run(s, { action: "complete", slug: "a" }, 0); await run(s, { action: "uncomplete", slug: "a" }, 1); await run(s, { action: "complete", slug: "a" }, 2);
    expect(new Set(s.xp).size).toBe(1); expect(s.xp[0]).toBe("u1|lesson|builtin:a|10");
  });
  it("un-completing clears the completion but keeps time studied", async () => {
    const s = fakeStore(); await run(s, { action: "visit", slug: "a" }, 0); await run(s, { action: "time", slug: "a", seconds: 30 }, 30); await run(s, { action: "complete", slug: "a" }, 31); await run(s, { action: "uncomplete", slug: "a" }, 32);
    expect(s.rows.get("u1:a")).toMatchObject({ completedAt: null, secondsSpent: 30 });
  });
  it("time accumulates only for real elapsed time", async () => {
    const s = fakeStore(); await run(s, { action: "visit", slug: "a" }, 0);
    await run(s, { action: "time", slug: "a", seconds: 30 }, 30); await run(s, { action: "time", slug: "a", seconds: 30 }, 60);
    expect(s.rows.get("u1:a")?.secondsSpent).toBe(60);
  });
  it("hammering the endpoint adds nothing", async () => {
    const s = fakeStore(); await run(s, { action: "visit", slug: "a" }, 0);
    for (let i = 0; i < 50; i++) await run(s, { action: "time", slug: "a", seconds: 120 }, 10);   // 50 calls in the same second
    expect(s.rows.get("u1:a")?.secondsSpent).toBe(10);
  });
  it("a first heartbeat with no earlier visit credits nothing and does not count as a study day", async () => {
    const s = fakeStore(); await run(s, { action: "time", slug: "a", seconds: 60 }, 100);
    expect(s.rows.get("u1:a")?.secondsSpent).toBe(0); expect(s.activity).toEqual([]);
  });
  it("only credited time counts the day toward the streak", async () => {
    const s = fakeStore(); await run(s, { action: "visit", slug: "a" }, 0);
    await run(s, { action: "time", slug: "a", seconds: 30 }, 0); expect(s.activity).toEqual([]);
    await run(s, { action: "time", slug: "a", seconds: 30 }, 30); expect(s.activity).toEqual(["u1"]);
  });
});

describe("progressSchema", () => {
  const ok = (v: unknown) => progressSchema.safeParse(v).success;
  it("accepts the four actions", () => { for (const a of ["visit", "complete", "uncomplete"]) expect(ok({ action: a, slug: "bubble-sort" })).toBe(true); expect(ok({ action: "time", slug: "x", seconds: 30 })).toBe(true); });
  it("rejects unknown fields, bad slugs and out-of-range or fractional time", () => {
    expect(ok({ action: "complete", slug: "a", userId: "someone-else" })).toBe(false);
    expect(ok({ action: "visit", slug: "../etc/passwd" })).toBe(false); expect(ok({ action: "visit", slug: "A_B" })).toBe(false); expect(ok({ action: "visit", slug: "" })).toBe(false); expect(ok({ action: "visit", slug: "a".repeat(65) })).toBe(false);
    for (const seconds of [0, -5, 121, 1.5, NaN, "30", null]) expect(ok({ action: "time", slug: "a", seconds }), String(seconds)).toBe(false);
    expect(ok({ action: "time", slug: "a" })).toBe(false); expect(ok({ action: "delete", slug: "a" })).toBe(false); expect(ok({})).toBe(false); expect(ok(null)).toBe(false);
  });
});

describe("summarize", () => {
  const row = (slug: string, done: boolean, secs: number, at: number): ProgressRow => ({ slug, completedAt: done ? t(at) : null, secondsSpent: secs, lastVisitedAt: t(at) });
  it("an empty history is zero progress and recommends the first lesson", () => expect(summarize([], SLUGS)).toMatchObject({ total: 4, completed: 0, percent: 0, secondsTotal: 0, current: null, next: "a", completedSlugs: [] }));
  it("counts completions, rounds the percentage and finds current and next", () => {
    const s = summarize([row("a", true, 100, 1), row("b", false, 50, 5), row("c", false, 10, 3)], SLUGS);
    expect(s).toMatchObject({ completed: 1, percent: 25, secondsTotal: 160, current: "b", next: "b", completedSlugs: ["a"] });
    expect(s.bySlug).toEqual({ a: { completed: true, seconds: 100 }, b: { completed: false, seconds: 50 }, c: { completed: false, seconds: 10 } });
    expect(summarize([row("a", true, 0, 1), row("b", true, 0, 2), row("c", true, 0, 3)], SLUGS).percent).toBe(75);
    expect(summarize([row("a", true, 0, 1)], ["a", "b", "c"]).percent).toBe(33);
  });
  it("everything done: no current, no next, 100%", () => expect(summarize(SLUGS.map((x, i) => row(x, true, 1, i)), SLUGS)).toMatchObject({ percent: 100, current: null, next: null }));
  it("ignores progress rows for lessons that no longer exist", () => {
    const s = summarize([row("gone", true, 999, 9), row("a", true, 5, 1)], SLUGS);
    expect(s).toMatchObject({ completed: 1, secondsTotal: 5 }); expect(s.bySlug.gone).toBeUndefined();
  });
  it("handles an empty catalogue", () => expect(summarize([], [])).toMatchObject({ total: 0, percent: 0, next: null }));
  it("uses the real lesson catalogue by default", () => { const slugs = knownLessonSlugs(); expect(slugs.length).toBeGreaterThan(20); expect(new Set(slugs).size).toBe(slugs.length); expect(summarize([]).total).toBe(slugs.length); });
});

describe("formatStudyTime", () => {
  it("reads naturally", () => { expect(formatStudyTime(0)).toBe("no time yet"); expect(formatStudyTime(59)).toBe("under a minute"); expect(formatStudyTime(60)).toBe("1 min"); expect(formatStudyTime(3599)).toBe("59 min"); expect(formatStudyTime(3600)).toBe("1 h"); expect(formatStudyTime(5400)).toBe("1 h 30 min"); });
});
