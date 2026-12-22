import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  course: { findFirst: vi.fn() }, certificate: { findUnique: vi.fn(), create: vi.fn(), findFirst: vi.fn() },
  enrollment: { count: vi.fn() }, lessonProgress: { count: vi.fn() }, user: { findUnique: vi.fn(async () => ({ name: "Ada Lovelace", username: "ada" })) },
  quiz: { findFirst: vi.fn() }, quizAttempt: { count: vi.fn() },
}));
vi.mock("@/lib/prisma", () => ({ prisma: db }));
vi.mock("@/lib/notifications", () => ({ notify: vi.fn(async () => undefined) }));
vi.mock("@/lib/gamification/service", () => ({ awardXp: vi.fn(async () => undefined) }));

import { claimCourseCertificate, claimSkillCertificate, verifyCertificate } from "@/lib/certificates/service";

const course = { id: "c1", title: "HTML", modules: [{ lessons: [{ id: "l1" }, { id: "l2" }] }] };
beforeEach(() => {
  vi.clearAllMocks();
  db.course.findFirst.mockResolvedValue(course);
  db.certificate.findUnique.mockResolvedValue(null);
  db.certificate.create.mockImplementation(async ({ data }: any) => ({ id: "cert1", ...data }));
  db.enrollment.count.mockResolvedValue(1);
});

describe("course certificates", () => {
  it("requires enrollment", async () => {
    db.enrollment.count.mockResolvedValue(0);
    await expect(claimCourseCertificate("u1", "html")).rejects.toMatchObject({ status: 403, code: "NOT_ENROLLED" });
    expect(db.certificate.create).not.toHaveBeenCalled();
  });
  it("requires every lesson to be complete, checked on the server", async () => {
    db.lessonProgress.count.mockResolvedValue(1);
    await expect(claimCourseCertificate("u1", "html")).rejects.toMatchObject({ status: 409, code: "NOT_COMPLETE" });
    expect(db.certificate.create).not.toHaveBeenCalled();
  });
  it("issues a certificate with a well-formed unique id and the recipient's name", async () => {
    db.lessonProgress.count.mockResolvedValue(2);
    const c = await claimCourseCertificate("u1", "html");
    expect(c.publicId).toMatch(/^LW-[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}$/);
    expect(db.certificate.create.mock.calls[0][0].data).toMatchObject({ userId: "u1", courseId: "c1", recipientName: "Ada Lovelace", kind: "COURSE" });
  });
  it("is idempotent: a second claim returns the existing certificate", async () => {
    db.certificate.findUnique.mockResolvedValue({ publicId: "LW-AAAA-BBBB-CCCC" });
    expect((await claimCourseCertificate("u1", "html")).publicId).toBe("LW-AAAA-BBBB-CCCC");
    expect(db.certificate.create).not.toHaveBeenCalled();
  });
  it("retries on an id collision but surfaces other database errors", async () => {
    db.lessonProgress.count.mockResolvedValue(2);
    db.certificate.create.mockRejectedValueOnce(Object.assign(new Error("dup"), { code: "P2002" }));
    await expect(claimCourseCertificate("u1", "html")).resolves.toBeTruthy();
    db.certificate.create.mockRejectedValue(Object.assign(new Error("down"), { code: "P1001" }));
    await expect(claimCourseCertificate("u1", "html")).rejects.toThrow("down");
  });
});

describe("skill certificates", () => {
  it("require a passed assessment attempt", async () => {
    db.quiz.findFirst.mockResolvedValue({ id: "q1", topic: "Programming", title: "Fundamentals" });
    db.quizAttempt.count.mockResolvedValue(0);
    await expect(claimSkillCertificate("u1", "fund")).rejects.toMatchObject({ status: 409, code: "NOT_PASSED" });
  });
});

describe("public verification", () => {
  it("rejects malformed ids without querying the database", async () => {
    expect(await verifyCertificate("../etc/passwd")).toBeNull();
    expect(db.certificate.findUnique).not.toHaveBeenCalled();
  });
  it("is case-insensitive and selects only printed fields (no email, no user id)", async () => {
    db.certificate.findUnique.mockResolvedValue({ publicId: "LW-AAAA-BBBB-CCCC", title: "HTML" });
    await verifyCertificate(" lw-aaaa-bbbb-cccc ");
    const call = db.certificate.findUnique.mock.calls[0][0];
    expect(call.where).toEqual({ publicId: "LW-AAAA-BBBB-CCCC" });
    expect(Object.keys(call.select).sort()).toEqual(["issuedAt", "kind", "publicId", "recipientName", "revokedAt", "status", "title"]);
  });
});
