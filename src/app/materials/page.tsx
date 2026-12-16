import Link from "next/link";
import { pageUser } from "@/lib/page-auth";
import { listMaterialsFor } from "@/lib/documents/service";
import { KIND_LABEL } from "@/lib/documents/rules";

export const dynamic = "force-dynamic";

export default async function MaterialsPage() {
  const me = await pageUser();
  const docs = await listMaterialsFor(me);
  const byCourse = new Map<string, { title: string; items: typeof docs }>();
  for (const d of docs) {
    const g = byCourse.get(d.course.slug) ?? { title: d.course.title, items: [] };
    g.items.push(d);
    byCourse.set(d.course.slug, g);
  }
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold">Syllabus and study materials</h1>
        <p className="mt-1 text-sm text-slate-500">Reviewed and approved by your teachers and admins. Syllabi are open to everyone; notes and assignments open once you are enrolled.</p>
      </header>
      {docs.length === 0 ? <p role="status" className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600">Nothing has been published yet. <Link href="/learn" className="font-semibold text-[#176b54]">Browse courses</Link>.</p> : (
        [...byCourse.entries()].map(([slug, g]) => (
          <section key={slug} className="space-y-2">
            <h2 className="text-lg font-bold"><Link href={`/learn/${slug}`} className="hover:text-[#176b54]">{g.title}</Link></h2>
            <ul className="grid gap-3 md:grid-cols-2">{g.items.map((d) => (
              <li key={d.id} className="rounded-2xl border border-slate-200 bg-white p-4">
                <Link href={`/materials/${d.id}`} className="font-semibold hover:text-[#176b54]">{d.title}</Link>
                <p className="mt-1 text-xs text-slate-500">{KIND_LABEL[d.kind]}{d.fileName ? ` · ${d.fileName}` : ""}</p>
              </li>))}</ul>
          </section>)))}
    </div>
  );
}
