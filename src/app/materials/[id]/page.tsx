import Link from "next/link";
import { notFound } from "next/navigation";
import ReactMarkdown from "react-markdown";
import { getSessionUser } from "@/lib/session";
import { getDocumentFor } from "@/lib/documents/service";
import { ServiceError } from "@/lib/service-error";
import { KIND_LABEL } from "@/lib/documents/rules";

export const dynamic = "force-dynamic";

export default async function MaterialPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const viewer = await getSessionUser();
  if (!viewer) return <p className="rounded-2xl border border-slate-200 bg-white p-6 text-sm">Please <Link href="/login" className="font-semibold text-[#176b54]">log in</Link> to read course materials.</p>;
  let doc;
  try {
    doc = await getDocumentFor(viewer, id);
  } catch (e) {
    if (e instanceof ServiceError && e.status === 404) notFound();
    throw e;
  }
  return (
    <article className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 md:p-9">
      <Link href="/materials" className="text-xs font-bold text-[#176b54]">← All materials</Link>
      <header>
        <p className="text-xs font-bold tracking-widest text-[#176b54]">{KIND_LABEL[doc.kind].toUpperCase()} · {doc.course.title.toUpperCase()}</p>
        <h1 className="mt-2 text-2xl font-bold">{doc.title}</h1>
        {doc.status !== "APPROVED" && <p role="status" className="mt-2 text-sm font-semibold text-amber-700">Not published yet. Only you and the admins can see this.</p>}
      </header>
      {doc.bodyText && <div className="prose prose-slate max-w-none"><ReactMarkdown>{doc.bodyText}</ReactMarkdown></div>}
      {doc.fileName && <p><a href={`/api/documents/${doc.id}/file`} className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-[#176b54]">Download {doc.fileName}</a></p>}
    </article>
  );
}
