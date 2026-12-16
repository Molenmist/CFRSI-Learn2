import Link from "next/link";
import { getSessionUser } from "@/lib/session";
import { listProblems } from "@/lib/problems";
import { problemListSchema } from "@/lib/validation/practice";

export const dynamic = "force-dynamic";

const CATEGORIES: [string, string][] = [
  ["FOUNDATIONS", "Foundations"], ["ARRAYS", "Arrays"], ["STRINGS", "Strings"], ["SEARCHING_SORTING", "Searching & sorting"], ["LINKED_LISTS", "Linked lists"],
  ["STACKS_QUEUES", "Stacks & queues"], ["HASHING", "Hashing"], ["TREES", "Trees"], ["HEAPS", "Heaps"], ["GRAPHS", "Graphs"], ["DYNAMIC_PROGRAMMING", "Dynamic programming"], ["ADVANCED", "Advanced"],
];
const DIFF_STYLE: Record<string, string> = { EASY: "bg-emerald-50 text-[#176b54]", MEDIUM: "bg-amber-50 text-amber-800", HARD: "bg-red-50 text-red-700" };

function href(p: Record<string, string | number | undefined>) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(p)) if (v !== undefined && v !== "") q.set(k, String(v));
  const s = q.toString();
  return s ? `/practice?${s}` : "/practice";
}

export default async function PracticePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const raw = await searchParams;
  const parsed = problemListSchema.safeParse(raw);
  const filters = parsed.success ? parsed.data : problemListSchema.parse({});
  const user = await getSessionUser();
  const result = await listProblems(filters, user?.id ?? null);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Coding practice</h1>
          <p className="mt-1 text-sm text-slate-500">Original problems with public samples and hidden tests. Supported languages: Python and JavaScript.</p>
        </div>
        {user && <Link href="/practice/submissions" className="text-sm font-semibold text-[#176b54]">My submissions →</Link>}
      </header>

      <form action="/practice" method="get" role="search" className="flex flex-wrap gap-3">
        <input name="q" defaultValue={filters.q ?? ""} maxLength={80} placeholder="Search by title or tag" aria-label="Search problems" className="min-w-0 flex-1 rounded-xl border border-slate-300 p-3 text-sm" />
        <select name="difficulty" defaultValue={filters.difficulty ?? ""} aria-label="Difficulty" className="rounded-xl border border-slate-300 p-3 text-sm">
          <option value="">Any difficulty</option><option value="EASY">Easy</option><option value="MEDIUM">Medium</option><option value="HARD">Hard</option>
        </select>
        <select name="category" defaultValue={filters.category ?? ""} aria-label="Category" className="rounded-xl border border-slate-300 p-3 text-sm">
          <option value="">All categories</option>{CATEGORIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <button className="rounded-xl bg-[#176b54] px-5 py-3 text-sm font-semibold text-white">Filter</button>
      </form>

      {result.items.length === 0 ? (
        <p role="status" className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600">No problems match. Clear the filters, or run the seed script if the library is empty.</p>
      ) : (
        <>
          <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
            {result.items.map((p) => (
              <li key={p.slug} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div>
                  <Link href={`/practice/${p.slug}`} className="font-semibold hover:text-[#176b54]">{p.solved ? "✓ " : ""}{p.title}</Link>
                  <p className="mt-1 text-xs text-slate-500">{CATEGORIES.find(([v]) => v === p.category)?.[1] ?? p.category} · {p.tags.slice(0, 3).join(", ")}</p>
                </div>
                <span className={`rounded-lg px-2 py-1 text-xs font-semibold ${DIFF_STYLE[p.difficulty]}`}>{p.difficulty.charAt(0) + p.difficulty.slice(1).toLowerCase()}</span>
              </li>
            ))}
          </ul>
          {result.totalPages > 1 && (
            <nav aria-label="Pagination" className="flex items-center justify-between text-sm font-semibold text-[#176b54]">
              {result.page > 1 ? <Link href={href({ ...filters, page: result.page - 1 })}>← Previous</Link> : <span />}
              <span className="text-xs font-normal text-slate-500">Page {result.page} of {result.totalPages} · {result.total} problems</span>
              {result.page < result.totalPages ? <Link href={href({ ...filters, page: result.page + 1 })}>Next →</Link> : <span />}
            </nav>
          )}
        </>
      )}
    </div>
  );
}
