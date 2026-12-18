"use client";
import Link from "next/link";
import { useCallback, useState } from "react";
import type { Course, Lesson, LessonMeta } from "../_lib/types";
import { markDone, useDone } from "../_lib/progress";
import { StepPlayer } from "./StepPlayer";

type Props = { course: Course; meta: LessonMeta; lesson: Lesson | null; prev: LessonMeta | null; next: LessonMeta | null };

export function LessonView({ course, meta, lesson, prev, next }: Props) {
  const [q, setQ] = useState("");
  const done = useDone(course.id);
  const onFinish = useCallback(() => markDone(course.id, meta.slug), [course.id, meta.slug]);
  const needle = q.trim().toLowerCase();
  return (
    <div className="grid gap-6 lg:grid-cols-[18rem_1fr]">
      <aside className="space-y-3 lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto">
        <Link href={course.basePath} className="text-sm font-semibold text-[#176b54]">← {course.title}</Link>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search lessons" aria-label="Search lessons" className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" />
        <nav aria-label="Lessons" className="space-y-4">
          {course.modules.map((m) => {
            const ls = m.lessons.filter((l) => !needle || l.title.toLowerCase().includes(needle));
            if (!ls.length) return null;
            return (
              <div key={m.slug}>
                <p className="text-xs font-bold text-slate-500">{m.title}</p>
                <ul className="mt-1 space-y-0.5 text-sm">
                  {ls.map((l) => (
                    <li key={l.slug}>
                      <Link href={`${course.basePath}/${l.slug}`} aria-current={l.slug === meta.slug ? "page" : undefined}
                        className={`block rounded-lg px-2 py-1 ${l.slug === meta.slug ? "bg-[#176b54] font-semibold text-white" : "text-slate-700 hover:bg-slate-100"}`}>
                        {done.includes(l.slug) ? "✓" : "○"} {l.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </nav>
      </aside>
      <main className="space-y-4">
        <div><h1 className="text-2xl font-bold">{meta.title}</h1><p className="mt-1 text-sm text-slate-500">{meta.summary}</p></div>
        {lesson ? <StepPlayer key={meta.slug} lesson={lesson} onFinish={onFinish} /> : (
          <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600">This lesson is being written. Check back soon.</p>
        )}
        <div className="flex justify-between text-sm font-semibold text-[#176b54]">
          {prev ? <Link href={`${course.basePath}/${prev.slug}`}>← {prev.title}</Link> : <span />}
          {next ? <Link href={`${course.basePath}/${next.slug}`}>{next.title} →</Link> : <span />}
        </div>
      </main>
    </div>
  );
}
