import Link from "next/link";
import { notFound } from "next/navigation";
import { ENTITIES, getEntity, listEntity, type Entity } from "@/lib/admin/content";
import { ENTITY_LABEL, TEMPLATES } from "@/lib/admin/templates";
import { ContentEditor } from "@/components/content-editor";
import { ServiceError } from "@/lib/service-error";
import type { SessionUser } from "@/lib/session";
import { can } from "@/lib/permissions";

const asEntity = (e: string): Entity => ((ENTITIES as readonly string[]).includes(e) ? (e as Entity) : notFound());

export function ContentIndexView({ base, viewer }: { base: string; viewer: SessionUser }) {
  const all = can(viewer.role, "content.manage");
  const allowed = ENTITIES.filter((e) => all || ["course", "lesson", "quiz", "project"].includes(e));
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Content</h1>
      <p className="text-sm text-slate-500">{all ? "Create and edit any content." : "You can create and edit your own courses, lessons, quizzes and projects."} Items are edited as JSON; the server checks every field and explains what is wrong.</p>
      <ul className="grid gap-3 sm:grid-cols-2">{allowed.map((e) => <li key={e}><Link href={`${base}/${e}`} className="block rounded-2xl border border-slate-200 bg-white p-4 font-semibold hover:border-[#176b54]">{ENTITY_LABEL[e]}</Link></li>)}</ul>
    </div>
  );
}

export async function ContentListView({ base, entity, viewer, page }: { base: string; entity: string; viewer: SessionUser; page: number }) {
  const e = asEntity(entity);
  const r = await listEntity(e, viewer, page).catch((x) => { if (x instanceof ServiceError && x.status === 403) notFound(); throw x; });
  return (
    <div className="space-y-5">
      <Link href={base} className="text-xs font-bold text-[#176b54]">← Content</Link>
      <header className="flex items-center justify-between"><h1 className="text-2xl font-bold">{ENTITY_LABEL[e]} ({r.total})</h1><Link href={`${base}/${e}/new`} className="rounded-xl bg-[#176b54] px-4 py-2 text-sm font-semibold text-white">New</Link></header>
      {r.items.length === 0 ? <p role="status" className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600">Nothing here yet.</p> : <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">{r.items.map((i) => <li key={i.id} className="p-4"><Link href={`${base}/${e}/${i.id}`} className="font-semibold hover:text-[#176b54]">{i.label}</Link><p className="text-xs text-slate-500">{i.sub}</p></li>)}</ul>}
      {r.totalPages > 1 && <nav className="flex justify-between text-sm font-semibold text-[#176b54]">{page > 1 ? <Link href={`${base}/${e}?page=${page - 1}`}>← Previous</Link> : <span />}{page < r.totalPages ? <Link href={`${base}/${e}?page=${page + 1}`}>Next →</Link> : <span />}</nav>}
    </div>
  );
}

export async function ContentEditView({ base, entity, id, viewer }: { base: string; entity: string; id: string | null; viewer: SessionUser }) {
  const e = asEntity(entity);
  let initial: unknown = TEMPLATES[e];
  if (id) {
    try { initial = await getEntity(e, viewer, id); } catch (x) { if (x instanceof ServiceError && (x.status === 404 || x.status === 403)) notFound(); throw x; }
  }
  return (
    <div className="space-y-4">
      <Link href={`${base}/${e}`} className="text-xs font-bold text-[#176b54]">← {ENTITY_LABEL[e]}</Link>
      <h1 className="text-2xl font-bold">{id ? "Edit" : "New"} {e}</h1>
      <ContentEditor entity={e} id={id} initial={JSON.stringify(initial, null, 2)} backTo={`${base}/${e}`} />
    </div>
  );
}
