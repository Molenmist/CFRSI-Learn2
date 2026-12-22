import { prisma } from "@/lib/prisma";
import { COURSE_BY_BATCH } from "./config";
import type { LinkRecord, PortalStore, UserRecord } from "./service";

type DbLink = { userId: string; portalStudentId: string; registrationId: string; batchCode: string; status: string; admitted: boolean; checkedAt: Date };
const toLink = (l: DbLink): LinkRecord => ({ userId: l.userId, portalStudentId: l.portalStudentId, registrationId: l.registrationId, batchCode: l.batchCode, status: l.status, admitted: l.admitted, checkedAt: l.checkedAt });
const toUser = (u: { id: string; email: string; name: string | null; role: string; suspendedAt: Date | null }): UserRecord => ({ id: u.id, email: u.email, name: u.name, role: u.role, suspended: u.suspendedAt !== null });
const USER_SELECT = { id: true, email: true, name: true, role: true, suspendedAt: true } as const;

/** Thin Prisma adapter. All decisions live in service.ts; this only reads and writes. */
export const prismaStore: PortalStore = {
  async consumeJti(jti, expiresAt) {
    await prisma.ssoReplay.deleteMany({ where: { expiresAt: { lt: new Date() } } }); // keep the table tiny
    try { await prisma.ssoReplay.create({ data: { jti, expiresAt } }); return true; }
    catch (e) { if ((e as { code?: string }).code === "P2002") return false; throw e; }
  },
  async findUserByEmail(email) { const u = await prisma.user.findUnique({ where: { email }, select: USER_SELECT }); return u ? toUser(u) : null; },
  async findUserById(id) { const u = await prisma.user.findUnique({ where: { id }, select: USER_SELECT }); return u ? toUser(u) : null; },
  async findLinkByPortalId(portalStudentId) { const l = await prisma.portalLink.findUnique({ where: { portalStudentId } }); return l ? toLink(l) : null; },
  async findLinkByUserId(userId) { const l = await prisma.portalLink.findUnique({ where: { userId } }); return l ? toLink(l) : null; },
  async createStudent({ email, name, link }) {
    // Admission is confirmed by CFRSI staff, so the address counts as verified. There is no password: students sign in through the portal.
    const u = await prisma.user.create({
      data: { email, name, role: "STUDENT", emailVerifiedAt: new Date(), portalLink: { create: { portalStudentId: link.portalStudentId, registrationId: link.registrationId, batchCode: link.batchCode, status: link.status, admitted: link.admitted, checkedAt: link.checkedAt } } },
      select: USER_SELECT,
    });
    return toUser(u);
  },
  async updateLink(userId, patch) { await prisma.portalLink.update({ where: { userId }, data: patch }); },
  async setEnrollment(userId, batchCode, approved, note, now) {
    const c = COURSE_BY_BATCH[batchCode];
    if (!c) return;
    // Create the course shell only if it does not exist: teachers own the content and any edits to it.
    const course = (await prisma.course.findUnique({ where: { slug: c.slug }, select: { id: true } }))
      ?? (await prisma.course.create({ data: { slug: c.slug, title: c.title, description: c.description, category: "CFRSI program", level: "Beginner", published: true }, select: { id: true } }));
    const status = approved ? "APPROVED" : "REJECTED";
    await prisma.enrollment.upsert({
      where: { userId_courseId: { userId, courseId: course.id } },
      update: { status, decidedAt: now, decisionNote: note },
      create: { userId, courseId: course.id, status, decidedAt: now, decisionNote: note },
    });
  },
};
