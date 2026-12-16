import Link from "next/link";
import { notFound } from "next/navigation";
import { getSessionUser } from "@/lib/session";
import { getGroup, listPosts } from "@/lib/community/service";
import { ServiceError } from "@/lib/service-error";
import { ActionButton, FormPost } from "@/components/forms";

export const dynamic = "force-dynamic";

export default async function GroupPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser();
  let g;
  try { g = await getGroup(id, user); } catch (e) { if (e instanceof ServiceError && e.status === 404) notFound(); throw e; }
  const posts = g.isMember ? await listPosts({ groupId: id, sort: "new", page: 1 }, user) : null;
  return (
    <div className="space-y-6">
      <Link href="/community/groups" className="text-xs font-bold text-[#176b54]">← Study groups</Link>
      <header className="rounded-2xl border border-slate-200 bg-white p-6">
        <h1 className="text-2xl font-bold">{g.name}</h1><p className="text-xs text-slate-500">{g.visibility.toLowerCase()} group · {g.memberCount} members</p><p className="mt-2 text-sm text-slate-700">{g.description}</p>
        <div className="mt-4 flex flex-wrap gap-3">
          {user && !g.isMember && g.visibility === "PUBLIC" && <ActionButton url={`/api/community/groups/${id}/members`} body={{}} label="Join group" tone="primary" />}
          {g.isMember && !g.isOwner && <ActionButton url={`/api/community/groups/${id}/members`} method="DELETE" label="Leave group" confirm="Leave this group?" />}
          {g.isMember && <Link href={`/community/new?group=${id}`} className="rounded-lg bg-[#176b54] px-3 py-1.5 text-xs font-semibold text-white">New group post</Link>}
          {!user && <Link href="/login" className="text-sm font-semibold text-[#176b54]">Log in to join</Link>}
        </div>
      </header>
      {g.isMember ? (
        <>
          <section><h2 className="mb-2 text-lg font-bold">Members</h2><p className="text-sm text-slate-600">{g.members.map((m) => m.name + (m.role === "OWNER" ? " (owner)" : "")).join(", ")}</p>
            {g.isOwner && <div className="mt-3 max-w-sm"><FormPost url={`/api/community/groups/${id}/members`} fields={[{ name: "username", label: "Add a member by username", type: "text", required: true }]} submitLabel="Add member" resetOnSuccess /></div>}</section>
          <section><h2 className="mb-2 text-lg font-bold">Discussions</h2>
            {posts && posts.items.length > 0 ? <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">{posts.items.map((p) => <li key={p.id} className="p-4"><Link href={`/community/${p.id}`} className="font-semibold hover:text-[#176b54]">{p.title}</Link><p className="text-xs text-slate-500">by {p.author}</p></li>)}</ul> : <p className="text-sm text-slate-500">No posts yet.</p>}</section>
        </>
      ) : <p role="status" className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600">Discussions and the member list are visible to members only.</p>}
    </div>
  );
}
