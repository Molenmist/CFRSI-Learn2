import Link from "next/link";
import { pagePermission } from "@/lib/page-auth";
import { can } from "@/lib/permissions";
import { analytics } from "@/lib/admin/service";
import { FormPost } from "@/components/forms";

export const dynamic = "force-dynamic";

export default async function AdminHome() {
  const user = await pagePermission("admin.access");
  const stats = can(user.role, "analytics.view") ? await analytics() : null;
  const links: [string, string, boolean][] = [
    ["/admin/users", "Users and roles", can(user.role, "users.view")], ["/admin/moderation", "Moderation queue", can(user.role, "moderation.queue")],
    ["/admin/content", "Content", can(user.role, "content.manage")], ["/admin/certificates", "Certificates", can(user.role, "certificates.manage")],
    ["/admin/audit", "Audit log", can(user.role, "audit.view")], ["/admin/settings", "Platform settings", can(user.role, "settings.view")], ["/projects/review", "Project reviews", can(user.role, "projects.review")],
  ];
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Administration</h1><p className="text-sm text-slate-500">Signed in as {user.role.replace(/_/g, " ").toLowerCase()}. You only see what your role allows, and the server checks every action again.</p>
      <nav className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{links.filter((l) => l[2]).map(([h, l]) => <Link key={h} href={h} className="rounded-2xl border border-slate-200 bg-white p-4 font-semibold hover:border-[#176b54]">{l}</Link>)}</nav>
      {stats && <section aria-labelledby="an"><h2 id="an" className="mb-3 text-lg font-bold">Analytics</h2><dl className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">{Object.entries(stats).map(([k, v]) => <div key={k} className="rounded-2xl border border-slate-200 bg-white p-4"><dt className="text-xs text-slate-500">{k.replace(/([A-Z])/g, " $1").toLowerCase()}</dt><dd className="mt-1 text-2xl font-bold">{v}</dd></div>)}</dl></section>}
      {can(user.role, "announce.send") && <section className="max-w-xl rounded-2xl border border-slate-200 bg-white p-6"><h2 className="mb-3 text-lg font-bold">Send an announcement</h2><p className="mb-3 text-xs text-slate-500">Appears in every active account&apos;s notification center. No email is sent.</p><FormPost url="/api/admin/announce" submitLabel="Send to everyone" successMessage="Announcement sent." resetOnSuccess fields={[{ name: "title", label: "Title", type: "text", required: true, max: 120 }, { name: "body", label: "Message", type: "textarea", required: true, max: 500 }]} /></section>}
    </div>
  );
}
