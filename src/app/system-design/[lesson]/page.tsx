import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SD_LESSONS, SD_LESSON_GROUPS, diagramState, getSdLesson } from "@/content/system-design";
import { catalogSlugs } from "@/content/catalog";
import { LessonNav } from "@/components/learning/LessonNav";
import { LessonProgressPanel } from "@/components/learning/LessonProgressPanel";
import { SimulationLab } from "@/components/learning/SimulationLab";
import { SimStage } from "@/components/visualizers/SimStage";
import { getSessionUser } from "@/lib/session";
import { isBookmarked } from "@/lib/bookmarks";
import { prismaProgressStore } from "@/lib/learning/progress-store";
import { summarize } from "@/lib/learning/progress";

export const dynamicParams = false;
export const dynamic = "force-dynamic"; // progress is per student
export function generateStaticParams() { return SD_LESSONS.map((l) => ({ lesson: l.slug })); }
export async function generateMetadata({ params }: { params: Promise<{ lesson: string }> }): Promise<Metadata> {
  const l = getSdLesson((await params).lesson);
  return { title: l ? `${l.title} · System design` : "Lesson not found" };
}

const card = "rounded-2xl border border-slate-200 bg-white p-4 md:p-5";
const h2 = "text-lg font-bold";
const th = "py-1 pr-3 text-xs font-semibold text-slate-500";

export default async function SystemDesignLesson({ params }: { params: Promise<{ lesson: string }> }) {
  const lesson = getSdLesson((await params).lesson);
  if (!lesson) notFound();
  const user = await getSessionUser();
  const summary = user ? summarize(await prismaProgressStore.list(user.id), catalogSlugs("system-design")) : null;
  const saved = user ? await isBookmarked(user.id, "BUILTIN", lesson.slug) : false;
  const i = SD_LESSONS.findIndex((l) => l.slug === lesson.slug), prev = SD_LESSONS[i - 1], next = SD_LESSONS[i + 1];
  return (
    <div className="grid gap-6 lg:grid-cols-[16rem_minmax(0,1fr)]">
      <LessonNav groups={SD_LESSON_GROUPS} base="/system-design" backHref="/system-design" backLabel="System design" current={lesson.slug} completed={summary?.completedSlugs ?? []} signedIn={!!user} />
      <main className="min-w-0 space-y-5">
        <header><p className="text-sm text-slate-500">{lesson.group}</p><h1 className="text-2xl font-bold">{lesson.title}</h1><p className="mt-1 text-sm text-slate-600">{lesson.summary}</p></header>
        <LessonProgressPanel slug={lesson.slug} signedIn={!!user} initial={{ completed: summary?.bySlug[lesson.slug]?.completed ?? false, saved, seconds: summary?.bySlug[lesson.slug]?.seconds ?? 0 }} />

        <section className={card} aria-labelledby="s-explain"><h2 id="s-explain" className={h2}>Explanation</h2>
          <div className="mt-2 max-w-3xl space-y-3 text-sm leading-6 text-slate-700">{lesson.explanation.map((p) => <p key={p}>{p}</p>)}</div></section>

        <section className={card} aria-labelledby="s-diagram"><h2 id="s-diagram" className={h2}>Architecture diagram</h2>
          <div className="mt-3"><SimStage state={diagramState(lesson.diagram)} caption={`Architecture of ${lesson.title}`} /></div></section>

        <div className="grid gap-5 md:grid-cols-2">
          <section className={card} aria-labelledby="s-flow"><h2 id="s-flow" className={h2}>Request flow</h2>
            <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm leading-6 text-slate-700">{lesson.requestFlow.map((s) => <li key={s}>{s}</li>)}</ol></section>
          <section className={card} aria-labelledby="s-data"><h2 id="s-data" className={h2}>Data flow</h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-6 text-slate-700">{lesson.dataFlow.map((s) => <li key={s}>{s}</li>)}</ul></section>
        </div>

        <section className={card} aria-labelledby="s-comp"><h2 id="s-comp" className={h2}>Component interaction</h2>
          <div className="mt-2 overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b border-slate-200"><th className={th}>Component</th><th className={th}>What it does</th></tr></thead>
            <tbody>{lesson.components.map((c) => <tr key={c.name} className="border-b border-slate-100 align-top"><td className="py-2 pr-3 font-semibold">{c.name}</td><td className="py-2 text-slate-700">{c.role}</td></tr>)}</tbody></table></div></section>

        <section className={card} aria-labelledby="s-scale"><h2 id="s-scale" className={h2}>Scalability considerations</h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-6 text-slate-700">{lesson.scalability.map((s) => <li key={s}>{s}</li>)}</ul></section>

        <section className={card} aria-labelledby="s-fail"><h2 id="s-fail" className={h2}>Failure scenarios</h2>
          <div className="mt-2 overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b border-slate-200"><th className={th}>What goes wrong</th><th className={th}>Effect</th><th className={th}>How it is handled</th></tr></thead>
            <tbody>{lesson.failures.map((f) => <tr key={f.scenario} className="border-b border-slate-100 align-top"><td className="py-2 pr-3 font-semibold">{f.scenario}</td><td className="py-2 pr-3 text-slate-700">{f.effect}</td><td className="py-2 text-slate-700">{f.mitigation}</td></tr>)}</tbody></table></div></section>

        <section className={card} aria-labelledby="s-trade"><h2 id="s-trade" className={h2}>Performance trade-offs</h2>
          <div className="mt-2 overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b border-slate-200"><th className={th}>Choice</th><th className={th}>You gain</th><th className={th}>You pay</th></tr></thead>
            <tbody>{lesson.tradeoffs.map((t) => <tr key={t.choice} className="border-b border-slate-100 align-top"><td className="py-2 pr-3 font-semibold">{t.choice}</td><td className="py-2 pr-3 text-slate-700">{t.gain}</td><td className="py-2 text-slate-700">{t.cost}</td></tr>)}</tbody></table></div></section>

        <section aria-labelledby="s-sim" className="space-y-3">
          <p id="s-sim" className="rounded-xl border border-brand-200 bg-brand-50 p-3 text-sm text-brand-950"><strong>Try this: </strong>{lesson.simulation.tryThis}</p>
          <SimulationLab simKey={lesson.simulation.key} preset={lesson.simulation.preset} />
        </section>

        <nav className="flex justify-between text-sm font-semibold text-brand" aria-label="Lesson navigation">
          {prev ? <Link href={`/system-design/${prev.slug}`}>← {prev.title}</Link> : <span />}
          {next ? <Link href={`/system-design/${next.slug}`}>{next.title} →</Link> : <span />}
        </nav>
      </main>
    </div>
  );
}
