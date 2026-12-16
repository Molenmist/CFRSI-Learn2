import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/session";
import { getPublishedCourse, getCompletedLessonIds } from "@/lib/courses";
import { EnrollButton } from "@/components/auth/course-actions";
import { ProgressBar } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function CoursePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const course = await getPublishedCourse(slug);
  if (!course) notFound();

  const user = await getSessionUser();
  const enrollment = user
    ? await prisma.enrollment.findUnique({ where: { userId_courseId: { userId: user.id, courseId: course.id } }, select: { status: true } })
    : null;
  const approved = enrollment?.status === "APPROVED";
  const lessonIds = course.modules.flatMap((m) => m.lessons.map((l) => l.id));
  const completed = user && approved ? await getCompletedLessonIds(user.id, lessonIds) : new Set<string>();
  const percent = lessonIds.length ? Math.round((completed.size / lessonIds.length) * 100) : 0;
  const firstLesson = course.modules[0]?.lessons[0];

  return (
    <div className="space-y-6">
      <header className="rounded-2xl border border-slate-200 bg-white p-6">
        <p className="text-xs font-bold tracking-widest text-[#176b54]">{course.category.toUpperCase()} · {course.level.toUpperCase()}</p>
        <h1 className="mt-2 text-2xl font-bold">{course.title}</h1>
        <p className="mt-2 max-w-3xl text-sm text-slate-600">{course.description}</p>
        <div className="mt-5 flex flex-wrap items-center gap-4">
          {user ? (
            <EnrollButton courseSlug={course.slug} status={enrollment?.status ?? null} />
          ) : (
            <Link href="/login" className="rounded-xl bg-[#176b54] px-4 py-2.5 text-sm font-semibold text-white">Log in to enroll</Link>
          )}
          {approved && firstLesson && (
            <Link href={`/learn/${course.slug}/${firstLesson.slug}`} className="text-sm font-semibold text-[#176b54]">
              {completed.size > 0 ? "Continue learning" : "Start the first lesson"} →
            </Link>
          )}
        </div>
        {approved && (
          <div className="mt-5 max-w-md">
            <p className="mb-2 text-xs text-slate-500">{completed.size} of {lessonIds.length} lessons completed ({percent}%)</p>
            <ProgressBar value={percent} />
          </div>
        )}
      </header>

      <section aria-labelledby="modules-heading" className="space-y-4">
        <h2 id="modules-heading" className="text-lg font-bold">Course content</h2>
        {course.modules.map((m) => (
          <div key={m.id} className="rounded-2xl border border-slate-200 bg-white p-5">
            <h3 className="font-semibold">{m.title}</h3>
            <ol className="mt-3 space-y-2">
              {m.lessons.map((l) => (
                <li key={l.id} className="flex items-center justify-between gap-3 text-sm">
                  <Link href={`/learn/${course.slug}/${l.slug}`} className="text-slate-700 hover:text-[#176b54]">
                    {l.position}. {l.title}
                  </Link>
                  {completed.has(l.id) && <span className="text-xs font-semibold text-[#176b54]">Done</span>}
                </li>
              ))}
            </ol>
          </div>
        ))}
      </section>
    </div>
  );
}
