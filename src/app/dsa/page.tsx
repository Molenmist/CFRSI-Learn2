import Link from "next/link";
import { getSessionUser } from "@/lib/session";
import { getRoadmap } from "@/lib/roadmap/service";
import { ProgressBar } from "@/components/ui";
import { ALGORITHM_GROUPS } from "@/content/dsa/algorithms";
import { catalogSlugs } from "@/content/catalog";
import { prismaProgressStore } from "@/lib/learning/progress-store";
import { summarize } from "@/lib/learning/progress";

export const dynamic = "force-dynamic";

export default async function DsaPage() {
  const user = await getSessionUser();
  const modules = await getRoadmap(user?.id ?? null);
  const builtin = user ? summarize(await prismaProgressStore.list(user.id), catalogSlugs("dsa")) : null;
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold">DSA roadmap</h1>
        <p className="mt-1 text-sm text-slate-500">Eleven modules from foundations to advanced topics. Each topic combines a lesson, an exercise and practice problems, and your progress is tracked per topic.</p>
        {!user && <p className="mt-2 text-sm text-slate-600"><Link href="/login" className="font-semibold text-brand">Log in</Link> to track your progress.</p>}
      </header>
      <section aria-labelledby="viz" className="rounded-2xl border border-brand-200 bg-brand-50 p-5">
        <h2 id="viz" className="text-lg font-bold">Interactive visualizer lessons</h2>
        <p className="mt-1 text-sm text-slate-600">Step through each algorithm, watch the highlighted code and the variables change, and try your own input.</p>
        {builtin && <div className="mt-3"><p className="text-xs font-semibold text-slate-700">{builtin.completed} of {builtin.total} complete · {builtin.percent}%</p><div className="mt-1"><ProgressBar value={builtin.percent} /></div></div>}
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {ALGORITHM_GROUPS.map((g) => (
            <div key={g.group}><h3 className="text-sm font-bold">{g.group}</h3>
              <ul className="mt-1 flex flex-wrap gap-2 text-sm">{g.lessons.map((l) => <li key={l.slug}><Link href={`/dsa/${l.slug}`} className="rounded-lg border border-brand-300 bg-white px-3 py-1 font-semibold text-brand hover:bg-brand-100">{builtin?.bySlug[l.slug]?.completed ? "✓ " : ""}{l.title}</Link></li>)}</ul>
            </div>
          ))}
        </div>
      </section>
      {modules.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600">The roadmap is empty. Run the seed script.</p>
      ) : (
        <ol className="space-y-5">
          {modules.map((m, i) => (
            <li key={m.slug} className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><p className="text-xs font-bold tracking-widest text-brand">MODULE {i + 1}</p><h2 className="text-lg font-bold">{m.title}</h2><p className="text-sm text-slate-500">{m.description}</p></div>
                {user && <p className="text-xs font-semibold text-slate-600">{m.progress.done}/{m.progress.total} · {m.progress.percent}%</p>}
              </div>
              {user && <div className="mt-3"><ProgressBar value={m.progress.percent} /></div>}
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                {m.topics.map((t) => (
                  <section key={t.slug} aria-labelledby={`t-${t.slug}`} className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                    <div className="flex items-center justify-between gap-2"><h3 id={`t-${t.slug}`} className="font-semibold">{t.title}</h3>{user && <span className="text-xs text-slate-500">{t.progress.done}/{t.progress.total}</span>}</div>
                    <p className="mt-1 text-xs text-slate-600">{t.summary}</p>
                    <ul className="mt-3 space-y-1 text-sm">
                      {t.lessons.map((l) => <li key={l.id}><Link href={l.href} className="text-brand">{l.done ? "✓" : "○"} Lesson: {l.title}</Link></li>)}
                      {t.exercises.map((e) => <li key={e.id}><Link href={e.href} className="text-brand">{e.done ? "✓" : "○"} Exercise: {e.title}</Link></li>)}
                      {t.problems.map((p) => <li key={p.id}><Link href={p.href} className="text-brand">{p.done ? "✓" : "○"} Problem: {p.title}</Link> <span className="text-xs text-slate-400">{p.difficulty.toLowerCase()}</span></li>)}
                    </ul>
                  </section>
                ))}
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
