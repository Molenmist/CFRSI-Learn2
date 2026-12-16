"use client";
import { useState } from "react";
import ReactMarkdown from "react-markdown";

const FEATURES: [string, string][] = [["explain", "Explain a concept"], ["error", "Explain an error"], ["hint", "Get a hint"], ["review", "Review my code"], ["complexity", "Explain complexity"], ["quiz", "Generate a quiz"], ["plan", "Make a study plan"], ["interview", "Mock interview questions"]];

export function AiAssistant(props: { configured: boolean; limits?: { textChars: number; codeChars: number }; provider?: string; problems: { slug: string; title: string }[] }) {
  const [feature, setFeature] = useState("explain");
  const [text, setText] = useState("");
  const [code, setCode] = useState("");
  const [problem, setProblem] = useState("");
  const [level, setLevel] = useState(1);
  const [busy, setBusy] = useState(false);
  const [answer, setAnswer] = useState<{ text: string; redacted: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!props.configured) {
    return (
      <div role="status" className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-700">
        <p className="font-semibold">The AI assistant is not configured on this server.</p>
        <p className="mt-2">Nothing is simulated: all assistant actions are disabled until an administrator sets <code>AI_PROVIDER</code> (see the Phase 7 section of the README). To use a local model with llama.cpp, set <code>AI_PROVIDER=llamacpp</code> and start <code>llama-server</code>.</p>
        <button disabled className="mt-4 rounded-xl bg-slate-200 px-4 py-2 text-sm font-semibold text-slate-500">Ask the assistant</button>
      </div>
    );
  }

  async function ask(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null); setAnswer(null);
    const res = await fetch("/api/ai", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ feature, text, code: code || undefined, level: feature === "hint" ? level : undefined, problemSlug: problem || undefined }) });
    const body = await res.json().catch(() => null);
    setBusy(false);
    if (!res.ok) { setError(body?.error?.message ?? "The assistant could not answer."); return; }
    setAnswer({ text: body.data.text, redacted: body.data.redacted });
  }

  const cls = "mt-1 w-full rounded-lg border border-slate-300 p-2 text-sm";
  const needsCode = ["error", "review", "complexity", "hint"].includes(feature);
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <form onSubmit={ask} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
        <label className="block text-sm font-semibold">What do you need?
          <select value={feature} onChange={(e) => setFeature(e.target.value)} className={cls}>{FEATURES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        </label>
        {(feature === "hint" || feature === "error" || feature === "review") && (
          <label className="block text-sm font-semibold">About which problem? (optional)
            <select value={problem} onChange={(e) => setProblem(e.target.value)} className={cls}><option value="">None</option>{props.problems.map((p) => <option key={p.slug} value={p.slug}>{p.title}</option>)}</select>
          </label>
        )}
        {feature === "hint" && <label className="block text-sm font-semibold">Hint level
          <select value={level} onChange={(e) => setLevel(Number(e.target.value))} className={cls}><option value={1}>1: which concept to think about</option><option value={2}>2: the approach in words</option><option value={3}>3: step-by-step, no code</option></select></label>}
        <label className="block text-sm font-semibold">{feature === "plan" ? "Your goal and weekly time" : feature === "quiz" || feature === "interview" ? "Topic" : "Your question or the error message"}
          <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={props.limits?.textChars} rows={4} className={cls} />
        </label>
        {needsCode && <label className="block text-sm font-semibold">Your code (optional, up to {props.limits?.codeChars} characters)
          <textarea value={code} onChange={(e) => setCode(e.target.value)} maxLength={props.limits?.codeChars} rows={8} spellCheck={false} className={`${cls} font-mono`} /></label>}
        <button disabled={busy} className="rounded-xl bg-[#176b54] px-5 py-2 text-sm font-semibold text-white disabled:opacity-60">{busy ? "Thinking..." : "Ask"}</button>
        <p className="text-xs text-slate-500">Answers come from {props.provider === "llamacpp" ? "a model running on this server" : "an external AI provider"} and can be wrong. Your messages are not stored. Hints never show full solutions to problems you have not solved.</p>
      </form>
      <section aria-live="polite" className="rounded-2xl border border-slate-200 bg-white p-5">
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {busy && <p className="text-sm text-slate-500">Waiting for the model. Local models can take a while on a CPU.</p>}
        {answer && <div className="prose prose-slate max-w-none text-sm"><ReactMarkdown>{answer.text}</ReactMarkdown>{answer.redacted && <p className="text-xs text-amber-700">Some code was removed because you have not solved this problem yet.</p>}</div>}
        {!busy && !answer && !error && <p className="text-sm text-slate-500">The answer appears here.</p>}
      </section>
    </div>
  );
}
