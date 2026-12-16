import Link from "next/link";
import { notFound } from "next/navigation";
import { getSessionUser } from "@/lib/session";
import { getContestPage } from "@/lib/contest/service";
import { Countdown } from "@/components/contest/countdown";
import { ContestAction } from "@/components/contest/contest-actions";

export const dynamic = "force-dynamic";
const fmt = (d: Date) => d.toLocaleString("en-GB", { timeZone: "UTC", dateStyle: "medium", timeStyle: "short" }) + " UTC";

export default async function ContestPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const user = await getSessionUser();
  const page = await getContestPage(slug, user?.id ?? null);
  if (!page) notFound();
  const { contest, phase, now, participation, registeredLive, virtualStartedAt, editorialsOpen } = page;
  const serverNow = now.getTime();

  return (
    <div className="space-y-6">
      <Link href="/contests" className="text-xs font-bold text-[#176b54]">← All contests</Link>
      <header className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6">
        <h1 className="text-2xl font-bold">{contest.title}</h1>
        <p className="text-sm text-slate-600">{contest.description}</p>
        <p className="text-xs text-slate-500">{fmt(contest.startsAt)} → {fmt(contest.endsAt)} · penalty {contest.penaltyMinutes} min per wrong attempt on a solved problem</p>

        {phase === "UPCOMING" && <Countdown targetMs={contest.startsAt.getTime()} serverNowMs={serverNow} label="Starts in" />}
        {phase === "RUNNING" && <Countdown targetMs={contest.endsAt.getTime()} serverNowMs={serverNow} label="Ends in" />}
        {participation?.mode === "VIRTUAL" && <Countdown targetMs={participation.endAt.getTime()} serverNowMs={serverNow} label="Your virtual run ends in" />}

        <div>
          {!user ? (
            <p className="text-sm text-slate-600"><Link href="/login" className="font-semibold text-[#176b54]">Log in</Link> to take part.</p>
          ) : phase !== "ENDED" && !registeredLive ? (
            <ContestAction slug={contest.slug} action="register" label="Register for free" />
          ) : phase !== "ENDED" ? (
            <p role="status" className="text-sm font-semibold text-[#176b54]">✓ You are registered.</p>
          ) : participation?.mode === "VIRTUAL" ? (
            <p role="status" className="text-sm font-semibold text-[#176b54]">Your virtual run is in progress.</p>
          ) : !virtualStartedAt ? (
            <ContestAction slug={contest.slug} action="virtual" label="Start a virtual run" />
          ) : (
            <p className="text-sm text-slate-600">Your virtual run is over. You can still practise every problem below.</p>
          )}
        </div>
        {phase === "ENDED" && !participation && !virtualStartedAt && user && <p className="text-xs text-slate-500">A virtual run starts your own timer for the same duration. Results appear on the virtual leaderboard and never change the official standings. You get one virtual run per contest.</p>}
      </header>

      <section aria-labelledby="problems" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 id="problems" className="text-lg font-bold">Problems</h2>
          <Link href={`/contests/${contest.slug}/leaderboard`} className="text-sm font-semibold text-[#176b54]">Leaderboard →</Link>
        </div>
        {contest.problems.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-5 text-sm text-slate-600">Problems are revealed when the contest starts.</p>
        ) : phase === "RUNNING" && !participation ? (
          <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-5 text-sm text-slate-600">Register to see the problem statements.</p>
        ) : (
          <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
            {contest.problems.map((p) => (
              <li key={p.label} className="flex items-center justify-between gap-3 p-4">
                <Link href={`/contests/${contest.slug}/problem/${p.label}`} className="font-semibold hover:text-[#176b54]">{p.label}. {p.title}</Link>
                <span className="text-xs text-slate-500">{p.difficulty.toLowerCase()}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="after" className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 id="after" className="text-sm font-bold">Editorials and discussion</h2>
        {editorialsOpen ? (
          <p className="mt-1 text-sm text-slate-600">Editorials are open: each problem page includes its editorial and complexity analysis. Contest discussion threads arrive with the community features in Phase 6.</p>
        ) : (
          <p className="mt-1 text-sm text-slate-600">Editorials unlock when the contest ends. Contest discussion arrives with the community features in Phase 6.</p>
        )}
      </section>
    </div>
  );
}
