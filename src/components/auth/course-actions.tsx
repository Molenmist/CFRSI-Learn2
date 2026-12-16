"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

type Status = "PENDING" | "APPROVED" | "REJECTED" | null;

export function EnrollButton({ courseSlug, status }: { courseSlug: string; status: Status }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Students apply; a teacher or admin approves. Leaving or withdrawing deletes the row, progress is kept.
  const leaving = status === "APPROVED" || status === "PENDING";
  async function toggle() {
    setPending(true);
    setError(null);
    const res = await fetch("/api/enrollments", {
      method: leaving ? "DELETE" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ courseSlug }),
    });
    setPending(false);
    if (res.status === 401) {
      router.push("/login");
      return;
    }
    if (!res.ok) {
      setError("Could not update your enrollment. Please try again.");
      return;
    }
    router.refresh();
  }

  const label = pending ? "Saving..." : status === "APPROVED" ? "Leave course" : status === "PENDING" ? "Withdraw request" : status === "REJECTED" ? "Apply again" : "Apply to enroll";
  return (
    <div className="space-y-2">
      {status === "PENDING" && <p role="status" className="text-xs font-semibold text-amber-700">Waiting for approval from a teacher or admin.</p>}
      {status === "REJECTED" && <p role="status" className="text-xs font-semibold text-red-700">Your last request was not approved.</p>}
      {status === "APPROVED" && <p role="status" className="text-xs font-semibold text-emerald-700">You are enrolled.</p>}
      <button type="button" onClick={toggle} disabled={pending}
        className="rounded-xl bg-[#176b54] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">
        {label}
      </button>
      {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
    </div>
  );
}

export function CompleteToggle({ lessonId, completed }: { lessonId: string; completed: boolean }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggle() {
    setPending(true);
    setError(null);
    const res = await fetch("/api/progress", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lessonId, completed: !completed }),
    });
    setPending(false);
    if (res.status === 401) {
      router.push("/login");
      return;
    }
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      setError(body?.error?.message ?? "Could not save progress. Please try again.");
      return;
    }
    router.refresh();
  }

  return (
    <div className="space-y-2">
      <button type="button" onClick={toggle} disabled={pending} aria-pressed={completed}
        className={`rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-60 ${completed ? "bg-emerald-50 text-[#176b54] border border-emerald-200" : "bg-[#176b54] text-white"}`}>
        {pending ? "Saving..." : completed ? "Completed. Mark as not done" : "Mark lesson complete"}
      </button>
      {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
    </div>
  );
}
