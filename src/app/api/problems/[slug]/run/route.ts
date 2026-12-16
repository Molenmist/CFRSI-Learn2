import { NextResponse } from "next/server";
import { requireUser, parseJsonBody, enforceExecutionLimits } from "@/lib/route";
import { getProblemDetail } from "@/lib/problems";
import { runAgainstPublicTests } from "@/lib/judge/pipeline";
import { runSchema } from "@/lib/validation/practice";
import { ServiceError, toErrorResponse } from "@/lib/service-error";

export const dynamic = "force-dynamic";

// "Run" executes public tests only and stores nothing. Phase 3 adds per-IP limits and the sandboxed judge itself.
export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const user = await requireUser("Log in to run code.");
    enforceExecutionLimits(request, user.id, "run");
    const { slug } = await params;
    const { language, source } = await parseJsonBody(request, runSchema);
    const problem = await getProblemDetail(slug);
    if (!problem) throw new ServiceError(404, "NOT_FOUND", "Problem not found.");
    const outcome = await runAgainstPublicTests(problem.id, language, source);
    return NextResponse.json({ data: outcome });
  } catch (e) {
    return toErrorResponse(e);
  }
}
