import Link from "next/link";
import { notFound } from "next/navigation";
import { getSessionUser } from "@/lib/session";
import { getLeaderboard } from "@/lib/contest/service";
import { AutoRefresh } from "@/components/contest/auto-refresh";

export const dynamic = "force-dynamic";

export default async function LeaderboardPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ mode?: string }> }) {
  const { slug } = await params;
  const { mode: rawMode } = await searchParams;
  const mode = rawMode === "VIRTUAL" ? "VIRTUAL" : "LIVE";
  const user = await getSessionUser();
  const board = await getLeaderboard(slug, mode, user?.id ?? null);
  if (!board) notFound();

  return (
    <div className="space-y-5">
      {!board.final && mode === "LIVE" && <AutoRefresh seconds={20} />}
      <Link href={`/contests/${slug}`} className="text-xs font-bold text-[#176b54]">← Contest</Link>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{mode === "LIVE" ? (board.final ? "Final results" : "Live leaderboard") : "Virtual leaderboard"}</h1>
        <nav className="flex gap-2 text-xs font-semibold" aria-label="Leaderboard type">
          <Link href={`/contests/${slug}/leaderboard`} className={`rounded-full border px-3 py-1 ${mode === "LIVE" ? "border-[#176b54] bg-emerald-50 text-[#176b54]" : "border-slate-300"}`}>Official</Link>
          <Link href={`/contests/${slug}/leaderboard?mode=VIRTUAL`} className={`rounded-full border px-3 py-1 ${mode === "VIRTUAL" ? "border-[#176b54] bg-emerald-50 text-[#176b54]" : "border-slate-300"}`}>Virtual runs</Link>
        </nav>
      </header>
      <p className="text-xs text-slate-500">Ranked by problems solved, then total penalty (minutes to each accepted solution plus {board.penaltyMinutes} minutes per earlier wrong attempt on that problem), then earlier last solve. Computed on the server from stored submissions. {mode === "VIRTUAL" && "Virtual runs never change the official standings."}</p>
      {board.rows.length === 0 ? (
        <p role="status" className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600">No participants yet.</p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500">
              <tr><th className="p-3">Rank</th><th className="p-3">Participant</th><th className="p-3">Solved</th><th className="p-3">Penalty</th>{board.labels.map((l) => <th key={l} className="p-3 text-center">{l}</th>)}</tr>
            </thead>
            <tbody>
              {board.rows.map((r, i) => (
                <tr key={i} className={`border-t border-slate-100 ${r.isYou ? "bg-emerald-50/60" : ""}`}>
                  <td className="p-3 font-semibold">{r.rank}</td>
                  <td className="p-3">{r.displayName}{r.isYou ? " (you)" : ""}</td>
                  <td className="p-3">{r.solved}</td>
                  <td className="p-3">{r.penalty}</td>
                  {board.labels.map((l) => {
                    const c = r.cells[l];
                    return (
                      <td key={l} className="p-3 text-center text-xs">
                        {c?.solved ? <span className="font-semibold text-[#176b54]">+{c.wrongAttempts > 0 ? c.wrongAttempts : ""} <span className="font-normal text-slate-500">({c.solvedAtMinute}m)</span></span> : c && c.wrongAttempts > 0 ? <span className="text-red-700">-{c.wrongAttempts}</span> : <span className="text-slate-300">·</span>}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
