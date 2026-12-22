import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { DENY_COPY } from "@/lib/portal/rules";
import { portalDashboardUrl, portalLoginUrl, portalRegisterUrl } from "@/lib/portal/config";
import { SignOutButton } from "@/components/auth/sign-out-button";

export const metadata: Metadata = { title: "CFRSI Learn is for admitted students" };
export const dynamic = "force-dynamic";

export default async function NotAdmittedPage({ searchParams }: { searchParams: Promise<{ reason?: string }> }) {
  const { reason } = await searchParams;
  const key = (reason && reason in DENY_COPY ? reason : "NO_PORTAL_LINK") as keyof typeof DENY_COPY;
  const copy = DENY_COPY[key];
  const signedInIssue = key === "NOT_ADMITTED" || key === "PORTAL_UNREACHABLE" || key === "ACCOUNT_CONFLICT" || key === "SUSPENDED";
  return (
    <div className="mx-auto max-w-lg space-y-5 py-6 text-center">
      <Image src="/images/cfrsi-logo.jpg" alt="CFRSI" width={615} height={210} className="mx-auto h-auto w-40" />
      <div role="alert" className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft">
        <h1 className="text-xl font-bold text-navy">{copy.title}</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">{copy.body}</p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <a href={signedInIssue ? portalDashboardUrl() : portalLoginUrl()} className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700">{signedInIssue ? "Go to my CFRSI dashboard" : "Sign in at the CFRSI portal"}</a>
          {!signedInIssue && <a href={portalRegisterUrl()} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">Apply for admission</a>}
          {signedInIssue && <SignOutButton />}
        </div>
      </div>
      <p className="text-xs text-slate-500">CFRSI staff and instructors: <Link href="/login" className="font-semibold text-brand hover:underline">sign in here</Link>.</p>
    </div>
  );
}
