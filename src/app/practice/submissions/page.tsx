import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/session";
import { computeProblemStats } from "@/lib/judge/stats";

export const dynamic = "force-dynamic";
const PAGE_SIZE = 20;

export default async function SubmissionsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const { page: rawPage } = await searchParams;
  const page = Math.min(Math.max(1, Number.parseInt(rawPage ?? "1", 10) || 1), 1000);

  const [total, rows, all] = await Promise.all([
    prisma.submission.count({ where: { userId: user.id } }),
    prisma.submission.findMany({
      where: { userId: user.id }, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE,
      select: { id: true, language: true, status: true, runtimeMs: true, memoryKb: true, passedTests: true, totalTests: true, createdAt: true, problem: { select: { slug: true, title: true } } },
    }),
    prisma.submission.findMany({ where: { userId: user.id }, select: { problemId: true, status: true }, take: 5000, orderBy: { createdAt: "desc" } }),
  ]);
  const stats = computeProblemStats(all);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">My submissions</h1>
      <div className="grid gap-4 sm:grid-cols-4">
        {[["Problems solved", stats.solvedProblemIds.length], ["Judged submissions", stats.totalSubmissions], ["Accepted", stats.acceptedSubmissions], ["Accuracy", `${stats.accuracyPercent}%`]].map(([label, value]) => (
          <div key={label} className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-xs font-semibold text-slate-500">{label}</p><p className="mt-2 text-2xl font-bold">{value}</p></div>
        ))}
      </div>
      {rows.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600">No submissions yet. <Link href="/practice" className="font-semibold text-[#176b54]">Pick a problem</Link>.</p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500"><tr><th className="p-3">When (UTC)</th><th className="p-3">Problem</th><th className="p-3">Verdict</th><th className="p-3">Tests</th><th className="p-3">Time</th><th className="p-3">Language</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-slate-100">
                  <td className="p-3 text-xs text-slate-500">{r.createdAt.toLocaleString("en-GB", { timeZone: "UTC" })}</td>
                  <td className="p-3"><Link href={`/practice/${r.problem.slug}`} className="font-semibold text-[#176b54]">{r.problem.title}</Link></td>
                  <td className={`p-3 font-semibold ${r.status === "ACCEPTED" ? "text-[#176b54]" : "text-red-700"}`}>{r.status.replace(/_/g, " ").toLowerCase()}</td>
                  <td className="p-3">{r.passedTests}/{r.totalTests}</td>
                  <td className="p-3">{r.runtimeMs ?? "–"} ms</td>
                  <td className="p-3">{r.language}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {totalPages > 1 && (
        <nav aria-label="Pagination" className="flex items-center justify-between text-sm font-semibold text-[#176b54]">
          {page > 1 ? <Link href={`/practice/submissions?page=${page - 1}`}>← Newer</Link> : <span />}
          <span className="text-xs font-normal text-slate-500">Page {page} of {totalPages}</span>
          {page < totalPages ? <Link href={`/practice/submissions?page=${page + 1}`}>Older →</Link> : <span />}
        </nav>
      )}
    </div>
  );
}
