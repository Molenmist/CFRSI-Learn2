
import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => {
  const m: Record<string, any> = {
    user: { findUnique: vi.fn(), update: vi.fn(), findMany: vi.fn(async () => []) },
    auditLog: { create: vi.fn() },
    notification: { createMany: vi.fn() },
    platformSetting: { upsert: vi.fn() },
    certificate: { findUnique: vi.fn(), update: vi.fn() },
    course: { findUnique: vi.fn(), findFirst: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
    docEntry: { findFirst: vi.fn(), create: vi.fn() },
    contest: { findUnique: vi.fn(), findFirst: vi.fn(), update: vi.fn(), create: vi.fn(), delete: vi.fn() },
    problem: { findMany: vi.fn(async () => []) },
    enrollment: { count: vi.fn(), findMany: vi.fn(async () => []) },
    lessonProgress: { findMany: vi.fn(async () => []) },
  };

  m.$transaction = vi.fn(async (fn: (tx: unknown) => unknown) => fn(m));
  return m;
});

vi.mock("@/lib/prisma", () => ({ prisma: db }));

import {
  announce,
  changeRole,
  learnersFor,
  putSetting,
  revokeCertificate,
  setSuspended,
} from "@/lib/admin/service";

import {
  deleteEntity,
  listEntity,
  saveEntity,
} from "@/lib/admin/content";

const as = (role: string, id = "actor") => ({ id, role });

beforeEach(() => {
  vi.clearAllMocks();
  db.$transaction.mockImplementation(async (fn: (tx: unknown) => unknown) => fn(db));
});

describe("role changes", () => {
  it("an admin cannot create another admin or touch a super admin, and nothing is written", async () => {
    db.user.findUnique.mockResolvedValue({ id: "t", role: "STUDENT", email: "t@x" });

    await expect(changeRole(as("ADMIN"), "t", "ADMIN")).rejects.toMatchObject({ status: 403 });

    db.user.findUnique.mockResolvedValue({ id: "t", role: "SUPER_ADMIN", email: "t@x" });

    await expect(changeRole(as("ADMIN"), "t", "STUDENT")).rejects.toMatchObject({ status: 403 });

    expect(db.user.update).not.toHaveBeenCalled();
    expect(db.auditLog.create).not.toHaveBeenCalled();
  });

  it("a permitted change is written and audited with the before and after", async () => {
    db.user.findUnique.mockResolvedValue({ id: "t", role: "STUDENT", email: "t@x" });

    await changeRole(as("ADMIN"), "t", "MODERATOR");

    expect(db.user.update).toHaveBeenCalledWith({
      where: { id: "t" },
      data: { role: "MODERATOR" },
    });

    expect(db.auditLog.create.mock.calls[0][0].data).toMatchObject({
      action: "user.role",
      targetId: "t",
    });
  });

  it("every non-admin role is refused", async () => {
    db.user.findUnique.mockResolvedValue({ id: "t", role: "STUDENT", email: "t@x" });

    for (const role of ["STUDENT", "INSTRUCTOR", "MODERATOR", "CONTENT_MANAGER"]) {
      await expect(changeRole(as(role), "t", "MODERATOR")).rejects.toMatchObject({ status: 403 });
    }

    expect(db.user.update).not.toHaveBeenCalled();
  });

  it("suspension follows the same rank rule and is audited", async () => {
    db.user.findUnique.mockResolvedValue({ id: "t", role: "ADMIN" });

    await expect(setSuspended(as("ADMIN"), "t", true)).rejects.toMatchObject({ status: 403 });
    await expect(setSuspended(as("MODERATOR"), "t", true)).rejects.toMatchObject({ status: 403 });

    db.user.findUnique.mockResolvedValue({ id: "t", role: "STUDENT" });

    await setSuspended(as("ADMIN"), "t", true, "abuse");

    expect(db.user.update.mock.calls[0][0].data.suspendedAt).toBeInstanceOf(Date);
    expect(db.auditLog.create).toHaveBeenCalledTimes(1);
  });
});

describe("other privileged actions", () => {
  it("settings: only a super admin", async () => {
    await expect(putSetting(as("ADMIN"), "siteNotice", "x")).rejects.toMatchObject({ status: 403 });

    await putSetting(as("SUPER_ADMIN"), "siteNotice", "x");

    expect(db.platformSetting.upsert).toHaveBeenCalledTimes(1);
  });

  it("announcements: moderators and content managers may not send them", async () => {
    for (const role of ["MODERATOR", "CONTENT_MANAGER", "INSTRUCTOR", "STUDENT"]) {
      await expect(announce(as(role), "Hello", "World")).rejects.toMatchObject({ status: 403 });
    }

    expect(db.notification.createMany).not.toHaveBeenCalled();
  });

  it("certificates: only admins revoke", async () => {
    for (const role of ["INSTRUCTOR", "MODERATOR", "CONTENT_MANAGER", "STUDENT"]) {
      await expect(revokeCertificate(as(role), "LW-AAAA-BBBB-CCCC", true)).rejects.toMatchObject({ status: 403 });
    }

    expect(db.certificate.update).not.toHaveBeenCalled();
  });

  it("learner tracking: students and moderators are refused", async () => {
    await expect(learnersFor(as("STUDENT"), 1)).rejects.toMatchObject({ status: 403 });
    await expect(learnersFor(as("MODERATOR"), 1)).rejects.toMatchObject({ status: 403 });
  });

  it("an instructor's learner list is limited to courses they own", async () => {
    await learnersFor(as("INSTRUCTOR", "ins1"), 1);

    expect(db.enrollment.count.mock.calls[0][0]).toEqual({
      where: { course: { ownerId: "ins1" } },
    });
  });
});

