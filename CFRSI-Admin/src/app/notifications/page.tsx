import { isAdminPath, learnUrl } from "@/lib/learn-url";
import Link from "next/link";
import { pageUser } from "@/lib/page-auth";
import { listNotifications } from "@/lib/notifications";
import { ActionButton } from "@/components/forms";

export const dynamic = "force-dynamic";

export default async function NotificationsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const user = await pageUser();
  const page = Math.min(Math.max(1, Number.parseInt((await searchParams).page ?? "1", 10) || 1), 500);
  const r = await listNotifications(user.id, page);
  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-bold">Notifications {r.unread > 0 && <span className="ml-2 rounded-full bg-brand px-2 py-0.5 text-xs text-white">{r.unread} new</span>}</h1>{r.unread > 0 && <ActionButton url="/api/notifications" body={{}} label="Mark all read" />}</header>
      {r.items.length === 0 ? <p role="status" className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600">You are all caught up.</p> : (
        <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">{r.items.map((n) => (
          <li key={n.id} className={`flex items-start justify-between gap-3 p-4 ${n.readAt ? "" : "bg-emerald-50/50"}`}>
            <div><p className="text-sm font-semibold">{n.href ? {isAdminPath(n.href) ? <Link href={n.href} className="hover:text-brand">{n.title}</Link> : <a href={`${learnUrl()}${n.href}`} className="hover:text-brand">{n.title}</a>} : n.title}</p><p className="text-sm text-slate-600">{n.body}</p><p className="mt-1 text-xs text-slate-400">{n.type.toLowerCase()} · {n.createdAt.toLocaleString("en-GB", { timeZone: "UTC" })} UTC</p></div>
            {!n.readAt && <ActionButton url="/api/notifications" body={{ id: n.id }} label="Mark read" />}
          </li>))}</ul>)}
      {r.totalPages > 1 && <nav aria-label="Pagination" className="flex justify-between text-sm font-semibold text-brand">{page > 1 ? <Link href={`/notifications?page=${page - 1}`}>← Newer</Link> : <span />}{page < r.totalPages ? <Link href={`/notifications?page=${page + 1}`}>Older →</Link> : <span />}</nav>}
    </div>
  );
}
