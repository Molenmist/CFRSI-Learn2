import Link from "next/link";
import { getSessionUser } from "@/lib/session";
import { getRoadmap } from "@/lib/roadmap/service";
import { ProgressBar } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function DsaPage() {
  const user = await getSessionUser();
  const modules = await getRoadmap(user?.id ?? null);
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold">DSA roadmap</h1>
        <p className="mt-1 text-sm text-slate-500">Eleven modules from foundations to advanced topics. Each topic combines a lesson, an exercise and practice problems, and your progress is tracked per topic.</p>
        {!user && <p className="mt-2 text-sm text-slate-600"><Link href="/login" className="font-semibold text-[#176b54]">Log in</Link> to track your progress.</p>}
      </header>
      {modules.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600">The roadmap is empty. Run the seed script.</p>
      ) : (
        <ol className="space-y-5">
          {modules.map((m, i) => (
            <li key={m.slug} className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><p className="text-xs font-bold tracking-widest text-[#176b54]">MODULE {i + 1}</p><h2 className="text-lg font-bold">{m.title}</h2><p className="text-sm text-slate-500">{m.description}</p></div>
                {user && <p className="text-xs font-semibold text-slate-600">{m.progress.done}/{m.progress.total} · {m.progress.percent}%</p>}
              </div>
              {user && <div className="mt-3"><ProgressBar value={m.progress.percent} /></div>}
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                {m.topics.map((t) => (
                  <section key={t.slug} aria-labelledby={`t-${t.slug}`} className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                    <div className="flex items-center justify-between gap-2"><h3 id={`t-${t.slug}`} className="font-semibold">{t.title}</h3>{user && <span className="text-xs text-slate-500">{t.progress.done}/{t.progress.total}</span>}</div>
                    <p className="mt-1 text-xs text-slate-600">{t.summary}</p>
                    <ul className="mt-3 space-y-1 text-sm">
                      {t.lessons.map((l) => <li key={l.id}><Link href={l.href} className="text-[#176b54]">{l.done ? "✓" : "○"} Lesson: {l.title}</Link></li>)}
                      {t.exercises.map((e) => <li key={e.id}><Link href={e.href} className="text-[#176b54]">{e.done ? "✓" : "○"} Exercise: {e.title}</Link></li>)}
                      {t.problems.map((p) => <li key={p.id}><Link href={p.href} className="text-[#176b54]">{p.done ? "✓" : "○"} Problem: {p.title}</Link> <span className="text-xs text-slate-400">{p.difficulty.toLowerCase()}</span></li>)}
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
