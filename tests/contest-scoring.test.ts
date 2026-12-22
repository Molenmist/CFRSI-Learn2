import { describe, expect, it } from "vitest";
import {
  computeLeaderboard,
  contestPhase,
  editorialUnlocked,
  isWithinWindow,
  type ContestSubmission,
} from "@/lib/contest/scoring";

const start = new Date("2026-03-01T10:00:00Z");
const DURATION = 120 * 60000;
const at = (min: number, sec = 0) => new Date(start.getTime() + min * 60000 + sec * 1000);
let n = 0;
const sub = (userId: string, problemId: string, status: string, when: Date): ContestSubmission => ({ id: `s${String(++n).padStart(4, "0")}`, userId, problemId, status, createdAt: when });
const run = (subs: ContestSubmission[], users = ["u1", "u2", "u3"]) =>
  computeLeaderboard({
    participants: users.map((userId) => ({ userId, startAt: start })),
    problemIds: ["A", "B", "C"],
    submissions: subs,
    penaltyMinutes: 20,
    durationMs: DURATION,
  });

describe("scoring and penalty", () => {
  it("scores solved count and minutes to first accepted", () => {
    const [r] = run([sub("u1", "A", "ACCEPTED", at(7, 59))], ["u1"]);
    expect(r.solved).toBe(1);
    expect(r.penalty).toBe(7); // floor of 7m59s
  });
  it("adds the penalty for each wrong attempt before the accepted one", () => {
    const [r] = run(
      [sub("u1", "A", "WRONG_ANSWER", at(5)), sub("u1", "A", "RUNTIME_ERROR", at(8)), sub("u1", "A", "ACCEPTED", at(10))],
      ["u1"],
    );
    expect(r.penalty).toBe(10 + 2 * 20);
  });
  it("does not penalise compilation errors, internal errors or still-judging submissions", () => {
    const [r] = run(
      [sub("u1", "A", "COMPILATION_ERROR", at(1)), sub("u1", "A", "INTERNAL_ERROR", at(2)), sub("u1", "A", "PENDING", at(3)), sub("u1", "A", "ACCEPTED", at(4))],
      ["u1"],
    );
    expect(r.penalty).toBe(4);
  });
  it("does not penalise wrong attempts on unsolved problems", () => {
    const [r] = run([sub("u1", "A", "WRONG_ANSWER", at(1)), sub("u1", "A", "WRONG_ANSWER", at(2))], ["u1"]);
    expect(r.solved).toBe(0);
    expect(r.penalty).toBe(0);
  });
  it("never scores a problem twice and ignores attempts after the first accepted", () => {
    const [r] = run([sub("u1", "A", "ACCEPTED", at(5)), sub("u1", "A", "ACCEPTED", at(6)), sub("u1", "A", "WRONG_ANSWER", at(7))], ["u1"]);
    expect(r.solved).toBe(1);
    expect(r.penalty).toBe(5);
    expect(r.problems.A.wrongAttempts).toBe(0);
  });
  it("ignores problems that are not in the contest", () => {
    const [r] = run([sub("u1", "Z", "ACCEPTED", at(1))], ["u1"]);
    expect(r.solved).toBe(0);
  });
  it("ignores submissions from users who are not participants", () => {
    expect(run([sub("ghost", "A", "ACCEPTED", at(1))], ["u1"])).toHaveLength(1);
  });
});

describe("ranking", () => {
  it("orders by solved desc, then penalty asc, then earlier last accept", () => {
    const board = run([
      sub("u1", "A", "ACCEPTED", at(10)),
      sub("u2", "A", "ACCEPTED", at(5)),
      sub("u2", "B", "ACCEPTED", at(30)),
      sub("u3", "A", "ACCEPTED", at(3)),
    ]);
    expect(board.map((r) => r.userId)).toEqual(["u2", "u3", "u1"]);
    expect(board.map((r) => r.rank)).toEqual([1, 2, 3]);
  });
  it("gives tied participants the same rank and skips the next rank", () => {
    const board = run([sub("u1", "A", "ACCEPTED", at(10)), sub("u2", "A", "ACCEPTED", at(10)), sub("u3", "A", "ACCEPTED", at(11))]);
    expect(board.map((r) => r.rank)).toEqual([1, 1, 3]);
  });
  it("lists registered participants with no submissions at the bottom", () => {
    const board = run([sub("u2", "A", "ACCEPTED", at(1))]);
    expect(board[0].userId).toBe("u2");
    expect(board).toHaveLength(3);
  });
});

