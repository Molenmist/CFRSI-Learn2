import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSessionUser } from "@/lib/session";
import { getAttemptView, getQuizOverview, listQuizzes } from "@/lib/quiz/service";
import { ServiceError } from "@/lib/service-error";
import { QuizRunner } from "@/components/quiz/quiz-runner";
import { StartAttemptButton } from "@/components/quiz/start-attempt-button";
import { AttemptResult } from "@/components/quiz/attempt-result";

type Kind = "QUIZ" | "ASSESSMENT";
const base = (k: Kind) => (k === "ASSESSMENT" ? "/assessments" : "/quiz");
const noun = (k: Kind) => (k === "ASSESSMENT" ? "assessment" : "quiz");

function limitText(sec: number | null) {
  return sec ? `${Math.round(sec / 60)} min time limit` : "No time limit";
}

export async function QuizListView({ kind }: { kind: Kind }) {
  const user = await getSessionUser();
  const quizzes = await listQuizzes(kind, user?.id ?? null);
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold">{kind === "ASSESSMENT" ? "Assessments" : "Quizzes"}</h1>
        <p className="mt-1 text-sm text-slate-500">
          {kind === "ASSESSMENT" ? "Timed assessments with a section score, a skill breakdown and a performance report." : "Check your understanding. Answers and explanations are shown after you submit."}
        </p>
      </header>
      {quizzes.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600">Nothing is published yet. Run the seed script to load the starter content.</p>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {quizzes.map((q) => (
            <li key={q.slug} className="rounded-2xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-bold tracking-widest text-[#176b54]">{q.topic.toUpperCase()}</p>
              <Link href={`${base(kind)}/${q.slug}`} className="mt-1 block text-lg font-bold hover:text-[#176b54]">{q.title}</Link>
              <p className="mt-2 text-sm text-slate-600">{q.description}</p>
              <p className="mt-3 text-xs text-slate-500">{q.questionCount} questions · {limitText(q.timeLimitSec)} · pass at {q.passMarkPercent}% · {q.maxAttempts ? `${q.maxAttempts} attempts` : "unlimited attempts"}</p>
              {q.bestScore !== null && <p className="mt-2 text-xs font-semibold text-[#176b54]">Your best score: {q.bestScore}%</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export async function QuizOverviewView({ kind, slug }: { kind: Kind; slug: string }) {
  const user = await getSessionUser();
  const data = await getQuizOverview(slug, kind, user?.id ?? null);
  if (!data) notFound();
  const { quiz, history, openAttemptId, attemptsRemaining } = data;
  const exhausted = attemptsRemaining === 0 && !openAttemptId;
  return (
    <div className="space-y-6">
      <Link href={base(kind)} className="text-xs font-bold text-[#176b54]">← All {kind === "ASSESSMENT" ? "assessments" : "quizzes"}</Link>
      <header className="rounded-2xl border border-slate-200 bg-white p-6">
        <p className="text-xs font-bold tracking-widest text-[#176b54]">{quiz.topic.toUpperCase()}</p>
        <h1 className="mt-1 text-2xl font-bold">{quiz.title}</h1>
        <p className="mt-2 text-sm text-slate-600">{quiz.description}</p>
        <ul className="mt-4 grid gap-2 text-sm text-slate-700 sm:grid-cols-2">
          <li>Questions: <strong>{quiz.questionCount}</strong></li>
          <li>Time: <strong>{limitText(quiz.timeLimitSec)}</strong></li>
          <li>Pass mark: <strong>{quiz.passMarkPercent}%</strong></li>
          <li>Attempts: <strong>{quiz.maxAttempts ?? "Unlimited"}</strong>{attemptsRemaining !== null && user ? ` (${attemptsRemaining} left)` : ""}</li>
          <li>Question order: <strong>{quiz.shuffleQuestions ? "Randomised" : "Fixed"}</strong></li>
        </ul>
        <div className="mt-5">
          {!user ? (
            <p className="text-sm text-slate-600"><Link href="/login" className="font-semibold text-[#176b54]">Log in</Link> to take this {noun(kind)}.</p>
          ) : exhausted ? (
            <p role="status" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">You have used all {quiz.maxAttempts} attempts.</p>
          ) : openAttemptId ? (
            <StartAttemptButton slug={quiz.slug} kind={kind} label="Resume your attempt" />
          ) : (
            <StartAttemptButton slug={quiz.slug} kind={kind} label={history.length ? "Retake" : `Start ${noun(kind)}`} />
          )}
          {quiz.timeLimitSec && !openAttemptId && user && !exhausted && <p className="mt-2 text-xs text-slate-500">The timer starts as soon as you begin and keeps running if you leave.</p>}
        </div>
      </header>

      {user && (
        <section aria-labelledby="history" className="space-y-3">
          <h2 id="history" className="text-lg font-bold">Attempt history</h2>
          {history.length === 0 ? (
            <p className="text-sm text-slate-500">No attempts yet.</p>
          ) : (
            <ul className="space-y-2">
              {history.map((h, i) => (
                <li key={h.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 text-sm">
                  <span>Attempt {history.length - i} · {h.startedAt.toLocaleString("en-GB", { timeZone: "UTC" })} UTC</span>
                  <span>
                    {h.status === "IN_PROGRESS" ? "In progress" : h.status === "TIMED_OUT" ? "Timed out" : `${h.scorePercent}% · ${h.passed ? "Passed" : "Not passed"}`}
                  </span>
                  <Link href={`${base(kind)}/attempt/${h.id}`} className="font-semibold text-[#176b54]">{h.status === "IN_PROGRESS" ? "Continue →" : "Review →"}</Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}

export async function AttemptPageView({ kind, id }: { kind: Kind; id: string }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  let view: Awaited<ReturnType<typeof getAttemptView>>;
  try {
    view = await getAttemptView(user.id, id);
  } catch (e) {
    if (e instanceof ServiceError && e.status === 404) notFound();
    throw e;
  }
  if (view.quiz.kind !== kind) redirect(`${base(view.quiz.kind)}/attempt/${id}`);
  if (view.state === "FINISHED") return <AttemptResult view={view} />;
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{view.quiz.title}</h1>
      <QuizRunner attemptId={view.attemptId} questions={view.questions} expiresAtMs={view.expiresAt ? view.expiresAt.getTime() : null} serverNowMs={view.serverNow.getTime()} kind={kind} />
    </div>
  );
}
