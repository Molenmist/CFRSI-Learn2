"use client";
import Link from "next/link";
import { useState } from "react";

export interface NavGroup { group: string; lessons: { slug: string; title: string; summary: string }[] }

/** Searchable lesson sidebar used by every interactive track. */
export function LessonNav({ groups, base, backHref, backLabel, current, completed = [], signedIn = false }: { groups: NavGroup[]; base: string; backHref: string; backLabel: string; current?: string; completed?: string[]; signedIn?: boolean }) {
  const [q, setQ] = useState("");
  const done = new Set(completed);
  const total = groups.reduce((n, g) => n + g.lessons.length, 0);
  const doneHere = groups.reduce((n, g) => n + g.lessons.filter((l) => done.has(l.slug)).length, 0);
  const needle = q.trim().toLowerCase();
  const shown = groups.map((g) => ({ ...g, lessons: g.lessons.filter((l) => !needle || `${l.title} ${l.summary}`.toLowerCase().includes(needle)) })).filter((g) => g.lessons.length);
  return (
    <aside className="space-y-3 lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto" aria-label="Interactive lessons">
      <Link href={backHref} className="text-sm font-semibold text-brand">← {backLabel}</Link>
      {signedIn && (
        <div aria-label="Overall progress"><p className="text-xs font-semibold text-slate-600">{doneHere} of {total} lessons complete</p><div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-valuenow={doneHere} aria-valuemin={0} aria-valuemax={total}><div className="h-full rounded-full bg-emerald-600" style={{ width: `${total ? (doneHere / total) * 100 : 0}%` }} /></div></div>
      )}
      <input value={q} onChange={(e) => setQ(e.target.value)} type="search" placeholder="Search lessons" aria-label="Search lessons" className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" />
      <nav className="space-y-4">
        {shown.length === 0 && <p className="text-sm text-slate-500">No lesson matches “{q}”.</p>}
        {shown.map((g) => (
          <div key={g.group}>
            <p className="text-sm font-bold text-slate-700">{g.group}</p>
            <ul className="mt-1 space-y-0.5 text-sm">
              {g.lessons.map((l) => (
                <li key={l.slug}>
                  <Link href={`${base}/${l.slug}`} aria-current={l.slug === current ? "page" : undefined} className={`block rounded-lg px-2 py-1.5 ${l.slug === current ? "bg-brand font-semibold text-white" : "text-slate-700 hover:bg-slate-100"}`}>{done.has(l.slug) && <span className={`mr-1 ${l.slug === current ? "" : "text-emerald-600"}`} aria-label="completed">✓</span>}{l.title}</Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
    </aside>
  );
}
