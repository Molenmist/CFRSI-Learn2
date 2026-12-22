import Link from "next/link";
import Image from "next/image";
import { ArrowRight, BookOpen, Code2, BrainCircuit, ChevronRight, GraduationCap, Users, ShieldCheck, Library, Sparkles, ClipboardCheck } from "lucide-react";
import { SectionHeading } from "@/components/ui";
import { prisma } from "@/lib/prisma";
import { getSiteStats } from "@/lib/site-stats";
import { listProblems } from "@/lib/problems";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [stats, courses, problems] = await Promise.all([
    getSiteStats(),
    prisma.course.findMany({ where: { published: true }, orderBy: { createdAt: "asc" }, take: 6, select: { slug: true, title: true, category: true, level: true, description: true, owner: { select: { name: true } }, _count: { select: { enrollments: { where: { status: "APPROVED" } } } } } }),
    listProblems({ page: 1, pageSize: 4 }, null),
  ]);
  const cards = [
    { label: "Students enrolled", value: stats.enrolledStudents, sub: `${stats.students} student accounts`, icon: GraduationCap, tone: "text-emerald-700 bg-emerald-50" },
    { label: "Teachers", value: stats.teachers, sub: "Approve enrollments and upload materials", icon: Users, tone: "text-blue-700 bg-blue-50" },
    { label: "Admins", value: stats.admins, sub: "Approve documents and manage the site", icon: ShieldCheck, tone: "text-violet-700 bg-violet-50" },
    { label: "Courses", value: stats.courses, sub: "All free", icon: Library, tone: "text-amber-700 bg-amber-50" },
  ];
  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-3xl bg-navy p-7 text-white md:p-10">
        <div className="relative grid items-center gap-8 md:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="max-w-2xl">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs text-brand-100"><Sparkles size={13} /> CENTRE FOR FUTURE READY SKILLING AND INNOVATION · DR. REDDY’S FOUNDATION</div>
          <h1 className="text-3xl font-bold leading-tight tracking-tight md:text-4xl">Build skills that <span className="text-cfrsi-peach">build the future.</span></h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-white/75 md:text-base">CFRSI Learn is free for every learner. Apply to a course, get approved by your teacher, follow the syllabus, practice real problems and earn a certificate.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/learn" className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-bold text-navy hover:bg-brand-50">Explore courses <ArrowRight size={16} /></Link>
            <Link href="/materials" className="rounded-xl border border-white/20 px-4 py-3 text-sm font-semibold text-white hover:bg-white/10">Syllabus and materials</Link>
            <Link href="/dashboard" className="rounded-xl border border-white/20 px-4 py-3 text-sm font-semibold text-white hover:bg-white/10">My dashboard</Link>
          </div>
        </div>
        <div className="hidden rounded-2xl bg-white p-4 md:block"><Image src="/images/cfrsi-30.jpg" alt="30-year anniversary mark" width={1000} height={816} priority className="h-auto w-full" /></div>
        </div>
      </section>

      <section aria-label="Platform numbers" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((x) => { const Icon = x.icon; return (
          <div key={x.label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft">
            <div className="flex items-center justify-between"><span className="text-xs font-medium text-slate-500">{x.label}</span><span className={`rounded-xl p-2 ${x.tone}`}><Icon size={18} /></span></div>
            <p className="mt-3 text-2xl font-bold">{x.value}</p><p className="mt-1 text-xs text-slate-400">{x.sub}</p>
          </div>); })}
      </section>

      <section>
        <SectionHeading title="Courses" subtitle="Apply, and a teacher or admin approves your request." />
        {courses.length === 0 ? <p role="status" className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600">No courses are published yet.</p> : (
          <div className="grid gap-4 lg:grid-cols-3">{courses.map((c) => (
            <div key={c.slug} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-soft">
              <p className="text-[10px] font-bold tracking-widest text-slate-400">{c.category.toUpperCase()} · {c.level.toUpperCase()}</p>
              <h3 className="mt-1 font-bold">{c.title}</h3>
              <p className="mt-2 line-clamp-3 flex-1 text-xs text-slate-500">{c.description}</p>
              <p className="mt-3 text-xs text-slate-500">{c.owner?.name ? `Teacher: ${c.owner.name} · ` : ""}{c._count.enrollments} enrolled</p>
              <Link href={`/learn/${c.slug}`} className="mt-4 flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5 text-xs font-semibold hover:bg-emerald-50 hover:text-brand"><span className="flex items-center gap-2"><ClipboardCheck size={14} /> View and apply</span><ChevronRight size={15} /></Link>
            </div>))}</div>)}
      </section>

      <section className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <div>
          <SectionHeading title="Practice problems" subtitle="From the problem library." />
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-soft">
            {problems.items.length === 0 ? <p className="p-4 text-sm text-slate-600">No problems are published yet.</p> : problems.items.map((p, i) => (
              <div key={p.slug} className={`flex items-center gap-3 p-4 ${i ? "border-t border-slate-100" : ""}`}>
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{p.title}</p><p className="mt-1 text-xs text-slate-400">{p.tags.slice(0, 3).join(" · ")}</p></div>
                <span className="text-xs font-semibold text-slate-600">{p.difficulty.charAt(0) + p.difficulty.slice(1).toLowerCase()}</span>
                <Link href={`/practice/${p.slug}`} aria-label={`Open ${p.title}`} className="rounded-lg p-2 text-slate-400 hover:bg-slate-50 hover:text-brand"><ArrowRight size={16} /></Link>
              </div>))}
          </div>
        </div>
        <div>
          <SectionHeading title="How it works" />
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-soft">
            {[{ icon: ClipboardCheck, t: "Apply", d: "Ask to join a course from its page." }, { icon: BookOpen, t: "Get approved and learn", d: "Your teacher or an admin approves; lessons and the syllabus open up." }, { icon: Code2, t: "Practice", d: "Solve problems in the sandboxed code runner." }, { icon: BrainCircuit, t: "Master", d: "Follow the DSA roadmap and take assessments." }].map((s) => { const Icon = s.icon; return (
              <div key={s.t} className="flex gap-3"><div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-700"><Icon size={18} /></div><div><p className="text-sm font-bold">{s.t}</p><p className="mt-1 text-xs text-slate-500">{s.d}</p></div></div>); })}
            <Link href="/dsa" className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand py-3 text-sm font-semibold text-white hover:bg-brand-700">Explore the DSA roadmap <ArrowRight size={15} /></Link>
          </div>
        </div>
      </section>
    </div>
  );
}
