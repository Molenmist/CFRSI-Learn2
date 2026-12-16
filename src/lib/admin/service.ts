import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ServiceError } from "@/lib/service-error";
import { audit } from "@/lib/authz";
import { can, canAssignRole, isRole } from "@/lib/permissions";
import { dayKey } from "@/lib/gamification/rules";
import type { Viewer } from "@/lib/community/service";

const PAGE = 25;

export async function analytics() {
  const since = dayKey(new Date(Date.now() - 6 * 86_400_000));
  const [users, active7, enrollments, lessonsDone, submissions, accepted, posts, openReports, certificates, projectsPending] = await Promise.all([
    prisma.user.count(), prisma.activityDay.findMany({ where: { day: { gte: since } }, select: { userId: true }, distinct: ["userId"] }).then((r) => r.length),
    prisma.enrollment.count(), prisma.lessonProgress.count({ where: { completed: true } }), prisma.submission.count(), prisma.submission.count({ where: { status: "ACCEPTED" } }),
    prisma.post.count({ where: { status: "PUBLISHED" } }), prisma.report.count({ where: { status: "OPEN" } }), prisma.certificate.count({ where: { status: "ISSUED" } }),
    prisma.projectSubmission.count({ where: { status: "SUBMITTED" } }),
  ]);
  return { users, activeLast7Days: active7, enrollments, lessonsCompleted: lessonsDone, codeSubmissions: submissions, acceptedSubmissions: accepted, publishedPosts: posts, openReports, certificatesIssued: certificates, projectsAwaitingReview: projectsPending };
}

export async function listUsers(q: string | undefined, page: number) {
  const where: Prisma.UserWhereInput = q ? { OR: [{ email: { contains: q, mode: "insensitive" } }, { username: { contains: q, mode: "insensitive" } }, { name: { contains: q, mode: "insensitive" } }] } : {};
  const [total, rows] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE, take: PAGE, select: { id: true, email: true, name: true, username: true, role: true, emailVerifiedAt: true, suspendedAt: true, createdAt: true } }),
  ]);
  return { total, page, totalPages: Math.max(1, Math.ceil(total / PAGE)), items: rows };
}

export async function changeRole(actor: Viewer, targetId: string, newRole: string) {
  const target = await prisma.user.findUnique({ where: { id: targetId }, select: { id: true, role: true, email: true } });
  if (!target) throw new ServiceError(404, "NOT_FOUND", "User not found.");
  const verdict = canAssignRole(actor, target, newRole);
  if (!verdict.ok) throw new ServiceError(403, "FORBIDDEN", verdict.reason);
  if (!isRole(newRole)) throw new ServiceError(400, "VALIDATION_ERROR", "Unknown role.");
  await prisma.user.update({ where: { id: targetId }, data: { role: newRole } });
  await audit(actor.id, "user.role", "user", targetId, `Role ${target.role} to ${newRole}`, { from: target.role, to: newRole });
}

export async function setSuspended(actor: Viewer, targetId: string, suspended: boolean, reason?: string) {
  if (!can(actor.role, "users.suspend")) throw new ServiceError(403, "FORBIDDEN", "You may not suspend accounts.");
  const target = await prisma.user.findUnique({ where: { id: targetId }, select: { id: true, role: true } });
  if (!target) throw new ServiceError(404, "NOT_FOUND", "User not found.");
  // Same rank rule as role changes: you cannot suspend yourself or someone at or above your level.
  const verdict = canAssignRole(actor, target, "STUDENT");
  if (!verdict.ok) throw new ServiceError(403, "FORBIDDEN", verdict.reason.replace("change the role of", "suspend"));
  await prisma.user.update({ where: { id: targetId }, data: { suspendedAt: suspended ? new Date() : null } });
  await audit(actor.id, suspended ? "user.suspend" : "user.unsuspend", "user", targetId, suspended ? "Account suspended" : "Account restored", reason ? { reason: reason.slice(0, 200) } : undefined);
}

export async function listAudit(page: number, action?: string) {
  const where: Prisma.AuditLogWhereInput = action ? { action: { startsWith: action } } : {};
  const [total, rows] = await Promise.all([
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE, take: PAGE, include: { actor: { select: { email: true, username: true } } } }),
  ]);
  return { total, page, totalPages: Math.max(1, Math.ceil(total / PAGE)), items: rows.map((r) => ({ id: r.id, at: r.createdAt, actor: r.actor?.username ?? r.actor?.email ?? "(deleted)", action: r.action, targetType: r.targetType, targetId: r.targetId, summary: r.summary })) };
}

