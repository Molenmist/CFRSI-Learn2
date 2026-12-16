"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { PublicQuestion } from "@/lib/quiz/public";

type AnswerValue = number | boolean | string;

function formatClock(totalSec: number) {
  const s = Math.max(0, totalSec);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function QuizRunner(props: {
  attemptId: string;
  questions: PublicQuestion[];
  expiresAtMs: number | null;
  serverNowMs: number;
  kind: "QUIZ" | "ASSESSMENT";
}) {
  const { attemptId, questions, expiresAtMs, serverNowMs, kind } = props;
  const router = useRouter();
  const basePath = kind === "ASSESSMENT" ? "/assessments" : "/quiz";
  const [answers, setAnswers] = useState<Record<string, AnswerValue>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Offset between the server clock and this browser's clock, so the countdown matches the server deadline.
  const offsetRef = useRef(serverNowMs - Date.now());
  const [remaining, setRemaining] = useState<number | null>(expiresAtMs ? Math.ceil((expiresAtMs - serverNowMs) / 1000) : null);
  const submittedRef = useRef(false);
  const answersRef = useRef(answers);
  answersRef.current = answers;

  const submit = useCallback(async () => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    setSubmitting(true);
    setError(null);
    const res = await fetch(`/api/attempts/${attemptId}/submit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ answers: answersRef.current }),
    });
    if (res.ok || res.status === 409) {
      router.push(`${basePath}/attempt/${attemptId}`);
      router.refresh();
      return;
    }
    submittedRef.current = false;
    setSubmitting(false);
    const body = await res.json().catch(() => null);
    setError(body?.error?.message ?? "Could not submit. Check your connection and try again.");
  }, [attemptId, basePath, router]);

  useEffect(() => {
    if (!expiresAtMs) return;
    const tick = () => {
      const left = Math.ceil((expiresAtMs - (Date.now() + offsetRef.current)) / 1000);
      setRemaining(left);
      if (left <= 0) void submit();
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [expiresAtMs, submit]);

  useEffect(() => {
    if (kind !== "ASSESSMENT") return;
    const onHide = () => {
      if (document.visibilityState === "hidden" && !submittedRef.current) {
        void fetch(`/api/attempts/${attemptId}/events`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "TAB_SWITCH" }), keepalive: true });
      }
    };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, [attemptId, kind]);

  const set = (id: string, v: AnswerValue) => setAnswers((a) => ({ ...a, [id]: v }));
  const answered = questions.filter((q) => answers[q.id] !== undefined && answers[q.id] !== "").length;
  let lastSection: string | null = null;

  return (
    <div className="space-y-6">
      <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white/95 p-4 backdrop-blur">
        <p className="text-sm text-slate-600">{answered} of {questions.length} answered</p>
        {remaining !== null && (
          <p role="timer" aria-live="off" className={`rounded-lg px-3 py-1 text-sm font-bold ${remaining <= 60 ? "bg-red-50 text-red-700" : "bg-emerald-50 text-[#176b54]"}`}>
            Time left {formatClock(remaining)}
          </p>
        )}
      </div>
      {kind === "ASSESSMENT" && (
        <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600">Leaving this tab is counted and shown in your report. It is information only and is never used to penalise you.</p>
      )}

      {questions.map((q, i) => {
        const header = q.section && q.section !== lastSection ? q.section : null;
        lastSection = q.section;
        return (
          <section key={q.id} aria-labelledby={`q-${q.id}`}>
            {header && <h2 className="mb-3 mt-2 text-sm font-bold uppercase tracking-widest text-[#176b54]">{header}</h2>}
            <fieldset className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
              <legend id={`q-${q.id}`} className="px-1 text-sm font-semibold">{i + 1}. {q.prompt} <span className="font-normal text-slate-400">({q.points} pt{q.points === 1 ? "" : "s"})</span></legend>
              {q.codeSnippet && <pre className="overflow-x-auto rounded-xl bg-slate-900 p-4 text-xs text-slate-100"><code>{q.codeSnippet}</code></pre>}
              {q.type === "MULTIPLE_CHOICE" && q.options?.map((opt, idx) => (
                <label key={idx} className="flex cursor-pointer items-center gap-3 rounded-lg border border-slate-200 p-3 text-sm hover:bg-slate-50">
                  <input type="radio" name={q.id} checked={answers[q.id] === idx} onChange={() => set(q.id, idx)} />
                  <span>{opt}</span>
                </label>
              ))}
              {q.type === "TRUE_FALSE" && [true, false].map((v) => (
                <label key={String(v)} className="flex cursor-pointer items-center gap-3 rounded-lg border border-slate-200 p-3 text-sm hover:bg-slate-50">
                  <input type="radio" name={q.id} checked={answers[q.id] === v} onChange={() => set(q.id, v)} />
                  <span>{v ? "True" : "False"}</span>
                </label>
              ))}
              {q.type === "FILL_BLANK" && (
                <input aria-label="Your answer" value={typeof answers[q.id] === "string" ? (answers[q.id] as string) : ""} maxLength={200}
                  onChange={(e) => set(q.id, e.target.value)} className="w-full rounded-lg border border-slate-300 p-3 text-sm" />
              )}
              {q.type === "OUTPUT_PREDICTION" && (
                <textarea aria-label="Predicted output" rows={2} value={typeof answers[q.id] === "string" ? (answers[q.id] as string) : ""} maxLength={500}
                  onChange={(e) => set(q.id, e.target.value)} className="w-full rounded-lg border border-slate-300 p-3 font-mono text-sm" />
              )}
            </fieldset>
          </section>
        );
      })}

      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <button type="button" onClick={() => void submit()} disabled={submitting}
        className="rounded-xl bg-[#176b54] px-5 py-3 text-sm font-semibold text-white disabled:opacity-60">
        {submitting ? "Submitting..." : "Submit answers"}
      </button>
    </div>
  );
}
