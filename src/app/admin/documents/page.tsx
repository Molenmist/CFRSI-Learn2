import Link from "next/link";
import { pagePermission } from "@/lib/page-auth";
import { listPendingDocuments } from "@/lib/documents/service";
import { DocumentReviewButtons } from "@/components/documents/review-buttons";
import { KIND_LABEL } from "@/lib/documents/rules";

export const dynamic = "force-dynamic";

export default async function DocumentApprovalsPage() {
  const me = await pagePermission("documents.review");
  const docs = await listPendingDocuments(me);
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold">Document approvals</h1>
        <p className="mt-1 text-sm text-slate-500">{docs.length} waiting. The AI review is advice for you; nothing is published until you approve it.</p>
      </header>
      {docs.length === 0 ? <p role="status" className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600">No documents are waiting.</p> : (
        <ul className="space-y-4">{docs.map((d) => (
          <li key={d.id} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
            <div><Link href={`/materials/${d.id}`} className="text-lg font-semibold hover:text-[#176b54]">{d.title}</Link>
              <p className="text-xs text-slate-500">{d.course.title} · {KIND_LABEL[d.kind]} · from {d.uploadedBy?.name ?? "a teacher"}{d.fileName ? ` · file: ${d.fileName}` : ""}</p></div>
            <div className="rounded-xl bg-slate-50 p-3 text-sm">
              <p className="mb-1 text-xs font-bold tracking-widest text-slate-500">AI REVIEW (ADVISORY)</p>
              {d.aiStatus === "COMPLETED" ? <p className="whitespace-pre-wrap">{d.aiReview}</p> : <p className="text-slate-600">{d.aiNote ?? "Not run."}</p>}
              {d.aiStatus === "COMPLETED" && d.aiNote && <p className="mt-2 text-xs text-slate-500">{d.aiNote}</p>}
            </div>
            <DocumentReviewButtons id={d.id} />
          </li>))}</ul>)}
    </div>
  );
}
