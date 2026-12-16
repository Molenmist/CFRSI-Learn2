import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { ServiceError } from "@/lib/service-error";
import { notify } from "@/lib/notifications";
import { awardXp } from "@/lib/gamification/service";
import { XP } from "@/lib/gamification/rules";
import { generatePublicId, isValidPublicId, normalizePublicId } from "@/lib/certificates/id";

async function recipientName(userId: string): Promise<string> {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { name: true, username: true } });
  return (u?.name || u?.username || "CFRSI Learn learner").slice(0, 80);
}

async function issue(userId: string, data: { kind: "COURSE" | "SKILL"; title: string; courseId?: string; skill?: string }) {
  const name = await recipientName(userId);
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const c = await prisma.certificate.create({ data: { userId, kind: data.kind, title: data.title, courseId: data.courseId ?? null, skill: data.skill ?? null, recipientName: name, publicId: generatePublicId(randomBytes(12)) } });
      await notify(userId, { type: "CERTIFICATE", title: "Your certificate is ready", body: `${data.title}. Certificate ID ${c.publicId}.`, href: "/certificates" });
      await awardXp(userId, "certificate", c.id, XP.certificate);
      return c;
    } catch (e) {
      if ((e as { code?: string }).code !== "P2002") throw e; // retry only a public-id collision
    }
  }
  throw new ServiceError(500, "INTERNAL_ERROR", "Could not create a certificate. Try again.");
}

/** Issued only when every lesson of the course is complete, checked on the server. */
export async function claimCourseCertificate(userId: string, courseSlug: string) {
  const course = await prisma.course.findFirst({ where: { slug: courseSlug, published: true }, select: { id: true, title: true, modules: { select: { lessons: { select: { id: true } } } } } });
  if (!course) throw new ServiceError(404, "NOT_FOUND", "Course not found.");
  const existing = await prisma.certificate.findUnique({ where: { userId_courseId: { userId, courseId: course.id } } });
  if (existing) return existing;
  const lessonIds = course.modules.flatMap((m) => m.lessons.map((l) => l.id));
  if (lessonIds.length === 0) throw new ServiceError(409, "NO_LESSONS", "This course has no lessons yet.");
  if (!(await prisma.enrollment.count({ where: { userId, courseId: course.id, status: "APPROVED" } }))) throw new ServiceError(403, "NOT_ENROLLED", "Your enrollment in this course must be approved first.");
  const done = await prisma.lessonProgress.count({ where: { userId, completed: true, lessonId: { in: lessonIds } } });
  if (done < lessonIds.length) throw new ServiceError(409, "NOT_COMPLETE", `Complete all lessons first (${done} of ${lessonIds.length} done).`);
  return issue(userId, { kind: "COURSE", title: course.title, courseId: course.id });
}

/** Skill certificates require a passed attempt of a published assessment. One per skill. */
export async function claimSkillCertificate(userId: string, assessmentSlug: string) {
  const quiz = await prisma.quiz.findFirst({ where: { slug: assessmentSlug, kind: "ASSESSMENT", published: true }, select: { id: true, topic: true, title: true } });
  if (!quiz) throw new ServiceError(404, "NOT_FOUND", "Assessment not found.");
  const passed = await prisma.quizAttempt.count({ where: { userId, quizId: quiz.id, status: "SUBMITTED", passed: true } });
  if (!passed) throw new ServiceError(409, "NOT_PASSED", "Pass the assessment first.");
  const skill = quiz.topic;
  const existing = await prisma.certificate.findFirst({ where: { userId, kind: "SKILL", skill } });
  if (existing) return existing;
  return issue(userId, { kind: "SKILL", title: `${skill}: ${quiz.title}`, skill });
}

export const listOwnCertificates = (userId: string) => prisma.certificate.findMany({ where: { userId }, orderBy: { issuedAt: "desc" } });

/** Public. Reveals only what is printed on the certificate: no email, no user id. */
export async function verifyCertificate(rawId: string) {
  const publicId = normalizePublicId(rawId);
  if (!isValidPublicId(publicId)) return null;
  const c = await prisma.certificate.findUnique({ where: { publicId }, select: { publicId: true, kind: true, title: true, recipientName: true, issuedAt: true, status: true, revokedAt: true } });
  return c;
}
