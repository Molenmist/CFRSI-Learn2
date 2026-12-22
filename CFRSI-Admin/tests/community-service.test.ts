
import { beforeEach, describe, expect, it, vi } from "vitest";

// Authorization tests with a mocked database. They prove who is refused and that nothing is written when they are.
const db = vi.hoisted(() => {
  const m: Record<string, any> = {
    post: {
      findUnique: vi.fn(),
      update: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
      create: vi.fn(),
    },
    reply: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
    },
    report: {
      findUnique: vi.fn(),
      update: vi.fn(),
      createMany: vi.fn(),
    },
    warning: { create: vi.fn() },
    vote: {
      findUnique: vi.fn(),
      upsert: vi.fn(),
      deleteMany: vi.fn(),
    },
    groupMember: {
      count: vi.fn(),
      createMany: vi.fn(),
      deleteMany: vi.fn(),
    },
    studyGroup: { findUnique: vi.fn() },
    auditLog: { create: vi.fn() },
    platformSetting: { findUnique: vi.fn(async () => null) },
    user: {
      findUnique: vi.fn(async () => ({
        createdAt: new Date("2020-01-01"),
      })),
      findFirst: vi.fn(),
    },
    notification: { create: vi.fn() },
  };

  m.$transaction = vi.fn(async (fn: (tx: unknown) => unknown) => fn(m));

  return m;
});

vi.mock("@/lib/prisma", () => ({ prisma: db }));
vi.mock("@/lib/notifications", () => ({
  notify: vi.fn(async () => undefined),
}));

import {
  acceptAnswer,
  actOnReport,
  editPost,
  editReply,
  getGroup,
  reportContent,
  setVote,
} from "@/lib/community/service";

const student = { id: "u1", role: "STUDENT" };
const mod = { id: "m1", role: "MODERATOR" };

beforeEach(() => {
  vi.clearAllMocks();

  db.$transaction.mockImplementation(
    async (fn: (tx: unknown) => unknown) => fn(db),
  );

  db.groupMember.count.mockResolvedValue(0);
  db.post.findMany.mockResolvedValue([]);
  db.reply.findUnique.mockResolvedValue(null);
  db.reply.findMany.mockResolvedValue([]);
});

describe("users cannot edit others' content", () => {
  it("editPost refuses a non-author and writes nothing", async () => {
    db.post.findUnique.mockResolvedValue({
      authorId: "someone-else",
      status: "PUBLISHED",
    });

    await expect(
      editPost("u1", "p1", {
        title: "A fine title",
        body: "A fine body text",
      }),
    ).rejects.toMatchObject({ status: 403 });

    expect(db.post.update).not.toHaveBeenCalled();
  });

  it("a moderator is not the author either: moderators cannot rewrite posts", async () => {
    db.post.findUnique.mockResolvedValue({
      authorId: "someone-else",
      status: "PUBLISHED",
    });

    await expect(
      editPost(mod.id, "p1", {
        title: "A fine title",
        body: "A fine body text",
      }),
    ).rejects.toMatchObject({ status: 403 });
  });

  it("editReply refuses a non-author", async () => {
    db.reply.findUnique.mockResolvedValue({
      authorId: "someone-else",
      status: "PUBLISHED",
    });

    await expect(
      editReply("u1", "r1", "new text here"),
    ).rejects.toMatchObject({ status: 403 });

    expect(db.reply.update).not.toHaveBeenCalled();
  });

  it("lets the author edit", async () => {
    db.post.findUnique.mockResolvedValue({
      authorId: "u1",
      status: "PUBLISHED",
    });

    db.post.findMany.mockResolvedValue([]);

    await editPost("u1", "p1", {
      title: "A fine title",
      body: "A fine body text",
    });

    expect(db.post.update).toHaveBeenCalled();
  });

  it("only the asker can accept an answer", async () => {
    db.post.findUnique.mockResolvedValue({
      authorId: "asker",
      kind: "QUESTION",
    });

    await expect(
      acceptAnswer("u1", "p1", "r1"),
    ).rejects.toMatchObject({ status: 403 });

    expect(db.post.update).not.toHaveBeenCalled();
  });
});

describe("non-moderators cannot moderate", () => {
  it("rejects a student acting on a report before touching any data", async () => {
    await expect(
      actOnReport(student, "rep1", "REMOVE"),
    ).rejects.toMatchObject({ status: 403 });

    expect(db.report.findUnique).not.toHaveBeenCalled();
    expect(db.post.update).not.toHaveBeenCalled();
    expect(db.auditLog.create).not.toHaveBeenCalled();
  });

  it("rejects instructors and content managers too", async () => {
    for (const role of ["INSTRUCTOR", "CONTENT_MANAGER"]) {
      await expect(
        actOnReport({ id: "x", role }, "rep1", "HIDE"),
      ).rejects.toMatchObject({ status: 403 });
    }
  });

  it("moderators cannot act on administrators' content", async () => {
    db.report.findUnique.mockResolvedValue({
      id: "rep1",
      targetType: "POST",
      targetId: "p1",
      reason: "SPAM",
    });

    db.post.findUnique.mockResolvedValue({
      authorId: "admin1",
      author: { role: "ADMIN" },
    });

    await expect(
      actOnReport(mod, "rep1", "REMOVE"),
    ).rejects.toMatchObject({ status: 403 });

    expect(db.post.update).not.toHaveBeenCalled();
  });
});

