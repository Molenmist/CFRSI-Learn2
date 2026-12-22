import { learnUrl } from "@/lib/learn-url";
import Link from "next/link";
import { pagePermission } from "@/lib/page-auth";
import { listOwnDocuments, uploadableCourses } from "@/lib/documents/service";
import { UploadDocumentForm } from "@/components/documents/upload-form";
import { DeleteDocumentButton } from "@/components/documents/review-buttons";
import { KIND_LABEL } from "@/lib/documents/rules";

export const dynamic = "force-dynamic";
const BADGE = { PENDING_REVIEW: "bg-amber-50 text-amber-800", APPROVED: "bg-emerald-50 text-emerald-800", REJECTED: "bg-red-50 text-red-800" } as const;
const LABEL = { PENDING_REVIEW: "Waiting for admin", APPROVED: "Visible to students", REJECTED: "Not approved" } as const;

export default async function MaterialsManagePage() {
  const me = await pagePermission("documents.upload");
  const [courses, docs] = await Promise.all([uploadableCourses(me), listOwnDocuments(me)]);
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Syllabus and materials</h1>
      <UploadDocumentForm courses={courses} />
      <section aria-labelledby="mine" className="space-y-3">
        <h2 id="mine" className="text-lg font-bold">Your documents</h2>
        {docs.length === 0 ? <p role="status" className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600">Nothing uploaded yet.</p> : (
          <ul className="space-y-3">{docs.map((d) => (
            <li key={d.id} className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div><a href={`${learnUrl()}/materials/${d.id}`}\1>{d.title}</a><p className="text-xs text-slate-500">{d.course.title} · {KIND_LABEL[d.kind]}</p></div>
                <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${BADGE[d.status]}`}>{LABEL[d.status]}</span>
              </div>
              {d.reviewNote && <p className="mt-2 text-xs text-slate-600">Admin note: {d.reviewNote}</p>}
              <p className="mt-2 text-xs text-slate-500">AI review: {d.aiStatus === "COMPLETED" ? "done (advisory, admin decides)" : d.aiStatus === "UNAVAILABLE" ? d.aiNote : "not run"}</p>
              <div className="mt-2"><DeleteDocumentButton id={d.id} /></div>
            </li>))}</ul>)}
      </section>
    </div>
  );
}
