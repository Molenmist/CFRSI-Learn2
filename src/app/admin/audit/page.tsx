import Link from "next/link";
import { pagePermission } from "@/lib/page-auth";
import { listAudit } from "@/lib/admin/service";

export const dynamic = "force-dynamic";

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ action?: string; page?: string }> }) {
  await pagePermission("audit.view");
  const sp = await searchParams;
  const page = Math.min(Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1), 1000);
  const r = await listAudit(page, sp.action?.slice(0, 40));
  return (
    <div className="space-y-5">
      <Link href="/admin" className="text-xs font-bold text-[#176b54]">← Administration</Link><h1 className="text-2xl font-bold">Audit log</h1>
      <form action="/admin/audit" className="flex gap-3"><input name="action" defaultValue={sp.action ?? ""} placeholder="Filter by action, e.g. user. or content." aria-label="Action prefix" className="flex-1 rounded-xl border border-slate-300 p-3 text-sm" /><button className="rounded-xl bg-[#176b54] px-5 text-sm font-semibold text-white">Filter</button></form>
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white"><table className="w-full text-left text-xs"><thead className="bg-slate-50 text-slate-500"><tr><th className="p-3">When (UTC)</th><th className="p-3">Who</th><th className="p-3">Action</th><th className="p-3">Target</th><th className="p-3">Summary</th></tr></thead><tbody>
        {r.items.map((a) => <tr key={a.id} className="border-t border-slate-100"><td className="p-3 whitespace-nowrap">{a.at.toISOString().slice(0, 19).replace("T", " ")}</td><td className="p-3">{a.actor}</td><td className="p-3 font-mono">{a.action}</td><td className="p-3">{a.targetType}{a.targetId ? `:${a.targetId.slice(0, 8)}` : ""}</td><td className="p-3">{a.summary}</td></tr>)}
        {r.items.length === 0 && <tr><td colSpan={5} className="p-6 text-center text-slate-500">No entries.</td></tr>}</tbody></table></div>
      {r.totalPages > 1 && <nav className="flex justify-between text-sm font-semibold text-[#176b54]">{page > 1 ? <Link href={`/admin/audit?page=${page - 1}`}>← Newer</Link> : <span />}{page < r.totalPages ? <Link href={`/admin/audit?page=${page + 1}`}>Older →</Link> : <span />}</nav>}
    </div>
  );
}
