import { prisma } from "@/lib/prisma";

/** Real counts from the database. Nothing here is hard-coded, so the homepage always shows the true numbers. */
export async function getSiteStats() {
  const [students, teachers, admins, enrolled, courses] = await Promise.all([
    prisma.user.count({ where: { role: "STUDENT", suspendedAt: null } }),
    prisma.user.count({ where: { role: "INSTRUCTOR", suspendedAt: null } }),
    prisma.user.count({ where: { role: { in: ["ADMIN", "SUPER_ADMIN"] }, suspendedAt: null } }),
    prisma.enrollment.groupBy({ by: ["userId"], where: { status: "APPROVED" } }).then((r) => r.length),
    prisma.course.count({ where: { published: true } }),
  ]);
  return { students, teachers, admins, enrolledStudents: enrolled, courses };
}
