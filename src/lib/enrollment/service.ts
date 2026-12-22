import { prisma } from "@/lib/prisma";
import { ServiceError } from "@/lib/service-error";
import { audit } from "@/lib/authz";
import { notify } from "@/lib/notifications";
import { canReviewCourse, nextOnApply, type EnrollmentStatus } from "@/lib/enrollment/rules";

export interface Viewer { id: string; role: string }

export async function enrollmentStatus(userId: string, courseId: string): Promise<EnrollmentStatus | null> {
  const e = await prisma.enrollment.findUnique({ where: { userId_courseId: { userId, courseId } }, select: { status: true } });
  return e?.status ?? null;
}

/** A student applies. Approval by the course teacher or an admin is required before the course opens up. */
export async function applyToCourse(userId: string, courseSlug: string) {
  const course = await prisma.course.findFirst({ where: { slug: courseSlug, published: true }, select: { id: true, slug: true, title: true, ownerId: true } });
  if (!course) throw new ServiceError(404, "NOT_FOUND", "Course not found.");
  const existing = await enrollmentStatus(userId, course.id);
  const action = nextOnApply(existing);
  if (action === "CREATE") {
    await prisma.enrollment.create({ data: { userId, courseId: course.id, status: "PENDING" } });
  } else if (action === "REAPPLY") {
    await prisma.enrollment.update({
      where: { userId_courseId: { userId, courseId: course.id } },
      data: { status: "PENDING", decidedById: null, decidedAt: null, decisionNote: null },
    });
  } else {
    return { courseSlug: course.slug, status: existing as EnrollmentStatus };
  }
  // Tell the teacher who owns the course. Admins see the same request in their approval queue.
  if (course.ownerId) {
    await notify(course.ownerId, { type: "SYSTEM", title: "New enrollment request", body: `A student asked to join "${course.title}".`, href: "/instructor/approvals" });
  }
  return { courseSlug: course.slug, status: "PENDING" as const };
}

/** Leave an approved course, or withdraw a pending request. Lesson progress is kept. */
export async function leaveCourse(userId: string, courseSlug: string) {
  const course = await prisma.course.findUnique({ where: { slug: courseSlug }, select: { id: true } });
  if (!course) throw new ServiceError(404, "NOT_FOUND", "Course not found.");
  await prisma.enrollment.deleteMany({ where: { userId, courseId: course.id } });
  return { courseSlug, status: null };
}

export async function listPending(viewer: Viewer, page: number, pageSize = 25) {
  if (!["ADMIN", "SUPER_ADMIN", "INSTRUCTOR"].includes(viewer.role)) throw new ServiceError(403, "FORBIDDEN", "You may not review enrollments.");
  const where = { status: "PENDING" as const, ...(viewer.role === "INSTRUCTOR" ? { course: { ownerId: viewer.id } } : {}) };
  const [total, items] = await Promise.all([
    prisma.enrollment.count({ where }),
    prisma.enrollment.findMany({
      where, orderBy: { createdAt: "asc" }, skip: (page - 1) * pageSize, take: pageSize,
      select: { id: true, createdAt: true, user: { select: { name: true, email: true } }, course: { select: { title: true, slug: true } } },
    }),
  ]);
  return { items, total, page, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
}

export async function decideEnrollment(viewer: Viewer, enrollmentId: string, approve: boolean, note?: string) {
  const e = await prisma.enrollment.findUnique({ where: { id: enrollmentId }, select: { id: true, userId: true, status: true, course: { select: { id: true, title: true, slug: true, ownerId: true } } } });
  if (!e) throw new ServiceError(404, "NOT_FOUND", "Request not found.");
  if (!canReviewCourse(viewer, e.course)) throw new ServiceError(403, "FORBIDDEN", "You may only review requests for your own courses.");
  if (e.status !== "PENDING") throw new ServiceError(409, "ALREADY_DECIDED", "This request has already been decided.");
  const status = approve ? "APPROVED" : "REJECTED";
  // The status guard in `where` makes two reviewers deciding at once safe: only one update matches.
  const res = await prisma.enrollment.updateMany({
    where: { id: e.id, status: "PENDING" },
    data: { status, decidedById: viewer.id, decidedAt: new Date(), decisionNote: note?.slice(0, 300) || null },
  });
  if (res.count !== 1) throw new ServiceError(409, "ALREADY_DECIDED", "This request has already been decided.");
  await audit(viewer.id, approve ? "enrollment.approve" : "enrollment.reject", "enrollment", e.id, `${approve ? "Approved" : "Rejected"} enrollment in ${e.course.slug}`);
  await notify(e.userId, {
    type: "SYSTEM",
    title: approve ? "Enrollment approved" : "Enrollment not approved",
    body: approve ? `You can now start "${e.course.title}".` : `Your request to join "${e.course.title}" was not approved.${note ? ` Note: ${note.slice(0, 200)}` : ""}`,
    href: approve ? `/learn/${e.course.slug}` : "/learn",
  });
  return { id: e.id, status };
}
