import { pageUser } from "@/lib/page-auth";
import { getAchievements } from "@/lib/gamification/service";
import { ProgressBar } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function AchievementsPage() {
  const user = await pageUser();
  const a = await getAchievements(user.id);
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Achievements</h1>
      <section className="grid gap-4 sm:grid-cols-4">
        {[["Level", a.level.level], ["Total XP", a.stats.totalXp], ["Current streak", `${a.stats.streakCurrent} days`], ["Longest streak", `${a.stats.streakLongest} days`]].map(([l, v]) => <div key={String(l)} className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-xs font-semibold text-slate-500">{l}</p><p className="mt-2 text-2xl font-bold">{v}</p></div>)}
      </section>
      <section className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-sm font-semibold">Progress to level {a.level.level + 1}: {a.stats.totalXp - a.level.current} / {a.level.next - a.level.current} XP</p><div className="mt-2"><ProgressBar value={a.level.progressPercent} /></div><p className="mt-2 text-xs text-slate-500">XP is calculated on the server from your completed lessons, exercises, quizzes, problems, projects and certificates. Each counts once.</p></section>
      <section aria-labelledby="ch" className="space-y-3"><h2 id="ch" className="text-lg font-bold">Challenges</h2>
        <div className="grid gap-4 md:grid-cols-2">{a.challenges.map((c) => <div key={c.id} className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-xs font-bold tracking-widest text-[#176b54]">{c.period.toUpperCase()}</p><p className="font-semibold">{c.title}</p><p className="mt-1 text-xs text-slate-500">{c.done} / {c.target} · +{c.xp} XP{c.complete ? " · completed" : ""}</p><div className="mt-2"><ProgressBar value={Math.round((c.done / c.target) * 100)} /></div></div>)}</div></section>
      <section aria-labelledby="bd" className="space-y-3"><h2 id="bd" className="text-lg font-bold">Badges</h2>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{a.badges.map((b) => <li key={b.code} className={`rounded-2xl border p-4 ${b.earned ? "border-emerald-300 bg-emerald-50" : "border-slate-200 bg-white opacity-70"}`}><p className="font-semibold">{b.earned ? "🏅 " : "🔒 "}{b.name}</p><p className="text-xs text-slate-600">{b.description}</p></li>)}</ul></section>
    </div>
  );
}
