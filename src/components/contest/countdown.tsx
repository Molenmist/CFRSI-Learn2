"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

function fmt(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return `${d > 0 ? `${d}d ` : ""}${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}

/** Counts down to `targetMs` using the server clock offset, then refreshes the page so server state takes over. */
export function Countdown({ targetMs, serverNowMs, label }: { targetMs: number; serverNowMs: number; label: string }) {
  const router = useRouter();
  const offset = useRef(serverNowMs - Date.now());
  const [left, setLeft] = useState(targetMs - serverNowMs);
  const fired = useRef(false);
  useEffect(() => {
    const tick = () => {
      const l = targetMs - (Date.now() + offset.current);
      setLeft(l);
      if (l <= 0 && !fired.current) {
        fired.current = true;
        router.refresh();
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [targetMs, router]);
  return (
    <p role="timer" aria-live="off" className="inline-block rounded-xl bg-emerald-50 px-4 py-2 text-sm font-bold text-[#176b54]">
      {label}: {fmt(left)}
    </p>
  );
}
