import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import ReactMarkdown from "react-markdown";
import { getSessionUser } from "@/lib/session";
import { getContestPage, getContestProblemAccess } from "@/lib/contest/service";
import { getProblemDetail } from "@/lib/problems";
import { ProblemWorkspace } from "@/components/practice/problem-workspace";
import { isSupportedLanguage } from "@/lib/judge/types";
import { Countdown } from "@/components/contest/countdown";

export const dynamic = "force-dynamic";

export default async function ContestProblemPage({ params }: { params: Promise<{ slug: string; label: string }> }) {
  const { slug, label } = await params;
  const user = await getSessionUser();
  const access = await getContestProblemAccess(user?.id ?? null, slug, label);
  if (!access) notFound();
  const page = await getContestPage(slug, user?.id ?? null);
  if (!page) notFound();
  const { participation, now } = page;

  // Finished contest and no active virtual window: the problem is now a normal practice problem.
  if (access.phase === "ENDED" && participation?.mode !== "VIRTUAL") redirect(`/practice/${access.problemSlug}`);

  const inVirtual = participation?.mode === "VIRTUAL";
  if (!access.allowed && !inVirtual) {
    return (
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6">
        <Link href={`/contests/${slug}`} className="text-xs font-bold text-[#176b54]">← Contest</Link>
        <h1 className="text-xl font-bold">Problem {label}</h1>
        <p role="status" className="text-sm text-slate-600">{access.phase === "UPCOMING" ? "This problem is revealed when the contest starts." : "Register for the contest to see this problem."}</p>
      </div>
    );
  }

  const problem = await getProblemDetail(access.problemSlug, { includeLocked: true, showEditorial: false });
  if (!problem) notFound();
  const starters = Object.fromEntries(Object.entries(problem.starters).filter(([l]) => isSupportedLanguage(l)));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href={`/contests/${slug}`} className="text-xs font-bold text-[#176b54]">← Contest</Link>
        {participation && <Countdown targetMs={participation.endAt.getTime()} serverNowMs={now.getTime()} label={inVirtual ? "Virtual run ends in" : "Contest ends in"} />}
      </div>
      <div className="grid gap-6 xl:grid-cols-2">
        <article className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6">
          <h1 className="text-2xl font-bold">{label}. {problem.title}</h1>
          <div className="prose prose-slate max-w-none text-sm"><ReactMarkdown>{problem.description}</ReactMarkdown></div>
          <section><h2 className="text-sm font-bold">Input</h2><div className="prose prose-slate max-w-none text-sm"><ReactMarkdown>{problem.inputFormat}</ReactMarkdown></div></section>
          <section><h2 className="text-sm font-bold">Output</h2><div className="prose prose-slate max-w-none text-sm"><ReactMarkdown>{problem.outputFormat}</ReactMarkdown></div></section>
          <section><h2 className="text-sm font-bold">Constraints</h2><div className="prose prose-slate max-w-none text-sm"><ReactMarkdown>{problem.constraints}</ReactMarkdown></div></section>
          <section className="space-y-3"><h2 className="text-sm font-bold">Examples</h2>
            {problem.samples.map((s, i) => (
              <div key={i} className="grid gap-3 rounded-xl border border-slate-200 p-3 text-xs md:grid-cols-2">
                <div><p className="font-semibold">Input</p><pre className="mt-1 overflow-x-auto rounded bg-slate-50 p-2">{s.input}</pre></div>
                <div><p className="font-semibold">Output</p><pre className="mt-1 overflow-x-auto rounded bg-slate-50 p-2">{s.output}</pre></div>
              </div>
            ))}
          </section>
          <p className="text-xs text-slate-500">Hints and the editorial are hidden during the contest.</p>
        </article>
        <ProblemWorkspace problemSlug={problem.slug} starters={starters} loggedIn={!!user} mode="contest" contestSlug={slug} contestLabel={label} />
      </div>
    </div>
  );
}
