import Link from "next/link";
import type { Metadata } from "next";
import { SD_LESSON_GROUPS } from "@/content/system-design";
import { catalogSlugs } from "@/content/catalog";
import { getSessionUser } from "@/lib/session";
import { prismaProgressStore } from "@/lib/learning/progress-store";
import { summarize } from "@/lib/learning/progress";
import { ProgressBar } from "@/components/ui";

export const metadata: Metadata = { title: "System design · CFRSI Learn" };
export const dynamic = "force-dynamic";

export default async function SystemDesignPage() {
  const user = await getSessionUser();
  const p = user ? summarize(await prismaProgressStore.list(user.id), catalogSlugs("system-design")) : null;
  const done = new Set(p?.completedSlugs ?? []);
  return (
    <div className="space-y-6">
      <header className="max-w-3xl">
        <h1 className="text-2xl font-bold">System design</h1>
        <p className="mt-1 text-sm leading-6 text-slate-600">How real systems are built to be fast, available and able to grow. Every lesson has an architecture diagram, the path of a request, failure scenarios and trade-offs, and an interactive simulation you can change and replay. Simulations are deterministic, so the same settings always give the same result.</p>
        {p && <div className="mt-3 max-w-sm"><p className="text-xs font-semibold text-slate-700">{p.completed} of {p.total} complete · {p.percent}%</p><div className="mt-1"><ProgressBar value={p.percent} /></div></div>}
      </header>
      <div className="grid gap-5 md:grid-cols-2">
        {SD_LESSON_GROUPS.map((g) => (
          <section key={g.group} className="rounded-2xl border border-slate-200 bg-white p-5" aria-labelledby={`g-${g.group}`}>
            <h2 id={`g-${g.group}`} className="text-lg font-bold">{g.group}</h2>
            <ul className="mt-3 space-y-2">
              {g.lessons.map((l) => (
                <li key={l.slug}>
                  <Link href={`/system-design/${l.slug}`} className="block rounded-xl border border-slate-100 bg-slate-50 p-3 hover:border-brand-300 hover:bg-brand-50">
                    <span className="flex items-center justify-between gap-2 font-semibold text-slate-900"><span>{done.has(l.slug) && <span className="mr-1 text-emerald-600">✓</span>}{l.title}</span></span>
                    <span className="mt-0.5 block text-xs text-slate-600">{l.summary}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
