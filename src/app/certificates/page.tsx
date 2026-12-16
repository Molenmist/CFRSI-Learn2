import Link from "next/link";
import { pageUser } from "@/lib/page-auth";
import { prisma } from "@/lib/prisma";
import { listOwnCertificates } from "@/lib/certificates/service";
import { ActionButton } from "@/components/forms";

export const dynamic = "force-dynamic";

export default async function CertificatesPage() {
  const user = await pageUser();
  const [certs, enrollments, assessments] = await Promise.all([
    listOwnCertificates(user.id),
    prisma.enrollment.findMany({ where: { userId: user.id, status: "APPROVED" }, select: { course: { select: { id: true, slug: true, title: true, modules: { select: { lessons: { select: { id: true } } } } } } } }),
    prisma.quiz.findMany({ where: { kind: "ASSESSMENT", published: true, attempts: { some: { userId: user.id, passed: true, status: "SUBMITTED" } } }, select: { slug: true, title: true, topic: true } }),
  ]);
  const done = new Set((await prisma.lessonProgress.findMany({ where: { userId: user.id, completed: true }, select: { lessonId: true } })).map((l) => l.lessonId));
  const have = new Set(certs.filter((c) => c.kind === "COURSE").map((c) => c.courseId));
  const haveSkill = new Set(certs.filter((c) => c.kind === "SKILL").map((c) => c.skill));
  const ready = enrollments.map((e) => e.course).filter((c) => !have.has(c.id) && c.modules.flatMap((m) => m.lessons).length > 0 && c.modules.flatMap((m) => m.lessons).every((l) => done.has(l.id)));
  const skillReady = assessments.filter((a) => !haveSkill.has(a.topic));
  return (
    <div className="space-y-6">
      <header><h1 className="text-2xl font-bold">Certificates</h1><p className="text-sm text-slate-500">CFRSI Learn (Center for Future Ready Skilling and Innovation, Dr. Reddy’s Foundation) certificates are issued by this free learning platform. They are not an accredited qualification. Anyone can verify one by its ID at <Link href="/verify" className="font-semibold text-[#176b54]">/verify</Link>.</p></header>
      {(ready.length > 0 || skillReady.length > 0) && <section className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5"><h2 className="font-bold">Ready to claim</h2><ul className="mt-3 space-y-2">
        {ready.map((c) => <li key={c.id} className="flex items-center justify-between text-sm"><span>Course completed: {c.title}</span><ActionButton url="/api/certificates" body={{ kind: "COURSE", slug: c.slug }} label="Claim certificate" tone="primary" /></li>)}
        {skillReady.map((a) => <li key={a.slug} className="flex items-center justify-between text-sm"><span>Assessment passed: {a.title}</span><ActionButton url="/api/certificates" body={{ kind: "SKILL", slug: a.slug }} label="Claim skill certificate" tone="primary" /></li>)}</ul></section>}
      {certs.length === 0 ? <p role="status" className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600">No certificates yet. Finish every lesson of a course you are enrolled in, or pass an assessment.</p> : (
        <ul className="grid gap-4 md:grid-cols-2">{certs.map((c) => <li key={c.id} className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-xs font-bold tracking-widest text-[#176b54]">{c.kind} CERTIFICATE{c.status === "REVOKED" ? " · REVOKED" : ""}</p><p className="mt-1 font-bold">{c.title}</p><p className="text-xs text-slate-500">ID {c.publicId} · {c.issuedAt.toISOString().slice(0, 10)}</p>
          <div className="mt-3 flex gap-3 text-sm font-semibold text-[#176b54]"><Link href={`/verify/${c.publicId}`}>Verification page</Link>{c.status === "ISSUED" && <a href={`/api/certificates/${c.publicId}/pdf`}>Download PDF</a>}</div></li>)}</ul>)}
    </div>
  );
}
