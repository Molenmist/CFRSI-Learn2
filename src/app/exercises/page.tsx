import Link from "next/link";
import { getSessionUser } from "@/lib/session";
import { listExercises } from "@/lib/exercises/service";

export const dynamic = "force-dynamic";

const TYPE_LABEL: Record<string, string> = { FILL_CODE: "Fill in the code", FIX_ERROR: "Find and fix the error", PREDICT_OUTPUT: "Predict the output" };

export default async function ExercisesPage() {
  const user = await getSessionUser();
  const items = await listExercises(user?.id ?? null);
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold">Exercises</h1>
        <p className="mt-1 text-sm text-slate-500">Short drills: fill in missing code, fix an error, or predict output. Deterministic answers are checked automatically; open-ended ones are self-checked against a reference solution.</p>
      </header>
      {items.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600">No exercises yet. Run the seed script.</p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {items.map((e) => (
            <li key={e.slug} className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
              <div>
                <Link href={`/exercises/${e.slug}`} className="font-semibold hover:text-[#176b54]">{e.title}</Link>
                <p className="mt-1 text-xs text-slate-500">{TYPE_LABEL[e.type] ?? e.type} · {e.language} · {e.checkMode === "AUTO" ? "auto-checked" : "self-check"}</p>
              </div>
              {e.completed && <span className="rounded-lg bg-emerald-50 px-2 py-1 text-xs font-semibold text-[#176b54]">Done</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
