"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

type Outcome =
  | { kind: "CHECKED"; correct: boolean; perField: boolean[]; explanation: string | null; solution: string | null }
  | { kind: "REVEALED"; explanation: string; solution: string }
  | { kind: "COMPLETED" };

export function ExerciseRunner(props: { slug: string; checkMode: "AUTO" | "SELF_CHECK"; starterCode: string; fields: string[]; language: string; instructions: string; initiallyDone: boolean }) {
  const { slug, checkMode, starterCode, fields, instructions } = props;
  const router = useRouter();
  const [values, setValues] = useState<string[]>(fields.map(() => ""));
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [done, setDone] = useState(props.initiallyDone);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [tried, setTried] = useState(false);

  async function call(action: "check" | "reveal" | "complete") {
    setPending(true);
    setError(null);
    const res = await fetch(`/api/exercises/${slug}/check`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, values }),
    });
    setPending(false);
    if (res.status === 401) {
      router.push("/login");
      return;
    }
    const body = await res.json().catch(() => null);
    if (!res.ok) {
      setError(body?.error?.message ?? "Something went wrong.");
      return;
    }
    const o = body.data as Outcome;
    setOutcome(o);
    if (action === "check") setTried(true);
    if ((o.kind === "CHECKED" && o.correct) || o.kind === "COMPLETED") {
      setDone(true);
      router.refresh();
    }
  }

  return (
    <div className="space-y-5">
      <p className="text-sm text-slate-700">{instructions}</p>
      <pre className="overflow-x-auto rounded-xl bg-slate-900 p-4 text-sm text-slate-100"><code>{starterCode}</code></pre>

      <div className="space-y-3">
        {fields.map((label, i) => (
          <label key={i} className="block text-sm">
            <span className="font-semibold">{label}</span>
            {checkMode === "SELF_CHECK" ? (
              <textarea rows={6} value={values[i]} maxLength={2000} onChange={(e) => setValues(values.map((v, j) => (j === i ? e.target.value : v)))}
                className="mt-1 w-full rounded-lg border border-slate-300 p-3 font-mono text-sm" />
            ) : (
              <input value={values[i]} maxLength={500} onChange={(e) => setValues(values.map((v, j) => (j === i ? e.target.value : v)))}
                className={`mt-1 w-full rounded-lg border p-3 font-mono text-sm ${outcome?.kind === "CHECKED" ? (outcome.perField[i] ? "border-emerald-400" : "border-red-400") : "border-slate-300"}`} />
            )}
          </label>
        ))}
      </div>

      <div className="flex flex-wrap gap-3">
        {checkMode === "AUTO" ? (
          <>
            <button type="button" onClick={() => call("check")} disabled={pending} className="rounded-xl bg-[#176b54] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">Check answer</button>
            {tried && !(outcome?.kind === "CHECKED" && outcome.correct) && (
              <button type="button" onClick={() => call("reveal")} disabled={pending} className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 disabled:opacity-60">Show solution</button>
            )}
          </>
        ) : (
          <>
            <button type="button" onClick={() => call("reveal")} disabled={pending} className="rounded-xl bg-[#176b54] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">Reveal reference solution</button>
            {outcome?.kind === "REVEALED" && !done && (
              <button type="button" onClick={() => call("complete")} disabled={pending} className="rounded-xl border border-emerald-300 px-4 py-2.5 text-sm font-semibold text-[#176b54] disabled:opacity-60">I understood it. Mark complete</button>
            )}
          </>
        )}
      </div>

      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {outcome?.kind === "CHECKED" && !outcome.correct && <p role="status" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Not quite. The highlighted fields need another look.</p>}
      {outcome?.kind === "CHECKED" && outcome.correct && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-[#176b54]">Correct!</p>}
      {(outcome?.kind === "REVEALED" || (outcome?.kind === "CHECKED" && outcome.solution)) && (
        <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-4 text-sm">
          <p className="font-semibold">Reference solution</p>
          <pre className="overflow-x-auto rounded-lg bg-slate-50 p-3 text-xs"><code>{outcome.solution}</code></pre>
          <p className="text-slate-700">{outcome.explanation}</p>
        </div>
      )}
      {done && <p className="text-xs font-semibold text-[#176b54]">✓ You have completed this exercise.</p>}
    </div>
  );
}
