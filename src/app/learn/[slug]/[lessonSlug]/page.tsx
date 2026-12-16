import Link from "next/link";
import { notFound } from "next/navigation";
import ReactMarkdown from "react-markdown";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/session";
import { getPublishedCourse, flattenLessons, getCompletedLessonIds } from "@/lib/courses";
import { CompleteToggle } from "@/components/auth/course-actions";
import { BookmarkButton } from "@/components/bookmark-button";
import { isBookmarked } from "@/lib/bookmarks";

export const dynamic = "force-dynamic";

export default async function LessonPage({ params }: { params: Promise<{ slug: string; lessonSlug: string }> }) {
  const { slug, lessonSlug } = await params;
  const course = await getPublishedCourse(slug);
  if (!course) notFound();

  const lessons = flattenLessons(course);
  const index = lessons.findIndex((l) => l.slug === lessonSlug);
  if (index === -1) notFound();
  const lesson = lessons[index];
  const prev = lessons[index - 1];
  const next = lessons[index + 1];

  const user = await getSessionUser();
  const enrollment = user
    ? await prisma.enrollment.findUnique({ where: { userId_courseId: { userId: user.id, courseId: course.id } }, select: { status: true } })
    : null;
  const approved = enrollment?.status === "APPROVED";
  // Teachers and admins can preview any lesson. Students need an approved enrollment.
  const canRead = approved || (!!user && ["INSTRUCTOR", "ADMIN", "SUPER_ADMIN"].includes(user.role));
  const bookmarked = user ? await isBookmarked(user.id, "LESSON", lesson.id) : false;
  const completed = user && approved ? (await getCompletedLessonIds(user.id, [lesson.id])).has(lesson.id) : false;

  return (
    <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
      <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-4">
        <Link href={`/learn/${course.slug}`} className="text-xs font-bold text-[#176b54]">← {course.title}</Link>
        <ol className="mt-3 space-y-1">
          {lessons.map((l) => (
            <li key={l.id}>
              <Link href={`/learn/${course.slug}/${l.slug}`}
                aria-current={l.id === lesson.id ? "page" : undefined}
                className={`block rounded-lg px-2 py-2 text-xs ${l.id === lesson.id ? "bg-emerald-50 font-semibold text-[#176b54]" : "text-slate-600 hover:bg-slate-50"}`}>
                {l.position}. {l.title}
              </Link>
            </li>
          ))}
        </ol>
      </aside>

      <article className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 md:p-9">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold tracking-widest text-[#176b54]">{lesson.moduleTitle.toUpperCase()}</p>
            <h1 className="mt-2 text-2xl font-bold">{lesson.title}</h1>
          </div>
          {user && <BookmarkButton itemType="LESSON" itemId={lesson.id} initial={bookmarked} />}
        </div>
        {canRead ? (
          <div className="prose prose-slate max-w-none">
            <ReactMarkdown>{lesson.content}</ReactMarkdown>
          </div>
        ) : (
          <div role="status" className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-sm text-slate-700">
            {enrollment?.status === "PENDING"
              ? "Your request to join this course is waiting for approval. The lesson opens as soon as a teacher or admin approves it."
              : "Lessons open once your enrollment in this course is approved."}{" "}
            <Link href={`/learn/${course.slug}`} className="font-semibold text-[#176b54]">{user ? "Go to the course page" : "Log in and apply"}</Link>
          </div>
        )}

        <div className="border-t border-slate-200 pt-5">
          {user && approved ? (
            <CompleteToggle lessonId={lesson.id} completed={completed} />
          ) : user ? (
            <p className="text-sm text-slate-600">
              <Link href={`/learn/${course.slug}`} className="font-semibold text-[#176b54]">Apply to this course</Link> to track your progress once approved.
            </p>
          ) : (
            <p className="text-sm text-slate-600">
              <Link href="/login" className="font-semibold text-[#176b54]">Log in</Link> to track your progress.
            </p>
          )}
        </div>

        <nav aria-label="Lesson navigation" className="flex items-center justify-between gap-3 border-t border-slate-200 pt-5 text-sm">
          {prev ? <Link href={`/learn/${course.slug}/${prev.slug}`} className="font-semibold text-[#176b54]">← {prev.title}</Link> : <span />}
          {next ? <Link href={`/learn/${course.slug}/${next.slug}`} className="font-semibold text-[#176b54]">{next.title} →</Link> : <span />}
        </nav>
      </article>
    </div>
  );
}
