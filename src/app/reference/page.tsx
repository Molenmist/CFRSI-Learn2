import Link from "next/link";
import { docSearchSchema } from "@/lib/validation/learning";
import { getDocFacets, searchDocs } from "@/lib/docs/service";
import { TECHNOLOGY_LABELS, isTechnology } from "@/lib/docs/search";

export const dynamic = "force-dynamic";

function href(params: Record<string, string | number | undefined>) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "") q.set(k, String(v));
  const s = q.toString();
  return s ? `/reference?${s}` : "/reference";
}

export default async function ReferencePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const raw = await searchParams;
  const parsed = docSearchSchema.safeParse(raw);
  const filters = parsed.success ? parsed.data : docSearchSchema.parse({});
  const [result, facets] = await Promise.all([searchDocs(filters), getDocFacets()]);
  const label = (t: string) => (isTechnology(t) ? TECHNOLOGY_LABELS[t] : t);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold">Reference library</h1>
        <p className="mt-1 text-sm text-slate-500">Look up HTML, CSS, JavaScript, Python, SQL, Git and HTTP: definition, syntax, parameters, examples and common mistakes.</p>
      </header>

      <form action="/reference" method="get" role="search" className="flex flex-wrap gap-3">
        <input name="q" defaultValue={filters.q ?? ""} maxLength={120} placeholder="Search, for example: flexbox, join, promise" aria-label="Search the reference library" className="min-w-0 flex-1 rounded-xl border border-slate-300 p-3 text-sm" />
        {filters.technology && <input type="hidden" name="technology" value={filters.technology} />}
        {filters.tag && <input type="hidden" name="tag" value={filters.tag} />}
        <button className="rounded-xl bg-[#176b54] px-5 py-3 text-sm font-semibold text-white">Search</button>
      </form>

      <div className="flex flex-wrap gap-2 text-xs" aria-label="Filter by technology">
        <Link href={href({ q: filters.q, tag: filters.tag })} className={`rounded-full border px-3 py-1 ${!filters.technology ? "border-[#176b54] bg-emerald-50 font-semibold text-[#176b54]" : "border-slate-300"}`}>All</Link>
        {facets.technologies.map((t) => (
          <Link key={t.name} href={href({ q: filters.q, tag: filters.tag, technology: t.name })} className={`rounded-full border px-3 py-1 ${filters.technology === t.name ? "border-[#176b54] bg-emerald-50 font-semibold text-[#176b54]" : "border-slate-300"}`}>{label(t.name)} ({t.count})</Link>
        ))}
      </div>
      <div className="flex flex-wrap gap-2 text-xs" aria-label="Filter by tag">
        {facets.tags.map((t) => (
          <Link key={t.name} href={filters.tag === t.name ? href({ q: filters.q, technology: filters.technology }) : href({ q: filters.q, technology: filters.technology, tag: t.name })}
            className={`rounded-full px-3 py-1 ${filters.tag === t.name ? "bg-[#176b54] text-white" : "bg-slate-100 text-slate-700"}`}>#{t.name}</Link>
        ))}
      </div>

      {result.total === 0 ? (
        <p role="status" className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600">
          {filters.q || filters.tag || filters.technology ? "No entries match your search. Try fewer words or clear a filter." : "The library is empty. Run the seed script to load the reference entries."}
        </p>
      ) : (
        <>
          <p className="text-xs text-slate-500">{result.total} result{result.total === 1 ? "" : "s"}</p>
          <ul className="grid gap-3 md:grid-cols-2">
            {result.items.map((d) => (
              <li key={d.id} className="rounded-2xl border border-slate-200 bg-white p-4">
                <p className="text-xs font-bold tracking-widest text-[#176b54]">{label(d.technology).toUpperCase()}</p>
                <Link href={`/reference/${d.technology}/${d.slug}`} className="mt-1 block font-semibold hover:text-[#176b54]">{d.title}</Link>
                <p className="mt-1 text-sm text-slate-600">{d.definition}</p>
              </li>
            ))}
          </ul>
          {result.totalPages > 1 && (
            <nav aria-label="Pagination" className="flex items-center justify-between text-sm font-semibold text-[#176b54]">
              {result.page > 1 ? <Link href={href({ ...filters, page: result.page - 1 })}>← Previous</Link> : <span />}
              <span className="text-xs font-normal text-slate-500">Page {result.page} of {result.totalPages}</span>
              {result.page < result.totalPages ? <Link href={href({ ...filters, page: result.page + 1 })}>Next →</Link> : <span />}
            </nav>
          )}
        </>
      )}
    </div>
  );
}
