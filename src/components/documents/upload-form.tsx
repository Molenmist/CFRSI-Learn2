"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

const input = "mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-emerald-600 focus:outline-none";

export function UploadDocumentForm({ courses }: { courses: { slug: string; title: string }[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null); setOk(null);
    const form = e.currentTarget;
    setPending(true);
    const res = await fetch("/api/documents", { method: "POST", body: new FormData(form) });
    setPending(false);
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      return setError(body?.error?.message ?? "Could not upload. Please try again.");
    }
    form.reset();
    setOk("Uploaded. It is now waiting for AI review and admin approval.");
    router.refresh();
  }

  if (courses.length === 0) return <p role="status" className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600">You do not own a course yet, so there is nothing to attach documents to. Ask an admin to assign a course to you.</p>;

  return (
    <form onSubmit={onSubmit} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
      <h2 className="text-lg font-bold">Add a syllabus or study material</h2>
      <div className="grid gap-4 md:grid-cols-2">
        <div><label htmlFor="courseSlug" className="block text-sm font-semibold">Course</label>
          <select id="courseSlug" name="courseSlug" required className={input}>{courses.map((c) => <option key={c.slug} value={c.slug}>{c.title}</option>)}</select></div>
        <div><label htmlFor="kind" className="block text-sm font-semibold">Type</label>
          <select id="kind" name="kind" required className={input}><option value="SYLLABUS">Syllabus</option><option value="NOTES">Notes</option><option value="ASSIGNMENT">Assignment</option><option value="OTHER">Other</option></select></div>
      </div>
      <div><label htmlFor="title" className="block text-sm font-semibold">Title</label><input id="title" name="title" required minLength={3} maxLength={120} className={input} /></div>
      <div><label htmlFor="text" className="block text-sm font-semibold">Text (Markdown)</label><textarea id="text" name="text" rows={8} maxLength={60000} className={input} placeholder="Write or paste the content here, or attach a file below." /></div>
      <div><label htmlFor="file" className="block text-sm font-semibold">File (optional, up to 5 MB: pdf, txt, md, zip, png, jpg)</label><input id="file" name="file" type="file" accept=".pdf,.txt,.md,.zip,.png,.jpg,.jpeg,.json" className="mt-1 block text-sm" /></div>
      <p className="text-xs text-slate-500">An AI reviews text content first (if AI is configured), then an admin decides. Students see it only after approval.</p>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {ok && <p role="status" className="text-sm text-emerald-700">{ok}</p>}
      <button type="submit" disabled={pending} className="rounded-xl bg-[#176b54] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{pending ? "Uploading and reviewing..." : "Upload"}</button>
    </form>
  );
}
