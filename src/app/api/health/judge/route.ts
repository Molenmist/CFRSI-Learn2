import { NextResponse } from "next/server";
import { checkJudge } from "@/lib/judge/health";

export const dynamic = "force-dynamic";

// Separate from /api/health so the web container's own health check never depends on the judge.
export async function GET() {
  const r = await checkJudge();
  return NextResponse.json({ judge: r.status, tokenConfigured: r.tokenConfigured }, { status: r.status === "ok" || r.status === "not_configured" ? 200 : 503 });
}
