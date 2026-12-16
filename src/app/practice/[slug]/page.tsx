import Link from "next/link";
import { notFound } from "next/navigation";
import ReactMarkdown from "react-markdown";
import { getSessionUser } from "@/lib/session";
import { getProblemDetail } from "@/lib/problems";
import { prisma } from "@/lib/prisma";
import { ProblemWorkspace } from "@/components/practice/problem-workspace";
import { isSupportedLanguage } from "@/lib/judge/types";

export const dynamic = "force-dynamic";

export default async function ProblemPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const problem = await getProblemDetail(slug);
  if (!problem) notFound();
  const user = await getSessionUser();
  const recent = user
    ? await prisma.submission.findMany({
        where: { userId: user.id, problemId: problem.id },
        orderBy: { createdAt: "desc" },
        take: 5,
        select: { id: true, status: true, language: true, createdAt: true, runtimeMs: true },
      })
    : [];
  const solved = recent.some((r) => r.status === "ACCEPTED");
  const starters = Object.fromEntries(Object.entries(problem.starters).filter(([l]) => isSupportedLanguage(l)));

  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <article className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6">
        <Link href="/practice" className="text-xs font-bold text-[#176b54]">← All problems</Link>
        <div>
          <h1 className="text-2xl font-bold">{solved ? "✓ " : ""}{problem.title}</h1>
          <p className="mt-1 text-xs text-slate-500">{problem.difficulty.toLowerCase()} · {problem.category.replace(/_/g, " ").toLowerCase()} · {problem.timeLimitMs} ms · {problem.memoryLimitMb} MB</p>
        </div>
        <div className="prose prose-slate max-w-none text-sm"><ReactMarkdown>{problem.description}</ReactMarkdown></div>
        <section><h2 className="text-sm font-bold">Input</h2><div className="prose prose-slate max-w-none text-sm"><ReactMarkdown>{problem.inputFormat}</ReactMarkdown></div></section>
        <section><h2 className="text-sm font-bold">Output</h2><div className="prose prose-slate max-w-none text-sm"><ReactMarkdown>{problem.outputFormat}</ReactMarkdown></div></section>
        <section><h2 className="text-sm font-bold">Constraints</h2><div className="prose prose-slate max-w-none text-sm"><ReactMarkdown>{problem.constraints}</ReactMarkdown></div></section>
        <section className="space-y-3">
          <h2 className="text-sm font-bold">Examples</h2>
          {problem.samples.map((s, i) => (
            <div key={i} className="rounded-xl border border-slate-200 p-3 text-xs">
              <div className="grid gap-3 md:grid-cols-2">
                <div><p className="font-semibold">Input</p><pre className="mt-1 overflow-x-auto rounded bg-slate-50 p-2">{s.input}</pre></div>
                <div><p className="font-semibold">Output</p><pre className="mt-1 overflow-x-auto rounded bg-slate-50 p-2">{s.output}</pre></div>
              </div>
              {s.explanation && <p className="mt-2 text-slate-600">{s.explanation}</p>}
            </div>
          ))}
        </section>

        {problem.hints.length > 0 && (
          <details className="rounded-xl border border-slate-200 p-3 text-sm">
            <summary className="cursor-pointer font-semibold">Hints ({problem.hints.length})</summary>
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-slate-700">{problem.hints.map((h, i) => <li key={i}>{h}</li>)}</ol>
          </details>
        )}
        {problem.editorial && (
          <details className="rounded-xl border border-slate-200 p-3 text-sm">
            <summary className="cursor-pointer font-semibold">Editorial and complexity</summary>
            <p className="mt-2 text-slate-700">{problem.editorial}</p>
            <p className="mt-2 text-xs text-slate-500">Time: {problem.timeComplexity} · Space: {problem.spaceComplexity}</p>
          </details>
        )}
        {problem.related.length > 0 && (
          <p className="text-xs text-slate-600">Related: {problem.related.map((r, i) => <span key={r.slug}>{i > 0 && ", "}<Link href={`/practice/${r.slug}`} className="font-semibold text-[#176b54]">{r.title}</Link></span>)}</p>
        )}
      </article>

      <div className="space-y-4">
        <ProblemWorkspace problemSlug={problem.slug} starters={starters} loggedIn={!!user} />
        {recent.length > 0 && (
          <section className="rounded-2xl border border-slate-200 bg-white p-4" aria-label="Your recent submissions">
            <h2 className="text-sm font-bold">Your recent submissions</h2>
            <ul className="mt-2 space-y-1 text-xs">
              {recent.map((r) => <li key={r.id} className="flex justify-between"><span>{r.status.replace(/_/g, " ").toLowerCase()} · {r.language}</span><span className="text-slate-500">{r.createdAt.toLocaleString("en-GB", { timeZone: "UTC" })} UTC</span></li>)}
            </ul>
            <Link href="/practice/submissions" className="mt-2 inline-block text-xs font-semibold text-[#176b54]">Full history →</Link>
          </section>
        )}
      </div>
    </div>
  );
}
