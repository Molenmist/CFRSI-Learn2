import Link from "next/link";
import { pagePermission } from "@/lib/page-auth";
import { learnersFor } from "@/lib/admin/service";
import { ProgressBar } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function InstructorHome() {
  const me = await pagePermission("instructor.courses");
  const learners = await learnersFor(me, 1);
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Instructor dashboard</h1>
      <nav className="flex flex-wrap gap-3 text-sm font-semibold"><Link href="/instructor/content/course" className="rounded-xl border border-slate-200 bg-white px-4 py-2">My courses</Link><Link href="/instructor/content/lesson" className="rounded-xl border border-slate-200 bg-white px-4 py-2">Lessons</Link><Link href="/instructor/content/quiz" className="rounded-xl border border-slate-200 bg-white px-4 py-2">Quizzes</Link><Link href="/instructor/content/project" className="rounded-xl border border-slate-200 bg-white px-4 py-2">Projects</Link><Link href="/projects/review" className="rounded-xl border border-slate-200 bg-white px-4 py-2">Project reviews</Link></nav>
      <section aria-labelledby="lr"><h2 id="lr" className="mb-3 text-lg font-bold">Learners in your courses ({learners.total})</h2>
        {learners.items.length === 0 ? <p role="status" className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600">No one is enrolled in your courses yet.</p> : <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white"><table className="w-full text-left text-sm"><thead className="bg-slate-50 text-xs text-slate-500"><tr><th className="p-3">Learner</th><th className="p-3">Course</th><th className="p-3">Progress</th></tr></thead><tbody>{learners.items.map((l, i) => <tr key={i} className="border-t border-slate-100"><td className="p-3">{l.learner}</td><td className="p-3">{l.course}</td><td className="w-56 p-3"><ProgressBar value={l.percent} /><span className="text-xs text-slate-500">{l.completed}/{l.total} lessons</span></td></tr>)}</tbody></table></div>}</section>
    </div>
  );
}
