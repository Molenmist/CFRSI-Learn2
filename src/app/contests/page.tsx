import Link from "next/link";
import { listContests } from "@/lib/contest/service";

export const dynamic = "force-dynamic";
const PHASE: Record<string, string> = { UPCOMING: "bg-sky-50 text-sky-800", RUNNING: "bg-emerald-50 text-[#176b54]", ENDED: "bg-slate-100 text-slate-600" };
const fmt = (d: Date) => d.toLocaleString("en-GB", { timeZone: "UTC", dateStyle: "medium", timeStyle: "short" }) + " UTC";

export default async function ContestsPage() {
  const contests = await listContests();
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold">Contests</h1>
        <p className="mt-1 text-sm text-slate-500">Timed problem sets. Rank is decided by problems solved, then total penalty time. Finished contests can be replayed as a virtual run or practised freely.</p>
      </header>
      {contests.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600">No contests are scheduled. Run the seed script to load the starter contests.</p>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {contests.map((c) => (
            <li key={c.slug} className="rounded-2xl border border-slate-200 bg-white p-5">
              <span className={`rounded-lg px-2 py-1 text-xs font-semibold ${PHASE[c.phase]}`}>{c.phase === "RUNNING" ? "Live now" : c.phase === "UPCOMING" ? "Upcoming" : "Finished"}</span>
              <Link href={`/contests/${c.slug}`} className="mt-3 block text-lg font-bold hover:text-[#176b54]">{c.title}</Link>
              <p className="mt-2 text-sm text-slate-600">{c.description}</p>
              <p className="mt-3 text-xs text-slate-500">{fmt(c.startsAt)} → {fmt(c.endsAt)} · {c.problemCount} problems</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
