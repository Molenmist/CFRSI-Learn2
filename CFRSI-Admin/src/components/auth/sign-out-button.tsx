"use client";
import { signOut } from "next-auth/react";

/** Ends the Learn session; the visitor then lands on the CFRSI portal sign-in (middleware redirects signed-out visitors there). */
export function SignOutButton({ label = "Sign out" }: { label?: string }) {
  return <button type="button" onClick={() => signOut({ callbackUrl: "/" })} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">{label}</button>;
}
