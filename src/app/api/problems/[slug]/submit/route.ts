import { NextResponse } from "next/server";
import { requireUser, parseJsonBody, enforceExecutionLimits } from "@/lib/route";
import { getProblemDetail } from "@/lib/problems";
import { submitSolution } from "@/lib/judge/pipeline";
import { submitSchema } from "@/lib/validation/practice";
import { ServiceError, toErrorResponse } from "@/lib/service-error";

export const dynamic = "force-dynamic";

// "Submit" runs public and hidden tests. The response carries verdicts and per-test timings, never hidden data.
export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const user = await requireUser("Log in to submit solutions.");
    enforceExecutionLimits(request, user.id, "submit");
    const { slug } = await params;
    const { language, source } = await parseJsonBody(request, submitSchema);
    const problem = await getProblemDetail(slug);
    if (!problem) throw new ServiceError(404, "NOT_FOUND", "Problem not found.");
    const { submissionId, outcome } = await submitSolution({ userId: user.id, problemId: problem.id, language, source });
    return NextResponse.json({ data: { submissionId, ...outcome } }, { status: 201 });
  } catch (e) {
    return toErrorResponse(e);
  }
}
