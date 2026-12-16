import Link from "next/link";
import { search, SEARCH_TYPES } from "@/lib/search/service";
import { searchSchema } from "@/lib/validation/community";

export const dynamic = "force-dynamic";
const qs = (p: Record<string, string | number | undefined>) => { const q = new URLSearchParams(); for (const [k, v] of Object.entries(p)) if (v !== undefined && v !== "") q.set(k, String(v)); return `/search?${q.toString()}`; };

export default async function SearchPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const parsed = searchSchema.safeParse(await searchParams);
  const f = parsed.success ? parsed.data : searchSchema.parse({});
  const r = await search({ ...f, pageSize: 10 });
  const base = { q: f.q, sort: f.sort, difficulty: f.difficulty };
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Search</h1>
      <form action="/search" role="search" className="flex flex-wrap gap-3">
        <input name="q" defaultValue={f.q} maxLength={100} placeholder="Search courses, lessons, reference, problems, projects, discussions, people" aria-label="Search" className="min-w-0 flex-1 rounded-xl border border-slate-300 p-3 text-sm" />
        {f.type && <input type="hidden" name="type" value={f.type} />}
        <select name="sort" defaultValue={f.sort} aria-label="Sort" className="rounded-xl border border-slate-300 p-3 text-sm"><option value="relevance">Best match</option><option value="new">Newest</option></select>
        {(!f.type || f.type === "problems") && <select name="difficulty" defaultValue={f.difficulty ?? ""} aria-label="Difficulty" className="rounded-xl border border-slate-300 p-3 text-sm"><option value="">Any difficulty</option><option value="EASY">Easy</option><option value="MEDIUM">Medium</option><option value="HARD">Hard</option></select>}
        <button className="rounded-xl bg-[#176b54] px-5 py-3 text-sm font-semibold text-white">Search</button>
      </form>
      <nav className="flex flex-wrap gap-2 text-xs font-semibold" aria-label="Filter by type"><Link href={qs(base)} className={`rounded-full border px-3 py-1 ${!f.type ? "border-[#176b54] bg-emerald-50 text-[#176b54]" : "border-slate-300"}`}>All</Link>{SEARCH_TYPES.map((t) => <Link key={t} href={qs({ ...base, type: t })} className={`rounded-full border px-3 py-1 ${f.type === t ? "border-[#176b54] bg-emerald-50 text-[#176b54]" : "border-slate-300"}`}>{t}</Link>)}</nav>
      {f.q.trim().length < 2 ? <p className="text-sm text-slate-500">Type at least two characters.</p> : r.groups.length === 0 ? <p role="status" className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600">No results for “{r.q}”.</p> : (
        r.groups.map((g) => (
          <section key={g.type} aria-labelledby={`g-${g.type}`} className="space-y-2">
            <h2 id={`g-${g.type}`} className="text-sm font-bold uppercase tracking-widest text-[#176b54]">{g.type} <span className="font-normal text-slate-500">({g.total})</span></h2>
            <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">{g.hits.map((h) => <li key={`${h.type}-${h.id}`} className="p-4"><Link href={h.href} className="font-semibold hover:text-[#176b54]">{h.title}</Link><p className="text-sm text-slate-600">{h.snippet}</p></li>)}</ul>
            {!f.type && g.total > g.hits.length && <Link href={qs({ ...base, type: g.type })} className="text-xs font-semibold text-[#176b54]">See all {g.total} →</Link>}
          </section>))
      )}
      {r.totalPages > 1 && <nav aria-label="Pagination" className="flex items-center justify-between text-sm font-semibold text-[#176b54]">{f.page > 1 ? <Link href={qs({ ...base, type: f.type, page: f.page - 1 })}>← Previous</Link> : <span />}<span className="text-xs font-normal text-slate-500">Page {r.page} of {r.totalPages}</span>{f.page < r.totalPages ? <Link href={qs({ ...base, type: f.type, page: f.page + 1 })}>Next →</Link> : <span />}</nav>}
    </div>
  );
}
