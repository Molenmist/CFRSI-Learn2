import Link from "next/link";
import { showcase } from "@/lib/projects/service";

export const dynamic = "force-dynamic";

export default async function ShowcasePage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const page = Math.min(Math.max(1, Number.parseInt((await searchParams).page ?? "1", 10) || 1), 500);
  const r = await showcase(page);
  return (
    <div className="space-y-5">
      <header><Link href="/projects" className="text-xs font-bold text-[#176b54]">← Projects</Link><h1 className="mt-1 text-2xl font-bold">Showcase</h1><p className="text-sm text-slate-500">Completed projects that learners chose to share publicly.</p></header>
      {r.items.length === 0 ? <p role="status" className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600">Nothing has been shared yet.</p> : <ul className="grid gap-4 md:grid-cols-2">{r.items.map((i) => <li key={i.id} className="rounded-2xl border border-slate-200 bg-white p-5"><Link href={`/projects/${i.project.slug}`} className="font-bold hover:text-[#176b54]">{i.project.title}</Link><p className="text-xs text-slate-500">by {i.author} · {i.completedAt?.toISOString().slice(0, 10)}</p>{i.notes && <p className="mt-2 text-sm text-slate-600">{i.notes}</p>}<a href={`/api/projects/submissions/${i.id}/file`} className="mt-2 inline-block text-xs font-semibold text-[#176b54]">Download {i.fileName}</a></li>)}</ul>}
      {r.totalPages > 1 && <nav aria-label="Pagination" className="flex justify-between text-sm font-semibold text-[#176b54]">{page > 1 ? <Link href={`/projects/showcase?page=${page - 1}`}>← Newer</Link> : <span />}{page < r.totalPages ? <Link href={`/projects/showcase?page=${page + 1}`}>Older →</Link> : <span />}</nav>}
    </div>
  );
}