describe("time boundaries", () => {
  it("includes the first instant and excludes the end instant", () => {
    expect(isWithinWindow(start, start, DURATION)).toBe(true);
    expect(isWithinWindow(new Date(start.getTime() + DURATION - 1), start, DURATION)).toBe(true);
    expect(isWithinWindow(new Date(start.getTime() + DURATION), start, DURATION)).toBe(false);
    expect(isWithinWindow(new Date(start.getTime() - 1), start, DURATION)).toBe(false);
  });
  it("ignores accepted submissions outside the window when scoring", () => {
    const board = run([sub("u1", "A", "ACCEPTED", new Date(start.getTime() + DURATION)), sub("u1", "B", "ACCEPTED", new Date(start.getTime() - 1))], ["u1"]);
    expect(board[0].solved).toBe(0);
  });
  it("scores virtual participants against their own start time", () => {
    const vStart = new Date("2026-04-01T00:00:00Z");
    const board = computeLeaderboard({
      participants: [{ userId: "v", startAt: vStart }],
      problemIds: ["A"],
      submissions: [sub("v", "A", "ACCEPTED", new Date(vStart.getTime() + 12 * 60000))],
      penaltyMinutes: 20,
      durationMs: DURATION,
    });
    expect(board[0].penalty).toBe(12);
  });
  it("derives phase and editorial unlock from the clock", () => {
    const end = new Date(start.getTime() + DURATION);
    expect(contestPhase(new Date(start.getTime() - 1), start, end)).toBe("UPCOMING");
    expect(contestPhase(start, start, end)).toBe("RUNNING");
    expect(contestPhase(end, start, end)).toBe("ENDED");
    expect(editorialUnlocked("RUNNING")).toBe(false);
    expect(editorialUnlocked("UPCOMING")).toBe(false);
    expect(editorialUnlocked("ENDED")).toBe(true);
  });
});

describe("concurrent submissions", () => {
  it("simultaneous accepted submissions for one problem score exactly once, in any arrival order", () => {
    const same = at(12);
    const subs = [sub("u1", "A", "ACCEPTED", same), sub("u1", "A", "ACCEPTED", same), sub("u1", "A", "ACCEPTED", same), sub("u1", "A", "WRONG_ANSWER", same)];
    const reference = JSON.stringify(run(subs, ["u1"]));
    for (let i = 0; i < 25; i++) {
      const shuffled = subs.slice().sort(() => Math.random() - 0.5);
      expect(JSON.stringify(run(shuffled, ["u1"]))).toBe(reference);
    }
    const [r] = run(subs, ["u1"]);
    expect(r.solved).toBe(1);
    expect(r.penalty).toBe(12);
  });
  it("many users submitting at the same millisecond produce a stable, deterministic board", () => {
    const users = Array.from({ length: 30 }, (_, i) => `u${String(i).padStart(2, "0")}`);
    const subs = users.map((u) => sub(u, "A", "ACCEPTED", at(3)));
    const a = JSON.stringify(run(subs, users));
    const b = JSON.stringify(run(subs.slice().reverse(), users));
    expect(a).toBe(b);
    expect(run(subs, users).every((r) => r.rank === 1)).toBe(true);
  });
});

import { activeParticipation } from "@/lib/contest/scoring";

describe("activeParticipation (who may submit right now)", () => {
  const contest = { startsAt: new Date("2026-03-01T10:00:00Z"), endsAt: new Date("2026-03-01T12:00:00Z") };
  const live = [{ mode: "LIVE" as const, startedAt: null }];
  it("allows registered live participants inside the window", () => {
    expect(activeParticipation(new Date("2026-03-01T10:30:00Z"), contest, live)?.mode).toBe("LIVE");
  });
  it("rejects unregistered users", () => {
    expect(activeParticipation(new Date("2026-03-01T10:30:00Z"), contest, [])).toBeNull();
  });
  it("rejects everyone before the start and at or after the end", () => {
    expect(activeParticipation(new Date("2026-03-01T09:59:59Z"), contest, live)).toBeNull();
    expect(activeParticipation(new Date("2026-03-01T12:00:00Z"), contest, live)).toBeNull();
    expect(activeParticipation(new Date("2026-03-01T12:00:01Z"), contest, live)).toBeNull();
  });
  it("gives a virtual participant a window of the same length from their own start", () => {
    const regs = [{ mode: "VIRTUAL" as const, startedAt: new Date("2026-04-01T00:00:00Z") }];
    const p = activeParticipation(new Date("2026-04-01T01:59:59Z"), contest, regs);
    expect(p?.mode).toBe("VIRTUAL");
    expect(p?.endAt.toISOString()).toBe("2026-04-01T02:00:00.000Z");
    expect(activeParticipation(new Date("2026-04-01T02:00:00Z"), contest, regs)).toBeNull();
  });
  it("a virtual run does not make a live contest submission possible without registration", () => {
    const regs = [{ mode: "VIRTUAL" as const, startedAt: new Date("2026-04-01T00:00:00Z") }];
    expect(activeParticipation(new Date("2026-03-01T10:30:00Z"), contest, regs)).toBeNull();
  });
});
