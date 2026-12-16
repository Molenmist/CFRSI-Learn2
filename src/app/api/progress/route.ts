import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/session";
import { apiError, readJson } from "@/lib/http";
import { awardXp } from "@/lib/gamification/service";
import { XP } from "@/lib/gamification/rules";
import { lessonProgressSchema } from "@/lib/validation/profile";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return apiError(401, "UNAUTHENTICATED", "Log in to track progress.");

  const body = await readJson(request);
  if (!body.ok) return apiError(400, "BAD_JSON", "Request body must be JSON.");
  const parsed = lessonProgressSchema.safeParse(body.data);
  if (!parsed.success) return apiError(400, "VALIDATION_ERROR", "Invalid progress update.", parsed.error.flatten().fieldErrors);

  const lesson = await prisma.lesson.findUnique({
    where: { id: parsed.data.lessonId },
    select: { id: true, module: { select: { course: { select: { id: true, published: true } } } } },
  });
  // Unpublished courses are not visible to students, so they look like missing lessons.
  if (!lesson || !lesson.module.course.published) return apiError(404, "NOT_FOUND", "Lesson not found.");

  // Progress requires enrollment. Checked on the server, not trusted from the client.
  const enrolled = await prisma.enrollment.findUnique({
    where: { userId_courseId: { userId: user.id, courseId: lesson.module.course.id } },
    select: { status: true },
  });
  if (!enrolled || enrolled.status !== "APPROVED") return apiError(403, "NOT_ENROLLED", "Your enrollment in this course must be approved before you can track lessons.");

  const progress = await prisma.lessonProgress.upsert({
    where: { userId_lessonId: { userId: user.id, lessonId: lesson.id } },
    update: { completed: parsed.data.completed },
    create: { userId: user.id, lessonId: lesson.id, completed: parsed.data.completed },
  });
  if (progress.completed) await awardXp(user.id, "lesson", lesson.id, XP.lesson);
  return NextResponse.json({ data: { lessonId: lesson.id, completed: progress.completed } });
}
