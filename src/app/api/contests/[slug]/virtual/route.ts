import { NextResponse } from "next/server";
import { requireUser } from "@/lib/route";
import { startVirtualRun } from "@/lib/contest/service";
import { toErrorResponse } from "@/lib/service-error";

export const dynamic = "force-dynamic";

// Starts the caller's own timer for a replay of a finished contest. One virtual run per user per contest.
export async function POST(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const user = await requireUser("Log in to start a virtual run.");
    const { slug } = await params;
    await startVirtualRun(user.id, slug);
    return NextResponse.json({ data: { slug, started: true } }, { status: 201 });
  } catch (e) {
    return toErrorResponse(e);
  }
}
