import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  ALGORITHM_GROUPS,
  ALGORITHM_LESSONS,
  getAlgorithmLesson,
} from "@/content/dsa/algorithms";
import { catalogSlugs } from "@/content/catalog";
import { AlgorithmLab } from "@/components/learning/AlgorithmLab";
import { LessonNav } from "@/components/learning/LessonNav";
import { LessonTests } from "@/components/learning/LessonTests";
import { LessonProgressPanel } from "@/components/learning/LessonProgressPanel";
import { getSessionUser } from "@/lib/session";
import { prismaProgressStore } from "@/lib/learning/progress-store";
import { summarize } from "@/lib/learning/progress";
import { isBookmarked } from "@/lib/bookmarks";

export const dynamicParams = false;
export const dynamic = "force-dynamic"; // progress is per student
export function generateStaticParams() {
  return ALGORITHM_LESSONS.map((l) => ({ lesson: l.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lesson: string }>;
}): Promise<Metadata> {
  const l = getAlgorithmLesson((await params).lesson);
  return { title: l ? `${l.title} · DSA visualizer` : "Lesson not found" };
}

const card = "rounded-2xl border border-slate-200 bg-white p-4 md:p-5";

export default async function LessonPage({
  params,
}: {
  params: Promise<{ lesson: string }>;
}) {
  const lesson = getAlgorithmLesson((await params).lesson);
  if (!lesson) notFound();
  const user = await getSessionUser();
  const summary = user
    ? summarize(await prismaProgressStore.list(user.id), catalogSlugs("dsa"))
    : null;
  const saved = user
    ? await isBookmarked(user.id, "BUILTIN", lesson.slug)
    : false;
  const i = ALGORITHM_LESSONS.findIndex((l) => l.slug === lesson.slug);
  const prev = ALGORITHM_LESSONS[i - 1],
    next = ALGORITHM_LESSONS[i + 1];
  const navGroups = ALGORITHM_GROUPS.map((g) => ({
    group: g.group,
    lessons: g.lessons.map((l) => ({
      slug: l.slug,
      title: l.title,
      summary: l.summary,
    })),
  }));
  const c = lesson.complexity;
  return (
    <div className="grid gap-6 lg:grid-cols-[16rem_minmax(0,1fr)]">
      <LessonNav
        groups={navGroups}
        base="/dsa"
        backHref="/dsa"
        backLabel="DSA roadmap"
        current={lesson.slug}
        completed={summary?.completedSlugs ?? []}
        signedIn={!!user}
      />
      <main className="min-w-0 space-y-5">
        <header>
          <p className="text-sm text-slate-500">{lesson.group}</p>
          <h1 className="text-2xl font-bold">{lesson.title}</h1>
          <p className="mt-1 text-sm text-slate-600">{lesson.summary}</p>
        </header>
        <LessonProgressPanel
          slug={lesson.slug}
          signedIn={!!user}
          initial={{
            completed: summary?.bySlug[lesson.slug]?.completed ?? false,
            saved,
            seconds: summary?.bySlug[lesson.slug]?.seconds ?? 0,
          }}
        />
        <section className={card}>
          <h2 className="text-lg font-bold">The idea</h2>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-700">
            {lesson.concept}
          </p>
          <h3 className="mt-4 text-sm font-bold">Where it is used</h3>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-slate-700">
            {lesson.useCases.map((u) => (
              <li key={u}>{u}</li>
            ))}
          </ul>
        </section>
        <AlgorithmLab slug={lesson.slug} />
        <section className={card}>
          <h2 className="text-lg font-bold">How it works</h2>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm leading-6 text-slate-700">
            {lesson.steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        </section>
        <section className={card} aria-labelledby="cx">
          <h2 id="cx" className="text-lg font-bold">
            Complexity
          </h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500">
                  <th className="py-1 pr-4">Best</th>
                  <th className="pr-4">Average</th>
                  <th className="pr-4">Worst</th>
                  <th>Space</th>
                </tr>
              </thead>
              <tbody>
                <tr className="font-mono font-semibold">
                  <td className="py-2 pr-4">{c.best}</td>
                  <td className="pr-4">{c.average}</td>
                  <td className="pr-4">{c.worst}</td>
                  <td>{c.space}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-sm text-slate-600">{c.note}</p>
          <p className="mt-2 text-sm">
            <Link href="/big-o" className="font-semibold text-brand">
              Compare growth rates in the Big-O lab
            </Link>
          </p>
        </section>
        <LessonTests slug={lesson.slug} />
        {lesson.practice.length > 0 && (
          <section className={card}>
            <h2 className="text-lg font-bold">Practice</h2>
            <ul className="mt-2 space-y-1 text-sm">
              {lesson.practice.map((p) => (
                <li key={p.slug}>
                  <Link
                    href={`/practice/${p.slug}`}
                    className="font-semibold text-brand"
                  >
                    {p.title}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
        <nav
          className="flex justify-between text-sm font-semibold text-brand"
          aria-label="Lesson navigation"
        >
          {prev ? (
            <Link href={`/dsa/${prev.slug}`}>← {prev.title}</Link>
          ) : (
            <span />
          )}
          {next ? (
            <Link href={`/dsa/${next.slug}`}>{next.title} →</Link>
          ) : (
            <span />
          )}
        </nav>
      </main>
    </div>
  );
}
