import Link from "next/link";
import { getSessionUser } from "@/lib/session";
import { listGroups } from "@/lib/community/service";
import { FormPost } from "@/components/forms";

export const dynamic = "force-dynamic";

export default async function GroupsPage() {
  const user = await getSessionUser();
  const groups = await listGroups(user);
  return (
    <div className="space-y-6">
      <header><Link href="/community" className="text-xs font-bold text-[#176b54]">← Community</Link><h1 className="mt-1 text-2xl font-bold">Study groups</h1><p className="text-sm text-slate-500">Group discussions are visible to members only. Public groups can be joined by anyone; private groups are invite-only and hidden from non-members.</p></header>
      <ul className="grid gap-4 md:grid-cols-2">{groups.map((g) => (
        <li key={g.id} className="rounded-2xl border border-slate-200 bg-white p-5"><Link href={`/community/groups/${g.id}`} className="font-bold hover:text-[#176b54]">{g.name}</Link><span className="ml-2 text-xs text-slate-500">{g.visibility.toLowerCase()} · {g.members} members{g.isMember ? " · you are in" : ""}</span><p className="mt-2 text-sm text-slate-600">{g.description}</p></li>))}
        {groups.length === 0 && <li className="text-sm text-slate-500">No groups yet.</li>}</ul>
      {user ? <section className="max-w-xl rounded-2xl border border-slate-200 bg-white p-6"><h2 className="mb-3 text-lg font-bold">Create a group</h2>
        <FormPost url="/api/community/groups" redirectTo="/community/groups/{id}" submitLabel="Create group" fields={[{ name: "name", label: "Name", type: "text", required: true, max: 60 }, { name: "description", label: "What is it for?", type: "textarea", required: true, max: 500 }, { name: "visibility", label: "Visibility", type: "select", defaultValue: "PUBLIC", options: [{ value: "PUBLIC", label: "Public (anyone can join)" }, { value: "PRIVATE", label: "Private (invite only)" }] }]} /></section>
        : <p className="text-sm"><Link href="/login" className="font-semibold text-[#176b54]">Log in</Link> to create or join groups.</p>}
    </div>
  );
}
