import Link from "next/link";
import { getSessionUser } from "@/lib/session";
import { listPosts } from "@/lib/community/service";
import { postListSchema } from "@/lib/validation/community";

export const dynamic = "force-dynamic";
const qs = (p: Record<string, string | number | undefined>) => { const q = new URLSearchParams(); for (const [k, v] of Object.entries(p)) if (v !== undefined && v !== "") q.set(k, String(v)); const s = q.toString(); return s ? `/community?${s}` : "/community"; };

export default async function CommunityPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const parsed = postListSchema.safeParse(await searchParams);
  const f = parsed.success ? parsed.data : postListSchema.parse({});
  const user = await getSessionUser();
  const r = await listPosts({ q: f.q, tag: f.tag, kind: f.kind, sort: f.sort, saved: !!f.saved, following: !!f.following, page: f.page }, user);
  const base = { q: f.q, tag: f.tag, kind: f.kind, sort: f.sort, saved: f.saved, following: f.following };
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-2xl font-bold">Community</h1><p className="mt-1 text-sm text-slate-500">Ask questions, share what you learned, and help others. Be kind: posts can be reported and reviewed by moderators.</p></div>
        <div className="flex gap-3 text-sm font-semibold text-[#176b54]"><Link href="/community/groups">Study groups</Link><Link href="/community/new" className="rounded-xl bg-[#176b54] px-4 py-2 text-white">New post</Link></div>
      </header>
      <form action="/community" role="search" className="flex flex-wrap gap-3">
        <input name="q" defaultValue={f.q ?? ""} maxLength={100} placeholder="Search posts" aria-label="Search posts" className="min-w-0 flex-1 rounded-xl border border-slate-300 p-3 text-sm" />
        <select name="kind" defaultValue={f.kind ?? ""} aria-label="Type" className="rounded-xl border border-slate-300 p-3 text-sm"><option value="">All posts</option><option value="QUESTION">Questions</option><option value="DISCUSSION">Discussions</option></select>
        <select name="sort" defaultValue={f.sort} aria-label="Sort" className="rounded-xl border border-slate-300 p-3 text-sm"><option value="new">Newest</option><option value="top">Top rated</option></select>
        <button className="rounded-xl bg-[#176b54] px-5 py-3 text-sm font-semibold text-white">Search</button>
      </form>
      {user && <nav className="flex gap-2 text-xs font-semibold" aria-label="Views">
        <Link href="/community" className="rounded-full border border-slate-300 px-3 py-1">All</Link>
        <Link href="/community?following=1" className={`rounded-full border px-3 py-1 ${f.following ? "border-[#176b54] bg-emerald-50 text-[#176b54]" : "border-slate-300"}`}>Following</Link>
        <Link href="/community?saved=1" className={`rounded-full border px-3 py-1 ${f.saved ? "border-[#176b54] bg-emerald-50 text-[#176b54]" : "border-slate-300"}`}>Saved</Link>
      </nav>}
      {f.tag && <p className="text-sm">Tag: <strong>#{f.tag}</strong> · <Link href={qs({ ...base, tag: undefined })} className="text-[#176b54]">clear</Link></p>}
      {r.items.length === 0 ? <p role="status" className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600">Nothing here yet. Be the first to post.</p> : (
        <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
          {r.items.map((p) => (
            <li key={p.id} className="flex gap-4 p-4">
              <div className="w-14 text-center text-xs text-slate-500"><div className="text-base font-bold text-slate-800">{p.score}</div>votes{p.kind === "QUESTION" && <div className={`mt-1 rounded px-1 ${p.acceptedReplyId ? "bg-emerald-100 text-[#176b54]" : ""}`}>{p.answerCount} ans</div>}</div>
              <div><Link href={`/community/${p.id}`} className="font-semibold hover:text-[#176b54]">{p.kind === "QUESTION" ? "Q: " : ""}{p.title}</Link>
                <p className="mt-1 text-xs text-slate-500">by {p.author} · {p.createdAt.toLocaleDateString("en-GB", { timeZone: "UTC" })} {p.tags.map((t) => <Link key={t} href={qs({ ...base, tag: t })} className="ml-1 rounded-full bg-slate-100 px-2 py-0.5 text-slate-700">#{t}</Link>)}</p></div>
            </li>
          ))}
        </ul>
      )}
      {r.totalPages > 1 && <nav aria-label="Pagination" className="flex items-center justify-between text-sm font-semibold text-[#176b54]">{f.page > 1 ? <Link href={qs({ ...base, page: f.page - 1 })}>← Newer</Link> : <span />}<span className="text-xs font-normal text-slate-500">Page {r.page} of {r.totalPages}</span>{f.page < r.totalPages ? <Link href={qs({ ...base, page: f.page + 1 })}>Older →</Link> : <span />}</nav>}
    </div>
  );
}