export async function getSettings() {
  const rows = await prisma.platformSetting.findMany();
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

export async function putSetting(actor: Viewer, key: string, value: unknown) {
  if (!can(actor.role, "settings.manage")) throw new ServiceError(403, "FORBIDDEN", "Only a super administrator can change platform settings.");
  await prisma.platformSetting.upsert({ where: { key }, update: { value: value as Prisma.InputJsonValue, updatedById: actor.id }, create: { key, value: value as Prisma.InputJsonValue, updatedById: actor.id } });
  await audit(actor.id, "settings.update", "setting", key, `Updated ${key}`);
}

/** In-app announcement to every active account. Stored as notifications only; no mass email is sent. */
export async function announce(actor: Viewer, title: string, body: string) {
  if (!can(actor.role, "announce.send")) throw new ServiceError(403, "FORBIDDEN", "You may not send announcements.");
  const users = await prisma.user.findMany({ where: { suspendedAt: null }, select: { id: true } });
  for (let i = 0; i < users.length; i += 1000) {
    await prisma.notification.createMany({ data: users.slice(i, i + 1000).map((u) => ({ userId: u.id, type: "ANNOUNCEMENT" as const, title, body, href: null })) });
  }
  await audit(actor.id, "announce.send", "notification", null, `Announcement "${title}" to ${users.length} accounts`);
  return { recipients: users.length };
}

export async function revokeCertificate(actor: Viewer, publicId: string, revoke: boolean) {
  if (!can(actor.role, "certificates.manage")) throw new ServiceError(403, "FORBIDDEN", "You may not manage certificates.");
  const c = await prisma.certificate.findUnique({ where: { publicId }, select: { id: true } });
  if (!c) throw new ServiceError(404, "NOT_FOUND", "Certificate not found.");
  await prisma.certificate.update({ where: { id: c.id }, data: revoke ? { status: "REVOKED", revokedAt: new Date() } : { status: "ISSUED", revokedAt: null } });
  await audit(actor.id, revoke ? "certificate.revoke" : "certificate.restore", "certificate", publicId, `${revoke ? "Revoked" : "Restored"} ${publicId}`);
}

export async function listCertificates(page: number) {
  const [total, rows] = await Promise.all([prisma.certificate.count(), prisma.certificate.findMany({ orderBy: { issuedAt: "desc" }, skip: (page - 1) * PAGE, take: PAGE, select: { publicId: true, title: true, recipientName: true, status: true, issuedAt: true } })]);
  return { total, page, totalPages: Math.max(1, Math.ceil(total / PAGE)), items: rows };
}

export async function learnersFor(viewer: Viewer, page: number) {
  const all = can(viewer.role, "content.manage");
  if (!all && !can(viewer.role, "instructor.courses")) throw new ServiceError(403, "FORBIDDEN", "You may not view learners.");
  const where: Prisma.EnrollmentWhereInput = all ? {} : { course: { ownerId: viewer.id } };
  const [total, rows] = await Promise.all([
    prisma.enrollment.count({ where }),
    prisma.enrollment.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE, take: PAGE, select: { userId: true, createdAt: true, course: { select: { id: true, title: true, modules: { select: { lessons: { select: { id: true } } } } } }, user: { select: { username: true, name: true } } } }),
  ]);
  const done = await prisma.lessonProgress.findMany({ where: { completed: true, userId: { in: rows.map((r) => r.userId) } }, select: { userId: true, lessonId: true } });
  return {
    total, page, totalPages: Math.max(1, Math.ceil(total / PAGE)),
    items: rows.map((r) => {
      const ids = new Set(r.course.modules.flatMap((m) => m.lessons.map((l) => l.id)));
      const n = done.filter((d) => d.userId === r.userId && ids.has(d.lessonId)).length;
      return { learner: r.user.username ?? r.user.name ?? "Learner", course: r.course.title, enrolledAt: r.createdAt, completed: n, total: ids.size, percent: ids.size ? Math.round((n / ids.size) * 100) : 0 };
    }),
  };
}
