import Link from "next/link";
import { getSessionUser } from "@/lib/session";
import { listProjects } from "@/lib/projects/service";

export const dynamic = "force-dynamic";
const LABEL: Record<string, string> = { SUBMITTED: "Submitted, awaiting review", CHANGES_REQUESTED: "Changes requested", COMPLETED: "Complete ✓" };

export default async function ProjectsPage() {
  const user = await getSessionUser();
  const projects = await listProjects(user?.id ?? null);
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-2xl font-bold">Projects</h1><p className="mt-1 text-sm text-slate-500">Build something real, upload it, and get written feedback against a rubric.</p></div><Link href="/projects/showcase" className="text-sm font-semibold text-[#176b54]">Showcase →</Link></header>
      {projects.length === 0 ? <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600">No projects are published yet.</p> : (
        <ul className="grid gap-4 md:grid-cols-2">{projects.map((p) => <li key={p.slug} className="rounded-2xl border border-slate-200 bg-white p-5"><Link href={`/projects/${p.slug}`} className="text-lg font-bold hover:text-[#176b54]">{p.title}</Link><p className="mt-2 text-sm text-slate-600">{p.summary}</p>{p.myStatus && <p className="mt-3 text-xs font-semibold text-[#176b54]">{LABEL[p.myStatus]}</p>}</li>)}</ul>)}
    </div>
  );
}
