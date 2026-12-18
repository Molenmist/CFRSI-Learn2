"use client";
import Link from "next/link";
import { useState } from "react";
import type { Course } from "../_lib/types";
import { useDone } from "../_lib/progress";

export function CourseHome({ course, other }: { course: Course; other: { href: string; label: string } }) {
  const [q, setQ] = useState("");
  const done = useDone(course.id);
  const all = course.modules.flatMap((m) => m.lessons);
  const pct = Math.round((done.filter((s) => all.some((l) => l.slug === s)).length / all.length) * 100);
  const needle = q.trim().toLowerCase();
  const mods = course.modules
    .map((m) => ({ ...m, lessons: m.lessons.filter((l) => !needle || (l.title + l.summary).toLowerCase().includes(needle)) }))
    .filter((m) => m.lessons.length);
  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold">{course.title}</h1>
        <p className="text-sm text-slate-500">{course.tagline}</p>
        <p className="text-sm"><Link href={other.href} className="font-semibold text-[#176b54]">{other.label}</Link></p>
        <div className="flex items-center gap-3">
          <div className="h-2 flex-1 rounded-full bg-slate-200"><div className="h-2 rounded-full bg-[#176b54]" style={{ width: `${pct}%` }} /></div>
          <span className="text-xs font-semibold text-slate-600">{pct}% complete</span>
        </div>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search lessons" aria-label="Search lessons"
          className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm" />
      </header>
      {mods.length === 0 && <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600">No lessons match “{q}”.</p>}
      <ol className="space-y-5">
        {mods.map((m) => (
          <li key={m.slug} className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="text-lg font-bold">{m.title}</h2>
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {m.lessons.map((l) => (
                <Link key={l.slug} href={`${course.basePath}/${l.slug}`} className="rounded-xl border border-slate-100 bg-slate-50 p-4 hover:border-[#176b54]">
                  <p className="font-semibold text-[#176b54]">{done.includes(l.slug) ? "✓" : "○"} {l.title}</p>
                  <p className="mt-1 text-xs text-slate-600">{l.summary}</p>
                </Link>
              ))}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
