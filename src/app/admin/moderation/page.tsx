import Link from "next/link";
import { pagePermission } from "@/lib/page-auth";
import { can } from "@/lib/permissions";
import { listReports } from "@/lib/community/service";
import { SelectAction } from "@/components/forms";

export const dynamic = "force-dynamic";
const ACTIONS = [{ value: "HIDE", label: "Hide" }, { value: "REMOVE", label: "Remove" }, { value: "WARN", label: "Warn author" }, { value: "RESTORE", label: "Restore" }, { value: "DISMISS", label: "Dismiss report" }];

export default async function ModerationPage({ searchParams }: { searchParams: Promise<{ status?: string; page?: string }> }) {
  const me = await pagePermission("moderation.queue");
  const sp = await searchParams;
  const status = sp.status === "ACTIONED" || sp.status === "DISMISSED" ? sp.status : "OPEN";
  const page = Math.min(Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1), 1000);
  const r = await listReports(status, page);
  return (
    <div className="space-y-5">
      <Link href="/admin" className="text-xs font-bold text-[#176b54]">← Administration</Link><h1 className="text-2xl font-bold">Moderation queue</h1>
      <nav className="flex gap-2 text-xs font-semibold">{["OPEN", "ACTIONED", "DISMISSED"].map((s) => <Link key={s} href={`/admin/moderation?status=${s}`} className={`rounded-full border px-3 py-1 ${status === s ? "border-[#176b54] bg-emerald-50 text-[#176b54]" : "border-slate-300"}`}>{s.toLowerCase()}</Link>)}</nav>
      {r.items.length === 0 ? <p role="status" className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600">No {status.toLowerCase()} reports.</p> : r.items.map((i) => (
        <article key={i.id} className="space-y-2 rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs text-slate-500">{i.targetType.toLowerCase()} · reported by {i.reporter} for <strong>{i.reason.toLowerCase()}</strong>{i.contentStatus && ` · currently ${i.contentStatus.toLowerCase()}`}</p>
          <p className="text-sm">{i.excerpt}</p>{i.details && <p className="text-xs text-slate-600">Reporter note: {i.details}</p>}{i.href && <Link href={i.href} className="text-xs font-semibold text-[#176b54]">Open in context</Link>}
          {status === "OPEN" && can(me.role, "moderation.act") ? <SelectAction url={`/api/admin/reports/${i.id}`} field="action" options={ACTIONS} label="Apply" withNote confirm="Apply this moderation action?" /> : <p className="text-xs text-slate-500">{i.action ? `Action: ${i.action.toLowerCase()}` : "Dismissed"}{i.note ? ` · ${i.note}` : ""}</p>}
        </article>))}
      {r.totalPages > 1 && <nav className="flex justify-between text-sm font-semibold text-[#176b54]">{page > 1 ? <Link href={`/admin/moderation?status=${status}&page=${page - 1}`}>← Previous</Link> : <span />}{page < r.totalPages ? <Link href={`/admin/moderation?status=${status}&page=${page + 1}`}>Next →</Link> : <span />}</nav>}
    </div>
  );
}