describe("content permissions", () => {
  const course = {
    slug: "course-test",
    title: "Test Course",
    description: "Test course description",
    category: "Programming",
    level: "Beginner",
    published: false,
  };

  it("students and moderators cannot manage any content", async () => {
    for (const role of ["STUDENT", "MODERATOR"]) {
      await expect(saveEntity("course", as(role), null, course)).rejects.toMatchObject({ status: 403 });
    }

    expect(db.course.create).not.toHaveBeenCalled();
  });

  it("instructors cannot manage docs, problems or contests", async () => {
    for (const e of ["doc", "problem", "contest"] as const) {
      await expect(listEntity(e, as("INSTRUCTOR"), 1)).rejects.toMatchObject({ status: 403 });
      await expect(saveEntity(e, as("INSTRUCTOR"), null, {})).rejects.toMatchObject({ status: 403 });
      await expect(deleteEntity(e, as("INSTRUCTOR"), "x")).rejects.toMatchObject({ status: 403 });
    }
  });

  it("an instructor cannot edit or delete someone else's course", async () => {
    db.course.findUnique.mockResolvedValue({ ownerId: "other", slug: "course-test" });

    await expect(
      saveEntity("course", as("INSTRUCTOR", "ins1"), "c1", course),
    ).rejects.toMatchObject({ status: 403 });

    await expect(
      deleteEntity("course", as("INSTRUCTOR", "ins1"), "c1"),
    ).rejects.toMatchObject({ status: 403 });

    expect(db.course.update).not.toHaveBeenCalled();
    expect(db.course.delete).not.toHaveBeenCalled();
  });

  it("an instructor can create a course and becomes its owner; the action is audited", async () => {
    db.course.findFirst.mockResolvedValue(null);
    db.course.create.mockResolvedValue({ id: "new1" });

    await saveEntity("course", as("INSTRUCTOR", "ins1"), null, course);

    expect(db.course.create.mock.calls[0][0].data.ownerId).toBe("ins1");
    expect(db.auditLog.create.mock.calls[0][0].data.action).toBe("content.create");
  });

  it("invalid content is rejected with a field-level message and nothing is saved", async () => {
    await expect(
      saveEntity("course", as("ADMIN"), null, { ...course, slug: "Bad Slug!" }),
    ).rejects.toMatchObject({ status: 400 });

    await expect(
      saveEntity("course", as("ADMIN"), null, { ...course, extra: 1 }),
    ).rejects.toMatchObject({ status: 400 });

    expect(db.course.create).not.toHaveBeenCalled();
  });

  it("a started contest's clock and problems are frozen", async () => {
    db.contest.findFirst.mockResolvedValue(null);

    db.problem.findMany.mockResolvedValue([
      { id: "p1", slug: "two-sum" },
    ]);

    const started = new Date(Date.now() - 3600_000);
    const endsAt = new Date(Date.now() + 3600_000);

    db.contest.findUnique.mockResolvedValue({
      startsAt: started,
      endsAt,
      penaltyMinutes: 20,
      problems: [{ problem: { slug: "two-sum" } }],
    });

    const changed = {
      slug: "contest-test",
      title: "Test Course",
      description: "Test course description",
      startsAt: started.toISOString(),
      endsAt: new Date(Date.now() + 7200_000).toISOString(),
      penaltyMinutes: 20,
      published: true,
      problems: ["two-sum"],
    };

    await expect(
      saveEntity("contest", as("ADMIN"), "k1", changed),
    ).rejects.toMatchObject({
      status: 409,
      code: "CONTEST_STARTED",
    });

    expect(db.contest.update).not.toHaveBeenCalled();
  });

  it("a started contest cannot be deleted", async () => {
    db.contest.findUnique.mockResolvedValue({
      slug: "contest-test",
      startsAt: new Date(Date.now() - 1000),
    });

    await expect(
      deleteEntity("contest", as("ADMIN"), "k1"),
    ).rejects.toMatchObject({ status: 409 });

    expect(db.contest.delete).not.toHaveBeenCalled();
  });
});
