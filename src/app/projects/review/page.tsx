import { pageUser } from "@/lib/page-auth";
import { can } from "@/lib/permissions";
import { redirect } from "next/navigation";
import { listForReview } from "@/lib/projects/service";
import { FormPost } from "@/components/forms";

export const dynamic = "force-dynamic";

export default async function ReviewPage() {
  const user = await pageUser();
  if (!can(user.role, "projects.review") && !can(user.role, "projects.manage")) redirect("/dashboard?forbidden=1");
  const items = await listForReview(user);
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Project reviews</h1>
      {items.length === 0 ? <p role="status" className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600">Nothing is waiting for review.</p> : items.map((s) => (
        <section key={s.id} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
          <p className="font-bold">{s.project} <span className="text-sm font-normal text-slate-500">from {s.learner} · {s.status.replace(/_/g, " ").toLowerCase()}</span></p>
          <p className="text-sm text-slate-600">{s.notes || "No notes."}</p><a href={`/api/projects/submissions/${s.id}/file`} className="text-sm font-semibold text-[#176b54]">Download {s.fileName} ({Math.round(s.fileSize / 1024)} KB)</a>
          <FormPost url={`/api/projects/submissions/${s.id}/review`} submitLabel="Send review" nest={s.rubric.length ? { prefix: "score:", into: "rubricScores" } : undefined}
            fields={[{ name: "status", label: "Decision", type: "select", defaultValue: "COMPLETED", options: [{ value: "COMPLETED", label: "Mark complete" }, { value: "CHANGES_REQUESTED", label: "Request changes" }] },
              { name: "feedback", label: "Feedback for the learner", type: "textarea", required: true, max: 4000 },
              ...s.rubric.map((r) => ({ name: `score:${r.name}`, label: `${r.name} (0 to ${r.maxPoints})`, type: "number" as const, defaultValue: "0" }))]} />
        </section>))}
    </div>
  );
}
