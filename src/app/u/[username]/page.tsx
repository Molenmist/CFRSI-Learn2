import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getStats } from "@/lib/gamification/service";
import { BADGES, levelForXp } from "@/lib/gamification/rules";

export const dynamic = "force-dynamic";

// Public profile. Private profiles and suspended accounts do not exist as far as visitors can tell. No email is shown.
export default async function PublicProfile({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const u = await prisma.user.findFirst({ where: { username: { equals: username, mode: "insensitive" }, profileVisibility: "PUBLIC", suspendedAt: null }, select: { id: true, username: true, name: true, bio: true, skills: true } });
  if (!u) notFound();
  const [stats, badges] = await Promise.all([getStats(u.id), prisma.userBadge.findMany({ where: { userId: u.id }, select: { code: true } })]);
  const owned = new Set(badges.map((b) => b.code));
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl font-bold">{u.name ?? u.username}</h1><p className="text-sm text-slate-500">@{u.username} · Level {levelForXp(stats.totalXp).level} · {stats.totalXp} XP</p>
      {u.bio && <p className="text-sm text-slate-700">{u.bio}</p>}
      {Array.isArray(u.skills) && u.skills.length > 0 && <p className="text-xs text-slate-600">{(u.skills as string[]).join(" · ")}</p>}
      <ul className="flex flex-wrap gap-2">{BADGES.filter((b) => owned.has(b.code)).map((b) => <li key={b.code} className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-[#176b54]">🏅 {b.name}</li>)}</ul>
    </div>
  );
}