describe("moderator actions", () => {
  beforeEach(() => {
    db.report.findUnique.mockResolvedValue({
      id: "rep1",
      targetType: "POST",
      targetId: "p1",
      reason: "SPAM",
    });

    db.post.findUnique.mockResolvedValue({
      authorId: "author1",
      author: { role: "STUDENT" },
    });
  });

  it("HIDE and REMOVE change the post status and are audited", async () => {
    await actOnReport(mod, "rep1", "HIDE", "off topic");

    expect(db.post.update).toHaveBeenCalledWith({
      where: { id: "p1" },
      data: { status: "HIDDEN" },
    });

    await actOnReport(mod, "rep1", "REMOVE");

    expect(db.post.update).toHaveBeenLastCalledWith({
      where: { id: "p1" },
      data: { status: "REMOVED" },
    });

    expect(db.auditLog.create).toHaveBeenCalledTimes(2);
    expect(db.report.update.mock.calls[0][0].data.status).toBe("ACTIONED");
  });

  it("WARN records a warning for the author and leaves the post alone", async () => {
    await actOnReport(mod, "rep1", "WARN", "please be kind");

    expect(db.warning.create).toHaveBeenCalled();
    expect(db.post.update).not.toHaveBeenCalled();
  });

  it("DISMISS closes the report without changing content", async () => {
    await actOnReport(mod, "rep1", "DISMISS");

    expect(db.post.update).not.toHaveBeenCalled();
    expect(db.report.update.mock.calls[0][0].data.status).toBe("DISMISSED");
  });
});

describe("votes and reports", () => {
  it("setVote refuses votes on your own content", async () => {
    db.post.findUnique.mockResolvedValue({
      authorId: "u1",
      status: "PUBLISHED",
      groupId: null,
    });

    await expect(
      setVote(student, "POST", "p1", 1),
    ).rejects.toMatchObject({ status: 403 });
  });

  it("setVote moves the score by the computed delta, whatever number the client sends", async () => {
    db.post.findUnique.mockResolvedValue({
      authorId: "other",
      status: "PUBLISHED",
      groupId: null,
    });

    db.vote.findUnique.mockResolvedValue(null);
    db.post.update.mockResolvedValue({ score: 1 });

    await setVote(student, "POST", "p1", 9999);

    expect(db.post.update).toHaveBeenCalledWith({
      where: { id: "p1" },
      data: { score: { increment: 1 } },
      select: { score: true },
    });
  });

  it("setVote switching up to down moves the score by two", async () => {
    db.post.findUnique.mockResolvedValue({
      authorId: "other",
      status: "PUBLISHED",
      groupId: null,
    });

    db.vote.findUnique.mockResolvedValue({ value: 1 });
    db.post.update.mockResolvedValue({ score: -1 });

    await setVote(student, "POST", "p1", -1);

    expect(db.post.update.mock.calls[0][0].data.score.increment).toBe(-2);
  });

  it("cannot vote on group content without membership", async () => {
    db.post.findUnique.mockResolvedValue({
      authorId: "other",
      status: "PUBLISHED",
      groupId: "g1",
    });

    await expect(
      setVote(student, "POST", "p1", 1),
    ).rejects.toMatchObject({ status: 404 });
  });

  it("cannot report your own content", async () => {
    db.post.findUnique.mockResolvedValue({
      authorId: "u1",
      status: "PUBLISHED",
      groupId: null,
    });

    await expect(
      reportContent(student, {
        targetType: "POST",
        targetId: "p1",
        reason: "SPAM",
      }),
    ).rejects.toMatchObject({ status: 400 });
  });
});

describe("group visibility", () => {
  it("a private group does not exist for non-members", async () => {
    db.studyGroup.findUnique.mockResolvedValue({
      id: "g1",
      visibility: "PRIVATE",
      ownerId: "o",
      name: "n",
      description: "d",
      _count: { members: 3 },
      members: [],
    });

    await expect(
      getGroup("g1", student),
    ).rejects.toMatchObject({ status: 404 });
  });

  it("a public group shows its description but not its members to non-members", async () => {
    db.studyGroup.findUnique.mockResolvedValue({
      id: "g1",
      visibility: "PUBLIC",
      ownerId: "o",
      name: "n",
      description: "d",
      _count: { members: 3 },
      members: [
        {
          role: "OWNER",
          user: {
            id: "o",
            username: "owner",
            name: null,
            profileVisibility: "PUBLIC",
          },
        },
      ],
    });

    const g = await getGroup("g1", student);

    expect(g.isMember).toBe(false);
    expect(g.members).toEqual([]);
  });
});
