import { pagePermission } from "@/lib/page-auth";
import { listPending } from "@/lib/enrollment/service";
import { DecisionButtons } from "@/components/enrollment/decision-buttons";

export const dynamic = "force-dynamic";

export default async function ApprovalsPage() {
  const me = await pagePermission("enrollments.review");
  const { items, total } = await listPending(me, 1);
  const isAdmin = me.role === "ADMIN" || me.role === "SUPER_ADMIN";
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold">Enrollment approvals</h1>
        <p className="mt-1 text-sm text-slate-500">{isAdmin ? "Requests for every course." : "Requests for the courses you own."} {total} waiting.</p>
      </header>
      {items.length === 0 ? (
        <p role="status" className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600">No requests are waiting.</p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500"><tr><th className="p-3">Student</th><th className="p-3">Course</th><th className="p-3">Requested</th><th className="p-3">Decision</th></tr></thead>
            <tbody>
              {items.map((r) => (
                <tr key={r.id} className="border-t border-slate-100">
                  <td className="p-3"><span className="font-semibold">{r.user.name ?? "Student"}</span><br /><span className="text-xs text-slate-500">{r.user.email}</span></td>
                  <td className="p-3">{r.course.title}</td>
                  <td className="p-3 text-xs text-slate-500">{r.createdAt.toISOString().slice(0, 10)}</td>
                  <td className="p-3"><DecisionButtons id={r.id} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
