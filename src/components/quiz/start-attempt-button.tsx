"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export function StartAttemptButton({ slug, kind, label }: { slug: string; kind: "QUIZ" | "ASSESSMENT"; label: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    setPending(true);
    setError(null);
    const res = await fetch(`/api/quizzes/${slug}/attempts`, { method: "POST" });
    if (res.status === 401) {
      router.push("/login");
      return;
    }
    const body = await res.json().catch(() => null);
    if (!res.ok) {
      setPending(false);
      setError(body?.error?.message ?? "Could not start. Please try again.");
      return;
    }
    router.push(`${kind === "ASSESSMENT" ? "/assessments" : "/quiz"}/attempt/${body.data.attemptId}`);
  }

  return (
    <div className="space-y-2">
      <button type="button" onClick={start} disabled={pending} className="rounded-xl bg-[#176b54] px-5 py-3 text-sm font-semibold text-white disabled:opacity-60">
        {pending ? "Starting..." : label}
      </button>
      {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
    </div>
  );
}
