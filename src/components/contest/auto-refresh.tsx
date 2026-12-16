"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Re-renders the server component every `seconds` so a live leaderboard stays current. */
export function AutoRefresh({ seconds }: { seconds: number }) {
  const router = useRouter();
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, seconds * 1000);
    return () => clearInterval(id);
  }, [router, seconds]);
  return null;
}
