import Link from "next/link";
import { notFound } from "next/navigation";
import ReactMarkdown from "react-markdown";
import { getSessionUser } from "@/lib/session";
import { getProject } from "@/lib/projects/service";
import { FormPost } from "@/components/forms";

export const dynamic = "force-dynamic";

export default async function ProjectPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const user = await getSessionUser();
  const p = await getProject(slug, user?.id ?? null);
  if (!p) notFound();
  return (
    <div className="space-y-6">
      <Link href="/projects" className="text-xs font-bold text-[#176b54]">← Projects</Link>
      <header className="rounded-2xl border border-slate-200 bg-white p-6"><h1 className="text-2xl font-bold">{p.title}</h1><p className="mt-2 text-sm text-slate-600">{p.summary}</p></header>
      <section className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6"><h2 className="text-lg font-bold">Requirements</h2><div className="prose prose-slate max-w-none text-sm"><ReactMarkdown>{p.requirements}</ReactMarkdown></div>
          {p.objectives.length > 0 && <><h3 className="font-bold">Objectives</h3><ul className="list-disc pl-5 text-sm">{p.objectives.map((o) => <li key={o}>{o}</li>)}</ul></>}
          {p.milestones.length > 0 && <><h3 className="font-bold">Milestones</h3><ol className="list-decimal space-y-1 pl-5 text-sm">{p.milestones.map((m) => <li key={m.title}><strong>{m.title}</strong>: {m.description}</li>)}</ol></>}</div>
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
          {p.criteria.length > 0 && <><h3 className="font-bold">Validation criteria (check these before you submit)</h3><ul className="space-y-1 text-sm">{p.criteria.map((c) => <li key={c.text}>☐ {c.text}</li>)}</ul></>}
          {p.rubric.length > 0 && <><h3 className="font-bold">Rubric</h3><table className="w-full text-left text-sm"><tbody>{p.rubric.map((r) => <tr key={r.name} className="border-t border-slate-100"><td className="py-1 font-semibold">{r.name}</td><td className="text-xs text-slate-600">{r.description}</td><td className="text-right">{r.maxPoints} pts</td></tr>)}</tbody></table></>}
          {p.starterFiles.length > 0 && <><h3 className="font-bold">Starter files</h3>{p.starterFiles.map((f) => <details key={f.name} className="rounded-lg border border-slate-200 p-2"><summary className="cursor-pointer font-mono text-xs">{f.name}</summary><pre className="mt-2 overflow-x-auto rounded bg-slate-900 p-3 text-xs text-slate-100">{f.content}</pre></details>)}</>}
        </div>
      </section>
      <section aria-labelledby="sub" className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6">
        <h2 id="sub" className="text-lg font-bold">Your submission</h2>
        {p.mine && <div className="rounded-xl bg-slate-50 p-4 text-sm"><p>Status: <strong>{p.mine.status.replace(/_/g, " ").toLowerCase()}</strong> · file {p.mine.fileName} · <a href={`/api/projects/submissions/${p.mine.id}/file`} className="font-semibold text-[#176b54]">download</a></p>
          {p.mine.feedback && <div className="mt-2"><p className="font-semibold">Reviewer feedback</p><p className="whitespace-pre-wrap text-slate-700">{p.mine.feedback}</p></div>}
          {p.mine.rubricScores && typeof p.mine.rubricScores === "object" && <p className="mt-2 text-xs text-slate-600">Scores: {Object.entries(p.mine.rubricScores as Record<string, number>).map(([k, v]) => `${k} ${v}`).join(", ")}</p>}</div>}
        {!user ? <p className="text-sm"><Link href="/login" className="font-semibold text-[#176b54]">Log in</Link> to submit.</p>
          : p.mine?.status === "COMPLETED" ? <p className="text-sm font-semibold text-[#176b54]">✓ This project is complete.</p>
          : <FormPost url={`/api/projects/${p.slug}/submit`} submitLabel={p.mine ? "Replace submission" : "Submit project"} successMessage="Submitted for review."
              fields={[{ name: "file", label: "File (zip, pdf, png, jpg, txt, md, js, py, css or json; up to 5 MB)", type: "file" }, { name: "notes", label: "Notes for the reviewer", type: "textarea", max: 2000 }, { name: "isPublic", label: "Show in the public showcase once complete", type: "checkbox" }]} />}
      </section>
    </div>
  );
}
