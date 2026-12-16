"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export function BookmarkButton({ itemType, itemId, initial }: { itemType: "LESSON" | "DOC"; itemId: string; initial: boolean }) {
  const router = useRouter();
  const [on, setOn] = useState(initial);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggle() {
    setPending(true);
    setError(null);
    const res = await fetch("/api/bookmarks", {
      method: on ? "DELETE" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ itemType, itemId }),
    });
    setPending(false);
    if (res.status === 401) {
      router.push("/login");
      return;
    }
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      setError(body?.error?.message ?? "Could not update bookmark.");
      return;
    }
    setOn(!on);
    router.refresh();
  }

  return (
    <span className="inline-flex flex-col gap-1">
      <button type="button" onClick={toggle} disabled={pending} aria-pressed={on}
        className={`rounded-lg border px-3 py-1.5 text-xs font-semibold disabled:opacity-60 ${on ? "border-emerald-200 bg-emerald-50 text-[#176b54]" : "border-slate-300 text-slate-600"}`}>
        {on ? "★ Bookmarked" : "☆ Bookmark"}
      </button>
      {error && <span role="alert" className="text-xs text-red-700">{error}</span>}
    </span>
  );
}
