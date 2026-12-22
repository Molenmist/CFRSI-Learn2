import { NextResponse } from "next/server";
import { awardXp } from "@/lib/gamification/service";
import { applyProgress, progressSchema, summarize } from "@/lib/learning/progress";
import { prismaProgressStore } from "@/lib/learning/progress-store";
import { enforceRateLimit, parseJsonBody, requireUser } from "@/lib/route";
import { toErrorResponse } from "@/lib/service-error";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/** Progress through the built-in interactive lessons: completion, current and next lesson, time studied, saved lessons. */
export async function GET() {
  try {
    const user = await requireUser("Log in to see your progress.");
    const [rows, saved] = await Promise.all([
      prismaProgressStore.list(user.id),
      prisma.bookmark.findMany({ where: { userId: user.id, itemType: "BUILTIN" }, select: { itemId: true } }),
    ]);
    return NextResponse.json({ data: { ...summarize(rows), saved: saved.map((s: { itemId: string }) => s.itemId) } });
  } catch (e) {
    return toErrorResponse(e);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser("Log in to save your progress.");
    enforceRateLimit(`progress:${user.id}`, 90, 60_000, "progress updates");
    const input = await parseJsonBody(request, progressSchema);
    const row = await applyProgress(prismaProgressStore, user.id, input, { awardXp });
    return NextResponse.json({ data: { slug: row.slug, completed: row.completedAt !== null, secondsSpent: row.secondsSpent } });
  } catch (e) {
    return toErrorResponse(e);
  }
}
