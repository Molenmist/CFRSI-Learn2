import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  xpEvent: { createMany: vi.fn(), aggregate: vi.fn(), groupBy: vi.fn(), count: vi.fn() },
  activityDay: { createMany: vi.fn(), findMany: vi.fn(async () => []) },
  userBadge: { findMany: vi.fn(async () => []), createMany: vi.fn() },
  certificate: { count: vi.fn(async () => 0) },
}));
vi.mock("@/lib/prisma", () => ({ prisma: db }));
vi.mock("@/lib/notifications", () => ({ notify: vi.fn(async () => undefined) }));

import { awardXp } from "@/lib/gamification/service";

beforeEach(() => {
  vi.clearAllMocks();
  db.xpEvent.aggregate.mockResolvedValue({ _sum: { points: 10 } });
  db.xpEvent.groupBy.mockResolvedValue([{ kind: "lesson", _count: { _all: 1 } }]);
  db.xpEvent.count.mockResolvedValue(0);
  db.userBadge.createMany.mockResolvedValue({ count: 1 });
});

describe("awardXp", () => {
  it("writes with skipDuplicates so the same event can never pay twice", async () => {
    db.xpEvent.createMany.mockResolvedValue({ count: 1 });
    await awardXp("u1", "lesson", "lesson-1", 10);
    expect(db.xpEvent.createMany.mock.calls[0][0]).toMatchObject({ data: [{ userId: "u1", kind: "lesson", refId: "lesson-1", points: 10 }], skipDuplicates: true });
  });
  it("a repeated award does not re-evaluate badges or challenges", async () => {
    db.xpEvent.createMany.mockResolvedValue({ count: 0 });
    await awardXp("u1", "lesson", "lesson-1", 10);
    expect(db.userBadge.createMany).not.toHaveBeenCalled();
    expect(db.xpEvent.aggregate).not.toHaveBeenCalled();
  });
  it("a first award can unlock the first-lesson badge", async () => {
    db.xpEvent.createMany.mockResolvedValue({ count: 1 });
    await awardXp("u1", "lesson", "lesson-1", 10);
    expect(db.userBadge.createMany.mock.calls[0][0].data[0]).toMatchObject({ userId: "u1", code: "first-lesson" });
  });
  it("never throws, so a gamification failure cannot break the learner's action", async () => {
    db.xpEvent.createMany.mockRejectedValue(new Error("db down"));
    await expect(awardXp("u1", "lesson", "x", 10)).resolves.toBeUndefined();
  });
});
