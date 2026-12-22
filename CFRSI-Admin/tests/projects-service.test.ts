
import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  project: {
    findFirst: vi.fn(),
  },
  projectSubmission: {
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    findMany: vi.fn(),
    count: vi.fn(),
  },
  auditLog: {
    create: vi.fn(),
  },
  notification: {
    create: vi.fn(),
  },
}));

const store = vi.hoisted(() => ({
  put: vi.fn(
    async (_key: string, _bytes: Uint8Array): Promise<void> => undefined
  ),
  get: vi.fn(),
  delete: vi.fn(
    async (_key: string): Promise<void> => undefined
  ),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: db,
}));

vi.mock("@/lib/storage/storage", async (orig) => ({
  ...(await orig<typeof import("@/lib/storage/storage")>()),
  getStorage: () => store,
}));

vi.mock("@/lib/notifications", () => ({
  notify: vi.fn(async () => undefined),
}));

vi.mock("@/lib/gamification/service", () => ({
  awardXp: vi.fn(async () => undefined),
}));

import {
  readSubmissionFile,
  reviewSubmission,
  submitProject,
} from "@/lib/projects/service";

import { isSafeKey } from "@/lib/storage/storage";

const zip = new Uint8Array([
  0x50,
  0x4b,
  0x03,
  0x04,
  1,
  2,
]);

beforeEach(() => {
  vi.clearAllMocks();

  db.project.findFirst.mockResolvedValue({
    id: "proj1",
    createdById: "ins1",
    title: "P",
  });

  db.projectSubmission.findUnique.mockResolvedValue(null);

  db.projectSubmission.create.mockResolvedValue({
    id: "sub1",
  });
});

describe("upload validation happens before storage", () => {
  it("rejects a disallowed type, a fake extension and an empty file without storing anything", async () => {
    for (const [name, bytes] of [
      ["evil.exe", zip],
      ["fake.pdf", new TextEncoder().encode("not pdf")],
      ["empty.zip", new Uint8Array(0)],
    ] as const) {
      await expect(
        submitProject("u1", "p", {
          fileName: name,
          bytes,
          notes: "",
          isPublic: false,
        })
      ).rejects.toMatchObject({
        status: 422,
        code: "BAD_UPLOAD",
      });
    }

    expect(store.put).not.toHaveBeenCalled();
    expect(db.projectSubmission.create).not.toHaveBeenCalled();
  });

  it("rejects an oversized file", async () => {
    const big = new Uint8Array(5 * 1024 * 1024 + 1);
    big.set(zip);

    await expect(
      submitProject("u1", "p", {
        fileName: "a.zip",
        bytes: big,
        notes: "",
        isPublic: false,
      })
    ).rejects.toMatchObject({
      status: 422,
    });

    expect(store.put).not.toHaveBeenCalled();
  });

  it("a traversal file name never reaches the storage key", async () => {
    await submitProject("u1", "p", {
      fileName: "../../../etc/passwd.zip",
      bytes: zip,
      notes: "",
      isPublic: false,
    });

    const key = store.put.mock.calls[0][0];

    expect(isSafeKey(key)).toBe(true);
    expect(key).not.toContain("passwd");
    expect(key).not.toContain("..");

    expect(
      db.projectSubmission.create.mock.calls[0][0].data.fileName
    ).toBe("passwd.zip");
  });

  it("cannot replace a completed submission", async () => {
    db.projectSubmission.findUnique.mockResolvedValue({
      id: "s",
      status: "COMPLETED",
      fileKey: "projects/a/b.zip",
    });

    await expect(
      submitProject("u1", "p", {
        fileName: "a.zip",
        bytes: zip,
        notes: "",
        isPublic: false,
      })
    ).rejects.toMatchObject({
      status: 409,
    });
  });

  it("deletes the previous file when a submission is replaced", async () => {
    db.projectSubmission.findUnique.mockResolvedValue({
      id: "s",
      status: "SUBMITTED",
      fileKey: "projects/proj1/old.zip",
    });

    db.projectSubmission.update.mockResolvedValue({
      id: "s",
    });

    await submitProject("u1", "p", {
      fileName: "a.zip",
      bytes: zip,
      notes: "",
      isPublic: false,
    });

    expect(store.delete).toHaveBeenCalledWith(
      "projects/proj1/old.zip"
    );
  });
});

