import Link from "next/link";
import type { Metadata } from "next";
import { getSessionUser } from "@/lib/session";
import { getRoadmap } from "@/lib/roadmap/service";
import { DIFFICULTIES, filterProblems, flattenProblems, practiceSummary } from "@/lib/roadmap/practice";
import { ProgressBar } from "@/components/ui";

export const metadata: Metadata = { title: "DSA practice · CFRSI Learn" };
export const dynamic = "force-dynamic";

const TONE: Record<string, string> = { EASY: "bg-emerald-100 text-emerald-800", MEDIUM: "bg-amber-100 text-amber-800", HARD: "bg-rose-100 text-rose-800" };
const field = "rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm";

export default async function DsaPracticePage({ searchParams }: { searchParams: Promise<{ difficulty?: string; status?: string; q?: string }> }) {
  const sp = await searchParams;
  const user = await getSessionUser();
  const all = flattenProblems(await getRoadmap(user?.id ?? null));
  const shown = filterProblems(all, sp);
  const s = practiceSummary(all);
  return (
    <div className="space-y-5">
      <header className="max-w-3xl">
        <p className="text-sm"><Link href="/dsa" className="font-semibold text-brand">← DSA roadmap</Link></p>
        <h1 className="mt-1 text-2xl font-bold">DSA practice</h1>
        <p className="mt-1 text-sm leading-6 text-slate-600">Every problem opens in the coding workspace with a description, sample cases, a code editor, Run, and Submit. Submissions are judged against hidden test cases and you get error feedback for compile, runtime and wrong-answer results. Your accepted solutions count toward your roadmap progress.</p>
      </header>

      {user && (
        <section className="rounded-2xl border border-slate-200 bg-white p-4" aria-label="Your practice progress">
          <p className="text-sm font-semibold">{s.done} of {s.total} solved · {s.percent}%</p>
          <div className="mt-2"><ProgressBar value={s.percent} /></div>
          <ul className="mt-3 flex flex-wrap gap-3 text-xs">{DIFFICULTIES.map((d) => <li key={d} className={`rounded-full px-3 py-1 font-semibold ${TONE[d]}`}>{d.toLowerCase()}: {s.byDifficulty[d].done}/{s.byDifficulty[d].total}</li>)}</ul>
        </section>
      )}

      <form method="get" className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <label className="min-w-48 flex-1 text-xs font-semibold text-slate-600">Search<input name="q" defaultValue={sp.q ?? ""} placeholder="Title or topic" className={`${field} mt-1 w-full font-normal`} /></label>
        <label className="text-xs font-semibold text-slate-600">Difficulty<select name="difficulty" defaultValue={sp.difficulty ?? "all"} className={`${field} mt-1 block font-normal`}><option value="all">All</option>{DIFFICULTIES.map((d) => <option key={d} value={d}>{d.toLowerCase()}</option>)}</select></label>
        {user && <label className="text-xs font-semibold text-slate-600">Status<select name="status" defaultValue={sp.status ?? "all"} className={`${field} mt-1 block font-normal`}><option value="all">All</option><option value="todo">Not solved</option><option value="done">Solved</option></select></label>}
        <button type="submit" className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700">Filter</button>
        <Link href="/dsa/practice" className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">Clear</Link>
      </form>

      {shown.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600">{all.length === 0 ? "No practice problems yet. Run the seed script." : "No problem matches these filters."}</p>
      ) : (
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          {shown.map((p) => (
            <li key={p.id}>
              <Link href={p.href} className="flex flex-wrap items-center gap-3 px-4 py-3 hover:bg-slate-50">
                <span aria-label={p.done ? "solved" : "not solved"} className={p.done ? "text-emerald-600" : "text-slate-300"}>{p.done ? "✓" : "○"}</span>
                <span className="min-w-0 flex-1"><span className="block font-semibold text-slate-900">{p.title}</span><span className="block text-xs text-slate-500">{p.module} · {p.topic}</span></span>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${TONE[p.difficulty] ?? "bg-slate-100 text-slate-700"}`}>{p.difficulty.toLowerCase()}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-slate-500">Want to experiment freely? Open the <Link href="/playground" className="font-semibold text-brand">playground</Link>.</p>
    </div>
  );
}
