import Link from "next/link";
import { notFound } from "next/navigation";
import ReactMarkdown from "react-markdown";
import { getSessionUser } from "@/lib/session";
import { getDocEntry } from "@/lib/docs/service";
import { isBookmarked } from "@/lib/bookmarks";
import { TECHNOLOGY_LABELS, isTechnology } from "@/lib/docs/search";
import { BookmarkButton } from "@/components/bookmark-button";

export const dynamic = "force-dynamic";

interface Param { name: string; description: string }
interface Example { title: string; language: string; code: string; explanation?: string }

function arr<T>(v: unknown, guard: (x: unknown) => x is T): T[] {
  return Array.isArray(v) ? v.filter(guard) : [];
}
const isParam = (x: unknown): x is Param => !!x && typeof x === "object" && typeof (x as Param).name === "string" && typeof (x as Param).description === "string";
const isExample = (x: unknown): x is Example => !!x && typeof x === "object" && typeof (x as Example).title === "string" && typeof (x as Example).code === "string";

export default async function ReferenceEntryPage({ params }: { params: Promise<{ technology: string; slug: string }> }) {
  const { technology, slug } = await params;
  if (!isTechnology(technology)) notFound();
  const entry = await getDocEntry(technology, slug);
  if (!entry) notFound();
  const user = await getSessionUser();
  const bookmarked = user ? await isBookmarked(user.id, "DOC", entry.id) : false;
  const parameters = arr(entry.parameters, isParam);
  const examples = arr(entry.examples, isExample);

  return (
    <article className="space-y-6">
      <Link href={`/reference?technology=${technology}`} className="text-xs font-bold text-[#176b54]">← {TECHNOLOGY_LABELS[technology]} reference</Link>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold tracking-widest text-[#176b54]">{TECHNOLOGY_LABELS[technology].toUpperCase()}</p>
          <h1 className="mt-1 text-2xl font-bold">{entry.title}</h1>
        </div>
        {user ? <BookmarkButton itemType="DOC" itemId={entry.id} initial={bookmarked} /> : <Link href="/login" className="text-xs font-semibold text-[#176b54]">Log in to bookmark</Link>}
      </header>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
        <div><h2 className="text-sm font-bold">Definition</h2><p className="mt-1 text-sm text-slate-700">{entry.definition}</p></div>
        <div><h2 className="text-sm font-bold">Syntax</h2><pre className="mt-2 overflow-x-auto rounded-xl bg-slate-900 p-4 text-sm text-slate-100"><code>{entry.syntax}</code></pre></div>
        <div><h2 className="text-sm font-bold">Explanation</h2><div className="prose prose-slate mt-1 max-w-none text-sm"><ReactMarkdown>{entry.explanation}</ReactMarkdown></div></div>
        {parameters.length > 0 && (
          <div><h2 className="text-sm font-bold">Parameters and options</h2>
            <dl className="mt-2 space-y-2 text-sm">{parameters.map((p) => <div key={p.name}><dt className="font-mono text-xs font-semibold">{p.name}</dt><dd className="text-slate-700">{p.description}</dd></div>)}</dl>
          </div>
        )}
        {entry.returns && <div><h2 className="text-sm font-bold">Returns</h2><p className="mt-1 text-sm text-slate-700">{entry.returns}</p></div>}
      </section>

      {examples.length > 0 && (
        <section aria-labelledby="examples" className="space-y-3">
          <h2 id="examples" className="text-lg font-bold">Examples</h2>
          {examples.map((e) => (
            <div key={e.title} className="rounded-2xl border border-slate-200 bg-white p-5">
              <p className="text-sm font-semibold">{e.title}</p>
              <pre className="mt-2 overflow-x-auto rounded-xl bg-slate-900 p-4 text-sm text-slate-100"><code>{e.code}</code></pre>
              {e.explanation && <p className="mt-2 text-sm text-slate-600">{e.explanation}</p>}
            </div>
          ))}
        </section>
      )}

      {entry.commonMistakes.length > 0 && (
        <section aria-labelledby="mistakes" className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
          <h2 id="mistakes" className="text-sm font-bold text-amber-900">Common mistakes</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-amber-900">{entry.commonMistakes.map((m) => <li key={m}>{m}</li>)}</ul>
        </section>
      )}

      <section className="flex flex-wrap items-center gap-2 text-xs">
        {entry.related.length > 0 && <span className="font-semibold">Related:</span>}
        {entry.related.map((r) => <Link key={r} href={`/reference/${r}`} className="rounded-full bg-slate-100 px-3 py-1 text-slate-700">{r}</Link>)}
        {entry.tags.map((t) => <Link key={t} href={`/reference?tag=${encodeURIComponent(t)}`} className="rounded-full border border-slate-300 px-3 py-1 text-slate-600">#{t}</Link>)}
      </section>
    </article>
  );
}
