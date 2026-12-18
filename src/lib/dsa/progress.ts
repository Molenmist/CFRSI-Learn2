"use client";
import { useEffect, useState } from "react";

const key = (id: string) => `cfrsi:progress:${id}`;

export function readDone(id: string): string[] {
  try { return JSON.parse(localStorage.getItem(key(id)) ?? "[]"); } catch { return []; }
}

export function markDone(id: string, slug: string) {
  try {
    const done = new Set(readDone(id));
    if (done.has(slug)) return;
    done.add(slug);
    localStorage.setItem(key(id), JSON.stringify([...done]));
    window.dispatchEvent(new Event("cfrsi-progress"));
  } catch { /* storage unavailable: progress simply isn't saved */ }
}

export function useDone(id: string): string[] {
  const [done, setDone] = useState<string[]>([]);
  useEffect(() => {
    const sync = () => setDone(readDone(id));
    sync();
    window.addEventListener("cfrsi-progress", sync);
    return () => window.removeEventListener("cfrsi-progress", sync);
  }, [id]);
  return done;
}
