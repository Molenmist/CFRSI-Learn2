"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

interface TestResult {
  index: number;
  isPublic: boolean;
  status: string;
  runtimeMs: number;
  memoryKb: number;
  detail?: { input: string; expected: string; actual: string; stderr: string };
}
interface Outcome {
  status: string;
  passedTests: number;
  totalTests: number;
  runtimeMs: number;
  memoryKb: number;
  compileMessage: string | null;
  tests: TestResult[];
}

const LABELS: Record<string, string> = {
  ACCEPTED: "Accepted", WRONG_ANSWER: "Wrong Answer", COMPILATION_ERROR: "Compilation Error", RUNTIME_ERROR: "Runtime Error",
  TIME_LIMIT_EXCEEDED: "Time Limit Exceeded", MEMORY_LIMIT_EXCEEDED: "Memory Limit Exceeded", INTERNAL_ERROR: "Internal Error", NOT_RUN: "Not run",
};

const LANGUAGE_NAMES: Record<string, string> = { python: "Python", javascript: "JavaScript" };

/**
 * Plain code editor. The Monaco-based editor arrives with the playground in Phase 3.
 * `mode` "problem" offers Run (public tests) and Submit. `mode` "contest" offers Submit only.
 */
export function ProblemWorkspace(props: {
  problemSlug: string;
  starters: Record<string, string>;
  loggedIn: boolean;
  mode?: "problem" | "contest";
  contestSlug?: string;
  contestLabel?: string;
}) {
  const { problemSlug, starters, loggedIn, mode = "problem", contestSlug, contestLabel } = props;
  const router = useRouter();
  const languages = Object.keys(starters);
  const [language, setLanguage] = useState(languages.includes("python") ? "python" : languages[0] ?? "python");
  const [sources, setSources] = useState<Record<string, string>>(starters);
  const [busy, setBusy] = useState<"run" | "submit" | null>(null);
  const [outcome, setOutcome] = useState<(Outcome & { kind: "run" | "submit" }) | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function send(kind: "run" | "submit") {
    if (!loggedIn) {
      router.push("/login");
      return;
    }
    setBusy(kind);
    setError(null);
    const url = mode === "contest" ? `/api/contests/${contestSlug}/submit` : `/api/problems/${problemSlug}/${kind}`;
    const payload = mode === "contest" ? { language, source: sources[language] ?? "", label: contestLabel } : { language, source: sources[language] ?? "" };
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    setBusy(null);
    const body = await res.json().catch(() => null);
    if (!res.ok) {
      setOutcome(null);
      setError(body?.error?.message ?? "Request failed.");
      return;
    }
    setOutcome({ ...(body.data as Outcome), kind });
    if (kind === "submit") router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="text-sm font-semibold">
          Language{" "}
          <select value={language} onChange={(e) => setLanguage(e.target.value)} className="ml-2 rounded-lg border border-slate-300 p-2 text-sm font-normal">
            {languages.map((l) => <option key={l} value={l}>{LANGUAGE_NAMES[l] ?? l}</option>)}
          </select>
        </label>
        <div className="flex gap-2">
          {mode === "problem" && (
            <button type="button" onClick={() => send("run")} disabled={busy !== null} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold disabled:opacity-60">
              {busy === "run" ? "Running..." : "Run sample tests"}
            </button>
          )}
          <button type="button" onClick={() => send("submit")} disabled={busy !== null} className="rounded-xl bg-[#176b54] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
            {busy === "submit" ? "Judging..." : "Submit"}
          </button>
        </div>
      </div>

      <textarea aria-label="Solution code" spellCheck={false} value={sources[language] ?? ""} maxLength={65536}
        onChange={(e) => setSources({ ...sources, [language]: e.target.value })}
        onKeyDown={(e) => {
          if (e.key === "Tab") {
            e.preventDefault();
            const t = e.currentTarget;
            const { selectionStart: s, selectionEnd: en, value } = t;
            const next = value.slice(0, s) + "    " + value.slice(en);
            setSources({ ...sources, [language]: next });
            requestAnimationFrame(() => { t.selectionStart = t.selectionEnd = s + 4; });
          }
        }}
        className="h-96 w-full rounded-xl border border-slate-300 bg-slate-950 p-4 font-mono text-sm leading-6 text-slate-100" />
      {!loggedIn && <p className="text-xs text-slate-500">Log in to run and submit code.</p>}
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      {outcome && (
        <section aria-label="Result" className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center gap-4">
            <p className={`text-lg font-bold ${outcome.status === "ACCEPTED" ? "text-[#176b54]" : "text-red-700"}`}>{LABELS[outcome.status] ?? outcome.status}</p>
            <p className="text-sm text-slate-600">{outcome.passedTests}/{outcome.totalTests} tests passed · {outcome.runtimeMs} ms · {Math.round(outcome.memoryKb / 1024)} MB</p>
          </div>
          {outcome.compileMessage && <pre className="overflow-x-auto rounded-lg bg-red-50 p-3 text-xs text-red-800">{outcome.compileMessage}</pre>}
          <ul className="space-y-2">
            {outcome.tests.map((t) => (
              <li key={t.index} className="rounded-lg border border-slate-200 p-3 text-sm">
                <div className="flex flex-wrap justify-between gap-2">
                  <span className="font-semibold">{t.isPublic ? `Sample test ${t.index}` : `Hidden test ${t.index}`}</span>
                  <span className={t.status === "ACCEPTED" ? "text-[#176b54]" : t.status === "NOT_RUN" ? "text-slate-400" : "text-red-700"}>{LABELS[t.status] ?? t.status}</span>
                  <span className="text-xs text-slate-500">{t.status === "NOT_RUN" ? "" : `${t.runtimeMs} ms · ${Math.round(t.memoryKb / 1024)} MB`}</span>
                </div>
                {t.detail && t.status !== "ACCEPTED" && t.status !== "NOT_RUN" && (
                  <dl className="mt-2 grid gap-2 text-xs md:grid-cols-3">
                    <div><dt className="font-semibold">Input</dt><dd><pre className="overflow-x-auto rounded bg-slate-50 p-2">{t.detail.input}</pre></dd></div>
                    <div><dt className="font-semibold">Expected</dt><dd><pre className="overflow-x-auto rounded bg-slate-50 p-2">{t.detail.expected}</pre></dd></div>
                    <div><dt className="font-semibold">Your output</dt><dd><pre className="overflow-x-auto rounded bg-slate-50 p-2">{t.detail.actual}{t.detail.stderr ? `\n${t.detail.stderr}` : ""}</pre></dd></div>
                  </dl>
                )}
              </li>
            ))}
          </ul>
          <p className="text-xs text-slate-500">Hidden tests report pass or fail only. Their inputs and outputs are never shown.</p>
        </section>
      )}
    </div>
  );
}
