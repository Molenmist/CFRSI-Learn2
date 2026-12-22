import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/session";
import { getLeaderboard } from "@/lib/contest/service";
import { parseQuery } from "@/lib/route";
import { ServiceError, toErrorResponse } from "@/lib/service-error";

export const dynamic = "force-dynamic";

// Recomputed from stored submissions on every request, so it can never drift from the truth.
export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const { mode } = parseQuery(request.url, z.object({ mode: z.enum(["LIVE", "VIRTUAL"]).default("LIVE") }));
    const { slug } = await params;
    const user = await getSessionUser();
    const board = await getLeaderboard(slug, mode, user?.id ?? null);
    if (!board) throw new ServiceError(404, "NOT_FOUND", "Contest not found.");
    return NextResponse.json({ data: board });
  } catch (e) {
    return toErrorResponse(e);
  }
}
