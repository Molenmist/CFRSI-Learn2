import Link from "next/link";
import { pagePermission } from "@/lib/page-auth";
import { can, ROLES } from "@/lib/permissions";
import { listUsers } from "@/lib/admin/service";
import { ActionButton, SelectAction } from "@/components/forms";

export const dynamic = "force-dynamic";

export default async function AdminUsers({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const me = await pagePermission("users.view");
  const sp = await searchParams;
  const page = Math.min(Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1), 1000);
  const r = await listUsers(sp.q?.slice(0, 80), page);
  return (
    <div className="space-y-5">
      <Link href="/admin" className="text-xs font-bold text-[#176b54]">← Administration</Link><h1 className="text-2xl font-bold">Users ({r.total})</h1>
      <form action="/admin/users" role="search" className="flex gap-3"><input name="q" defaultValue={sp.q ?? ""} placeholder="Email, username or name" aria-label="Search users" className="flex-1 rounded-xl border border-slate-300 p-3 text-sm" /><button className="rounded-xl bg-[#176b54] px-5 text-sm font-semibold text-white">Search</button></form>
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white"><table className="w-full text-left text-sm"><thead className="bg-slate-50 text-xs text-slate-500"><tr><th className="p-3">User</th><th className="p-3">Role</th><th className="p-3">Status</th><th className="p-3">Actions</th></tr></thead><tbody>
        {r.items.map((u) => <tr key={u.id} className="border-t border-slate-100"><td className="p-3"><p className="font-semibold">{u.username ?? u.name ?? "—"}</p><p className="text-xs text-slate-500">{u.email}</p></td><td className="p-3">{u.role.toLowerCase().replace(/_/g, " ")}</td><td className="p-3 text-xs">{u.suspendedAt ? <span className="text-red-700">suspended</span> : u.emailVerifiedAt ? "active" : "unverified"}</td>
          <td className="space-y-2 p-3">{u.id === me.id ? <span className="text-xs text-slate-400">you</span> : <>
            {can(me.role, "users.role") && <SelectAction url={`/api/admin/users/${u.id}`} method="PATCH" field="role" label="Set role" initial={u.role} options={ROLES.map((x) => ({ value: x, label: x.toLowerCase().replace(/_/g, " ") }))} confirm="Change this user's role?" />}
            {can(me.role, "users.suspend") && <div><ActionButton url={`/api/admin/users/${u.id}`} method="PATCH" body={{ suspended: !u.suspendedAt }} label={u.suspendedAt ? "Restore account" : "Suspend account"} tone={u.suspendedAt ? "plain" : "danger"} confirm={u.suspendedAt ? undefined : "Suspend this account? They lose access immediately."} /></div>}</>}</td></tr>)}
      </tbody></table></div>
      {r.totalPages > 1 && <nav aria-label="Pagination" className="flex justify-between text-sm font-semibold text-[#176b54]">{page > 1 ? <Link href={`/admin/users?page=${page - 1}${sp.q ? `&q=${encodeURIComponent(sp.q)}` : ""}`}>← Previous</Link> : <span />}{page < r.totalPages ? <Link href={`/admin/users?page=${page + 1}${sp.q ? `&q=${encodeURIComponent(sp.q)}` : ""}`}>Next →</Link> : <span />}</nav>}
    </div>
  );
}