describe("who can read a submission file", () => {
  const sub = (over = {}) => ({
    id: "s",
    userId: "owner",
    fileKey: "projects/p/o-1.zip",
    fileName: "a.zip",
    fileType: "application/zip",
    isPublic: false,
    status: "SUBMITTED",
    project: {
      createdById: "ins1",
    },
    ...over,
  });

  beforeEach(() => {
    store.get.mockResolvedValue(zip);
  });

  it("the author and the project's reviewer can; strangers get a 404", async () => {
    db.projectSubmission.findUnique.mockResolvedValue(sub());

    await expect(
      readSubmissionFile(
        { id: "owner", role: "STUDENT" },
        "s"
      )
    ).resolves.toBeTruthy();

    await expect(
      readSubmissionFile(
        { id: "ins1", role: "INSTRUCTOR" },
        "s"
      )
    ).resolves.toBeTruthy();

    await expect(
      readSubmissionFile(
        { id: "stranger", role: "STUDENT" },
        "s"
      )
    ).rejects.toMatchObject({
      status: 404,
    });

    await expect(
      readSubmissionFile(null, "s")
    ).rejects.toMatchObject({
      status: 404,
    });
  });

  it("another instructor cannot read it, but a content manager can", async () => {
    db.projectSubmission.findUnique.mockResolvedValue(sub());

    await expect(
      readSubmissionFile(
        { id: "ins2", role: "INSTRUCTOR" },
        "s"
      )
    ).rejects.toMatchObject({
      status: 404,
    });

    await expect(
      readSubmissionFile(
        { id: "cm", role: "CONTENT_MANAGER" },
        "s"
      )
    ).resolves.toBeTruthy();
  });

  it("a public submission is visible to everyone only once it is complete", async () => {
    db.projectSubmission.findUnique.mockResolvedValue(
      sub({
        isPublic: true,
        status: "SUBMITTED",
      })
    );

    await expect(
      readSubmissionFile(null, "s")
    ).rejects.toMatchObject({
      status: 404,
    });

    db.projectSubmission.findUnique.mockResolvedValue(
      sub({
        isPublic: true,
        status: "COMPLETED",
      })
    );

    await expect(
      readSubmissionFile(null, "s")
    ).resolves.toBeTruthy();
  });
});

describe("review authorization and rubric scoring", () => {
  const row = (over = {}) => ({
    id: "s",
    userId: "learner",
    projectId: "proj1",
    project: {
      createdById: "ins1",
      title: "P",
      rubric: [
        {
          name: "Correctness",
          maxPoints: 10,
        },
      ],
    },
    ...over,
  });

  it("students cannot review; an instructor cannot review a project they did not create", async () => {
    db.projectSubmission.findUnique.mockResolvedValue(row());

    await expect(
      reviewSubmission(
        { id: "x", role: "STUDENT" },
        "s",
        {
          status: "COMPLETED",
          feedback: "great",
        }
      )
    ).rejects.toMatchObject({
      status: 403,
    });

    await expect(
      reviewSubmission(
        { id: "ins2", role: "INSTRUCTOR" },
        "s",
        {
          status: "COMPLETED",
          feedback: "great",
        }
      )
    ).rejects.toMatchObject({
      status: 403,
    });

    expect(db.projectSubmission.update).not.toHaveBeenCalled();
  });

  it("nobody reviews their own work", async () => {
    db.projectSubmission.findUnique.mockResolvedValue(
      row({
        userId: "ins1",
      })
    );

    await expect(
      reviewSubmission(
        { id: "ins1", role: "INSTRUCTOR" },
        "s",
        {
          status: "COMPLETED",
          feedback: "mine",
        }
      )
    ).rejects.toMatchObject({
      status: 403,
    });
  });

  it("clamps scores to the rubric, drops unknown criteria, and marks completion", async () => {
    db.projectSubmission.findUnique.mockResolvedValue(row());

    await reviewSubmission(
      { id: "ins1", role: "INSTRUCTOR" },
      "s",
      {
        status: "COMPLETED",
        feedback: "nice work",
        rubricScores: {
          Correctness: 999,
          Invented: 5,
        },
      }
    );

    const data =
      db.projectSubmission.update.mock.calls[0][0].data;

    expect(data.rubricScores).toEqual({
      Correctness: 10,
    });

    expect(data.status).toBe("COMPLETED");

    expect(data.completedAt).toBeInstanceOf(Date);

    expect(db.auditLog.create).toHaveBeenCalled();
  });
});
