import Link from "next/link";
import type { AttemptView } from "@/lib/quiz/service";
import { ProgressBar } from "@/components/ui";

type Finished = Extract<AttemptView, { state: "FINISHED" }>;

function show(r: Finished["results"][number], value: unknown): string {
  if (value === null || value === undefined || value === "") return "No answer";
  if (r.type === "MULTIPLE_CHOICE") return typeof value === "number" && r.options ? r.options[value] ?? String(value) : String(value);
  if (r.type === "TRUE_FALSE") return value === true ? "True" : value === false ? "False" : String(value);
  if (Array.isArray(value)) return value.join(" or ");
  return String(value);
}

export function AttemptResult({ view }: { view: Finished }) {
  const basePath = view.quiz.kind === "ASSESSMENT" ? "/assessments" : "/quiz";
  return (
    <div className="space-y-6">
      <header className="rounded-2xl border border-slate-200 bg-white p-6">
        <p className="text-xs font-bold tracking-widest text-[#176b54]">{view.quiz.kind === "ASSESSMENT" ? "ASSESSMENT REPORT" : "QUIZ RESULT"}</p>
        <h1 className="mt-1 text-2xl font-bold">{view.quiz.title}</h1>
        {view.status === "TIMED_OUT" && (
          <p role="status" className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Time ran out before your answers reached the server, so this attempt was recorded as timed out with no score.</p>
        )}
        <div className="mt-4 flex flex-wrap items-end gap-6">
          <p className="text-4xl font-bold">{view.scorePercent}%</p>
          <p className="text-sm text-slate-600">{view.pointsEarned} of {view.pointsPossible} points</p>
          <p className={`rounded-lg px-3 py-1 text-sm font-semibold ${view.passed ? "bg-emerald-50 text-[#176b54]" : "bg-red-50 text-red-700"}`}>
            {view.passed ? "Passed" : "Not passed"} · pass mark {view.quiz.passMarkPercent}%
          </p>
        </div>
        <div className="mt-4"><ProgressBar value={Math.round(view.scorePercent)} /></div>
        {view.quiz.kind === "ASSESSMENT" && <p className="mt-3 text-xs text-slate-500">Tab switches recorded: {view.tabSwitchCount} (information only).</p>}
      </header>

      {(view.report.sections.length > 0 || view.report.skills.length > 0) && (
        <section className="grid gap-4 md:grid-cols-2" aria-label="Performance breakdown">
          {view.report.sections.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-sm font-bold">Score by section</h2>
              <ul className="mt-3 space-y-3">
                {view.report.sections.map((s) => (
                  <li key={s.name}><div className="flex justify-between text-xs"><span>{s.name}</span><span>{s.earned}/{s.possible} · {s.percent}%</span></div><ProgressBar value={Math.round(s.percent)} /></li>
                ))}
              </ul>
            </div>
          )}
          {view.report.skills.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-sm font-bold">Skill breakdown</h2>
              <ul className="mt-3 space-y-3">
                {view.report.skills.map((s) => (
                  <li key={s.name}><div className="flex justify-between text-xs"><span>{s.name}</span><span>{s.percent}%</span></div><ProgressBar value={Math.round(s.percent)} /></li>
                ))}
              </ul>
              {view.report.weakestSkills.length > 0 && <p className="mt-3 text-xs text-slate-600">Worth revisiting: {view.report.weakestSkills.join(", ")}.</p>}
            </div>
          )}
        </section>
      )}

      <section aria-label="Question review" className="space-y-4">
        <h2 className="text-lg font-bold">Review</h2>
        {view.report.unanswered > 0 && <p className="text-sm text-slate-600">{view.report.unanswered} question(s) had no answer.</p>}
        {view.results.map((r, i) => (
          <article key={r.questionId} className={`rounded-2xl border bg-white p-5 ${r.correct ? "border-emerald-200" : "border-red-200"}`}>
            <p className="text-sm font-semibold">{i + 1}. {r.prompt}</p>
            <p className="mt-2 text-sm"><span className="font-semibold">Your answer:</span> {show(r, r.given)} {r.correct ? <span className="text-[#176b54]">✓ Correct</span> : <span className="text-red-700">✗ Incorrect</span>}</p>
            {!r.correct && <p className="mt-1 text-sm"><span className="font-semibold">Correct answer:</span> {show(r, Array.isArray(r.correctAnswer) ? r.correctAnswer[0] : r.correctAnswer)}</p>}
            <p className="mt-2 rounded-lg bg-slate-50 p-3 text-sm text-slate-700">{r.explanation}</p>
          </article>
        ))}
      </section>

      <div className="flex flex-wrap gap-3 text-sm font-semibold">
        <Link href={`${basePath}/${view.quiz.slug}`} className="text-[#176b54]">Attempt history and retake →</Link>
        <Link href={basePath} className="text-slate-600">All {view.quiz.kind === "ASSESSMENT" ? "assessments" : "quizzes"}</Link>
      </div>
    </div>
  );
}
