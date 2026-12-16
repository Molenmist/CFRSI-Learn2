import { prisma } from "@/lib/prisma";

/** Published course with ordered modules and lessons. Returns null for unpublished or missing slugs. */
export async function getPublishedCourse(slug: string) {
  return prisma.course.findFirst({
    where: { slug, published: true },
    include: {
      modules: {
        orderBy: { position: "asc" },
        include: { lessons: { orderBy: { position: "asc" } } },
      },
    },
  });
}

/** Flat, ordered lesson list used for previous/next navigation. */
export function flattenLessons(course: NonNullable<Awaited<ReturnType<typeof getPublishedCourse>>>) {
  return course.modules.flatMap((m) => m.lessons.map((l) => ({ ...l, moduleTitle: m.title })));
}

export async function getCompletedLessonIds(userId: string, lessonIds: string[]): Promise<Set<string>> {
  if (lessonIds.length === 0) return new Set();
  const rows = await prisma.lessonProgress.findMany({
    where: { userId, lessonId: { in: lessonIds }, completed: true },
    select: { lessonId: true },
  });
  return new Set(rows.map((r) => r.lessonId));
}
