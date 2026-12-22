"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Bookmark, BookmarkCheck, CheckCircle2, Circle } from "lucide-react";
import { formatStudyTime } from "@/lib/learning/progress";

interface Props { slug: string; signedIn: boolean; initial: { completed: boolean; saved: boolean; seconds: number } }

const HEARTBEAT_MS = 30_000;
async function send(url: string, method: string, body: unknown): Promise<boolean> {
  try {
    const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), keepalive: true });
    return res.ok;
  } catch { return false; }
}

/** Mark complete, save for later, and a visible-time heartbeat. The server decides how much time to credit. */
export function LessonProgressPanel({ slug, signedIn, initial }: Props) {
  const [completed, setCompleted] = useState(initial.completed);
  const [saved, setSaved] = useState(initial.saved);
  const [seconds, setSeconds] = useState(initial.seconds);
  const [busy, setBusy] = useState<"complete" | "save" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const visibleSince = useRef<number | null>(null);

  const beat = useCallback(() => {
    if (!signedIn || visibleSince.current === null) return;
    const now = performance.now();
    const elapsed = Math.min(120, Math.floor((now - visibleSince.current) / 1000));
    visibleSince.current = now;
    if (elapsed >= 1) void send("/api/progress/builtin", "POST", { action: "time", slug, seconds: elapsed }).then((ok) => { if (ok) setSeconds((s) => s + Math.min(elapsed, 60)); });
  }, [signedIn, slug]);

  useEffect(() => {
    if (!signedIn) return;
    void send("/api/progress/builtin", "POST", { action: "visit", slug });
    const onVis = () => { if (document.visibilityState === "visible") visibleSince.current = performance.now(); else { beat(); visibleSince.current = null; } };
    if (document.visibilityState === "visible") visibleSince.current = performance.now();
    const id = window.setInterval(beat, HEARTBEAT_MS);
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pagehide", beat);
    return () => { window.clearInterval(id); document.removeEventListener("visibilitychange", onVis); window.removeEventListener("pagehide", beat); beat(); };
  }, [signedIn, slug, beat]);

  async function toggleComplete() {
    const next = !completed; setBusy("complete"); setError(null); setCompleted(next);
    if (!(await send("/api/progress/builtin", "POST", { action: next ? "complete" : "uncomplete", slug }))) { setCompleted(!next); setError("Could not save your progress. Check your connection and try again."); }
    setBusy(null);
  }
  async function toggleSave() {
    const next = !saved; setBusy("save"); setError(null); setSaved(next);
    if (!(await send("/api/bookmarks", next ? "POST" : "DELETE", { itemType: "BUILTIN", itemId: slug }))) { setSaved(!next); setError("Could not update your saved lessons. Try again."); }
    setBusy(null);
  }

  if (!signedIn) return <p className="rounded-xl border border-dashed border-slate-300 bg-white p-3 text-sm text-slate-600">Sign in to track your progress on this lesson.</p>;
  const btn = "inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold focus-visible:outline-2 disabled:opacity-60";
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3" role="group" aria-label="Your progress on this lesson">
      <button type="button" onClick={toggleComplete} disabled={busy !== null} aria-pressed={completed} className={`${btn} ${completed ? "border-emerald-600 bg-emerald-600 text-white" : "border-slate-300 text-slate-700 hover:bg-slate-50"}`}>
        {completed ? <CheckCircle2 size={16} /> : <Circle size={16} />}{completed ? "Completed" : "Mark as complete"}
      </button>
      <button type="button" onClick={toggleSave} disabled={busy !== null} aria-pressed={saved} className={`${btn} ${saved ? "border-brand bg-brand-50 text-brand-700" : "border-slate-300 text-slate-700 hover:bg-slate-50"}`}>
        {saved ? <BookmarkCheck size={16} /> : <Bookmark size={16} />}{saved ? "Saved" : "Save for later"}
      </button>
      <span className="ml-auto text-xs text-slate-500">Time on this lesson: <strong className="text-slate-700">{formatStudyTime(seconds)}</strong></span>
      {error && <p role="alert" className="w-full rounded-lg bg-rose-50 p-2 text-sm text-rose-900">{error}</p>}
    </div>
  );
}
