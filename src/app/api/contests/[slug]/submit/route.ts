import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser, parseJsonBody, enforceExecutionLimits } from "@/lib/route";
import { resolveContestSubmission } from "@/lib/contest/service";
import { submitSolution } from "@/lib/judge/pipeline";
import { runSchema } from "@/lib/validation/practice";
import { toErrorResponse } from "@/lib/service-error";

export const dynamic = "force-dynamic";

const bodySchema = runSchema.extend({ label: z.string().trim().min(1).max(3) }).strict();

// The deadline is decided by the server clock at the moment the request is received.
// The client sends code only. It never sends a score, a time or a verdict.
export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const receivedAt = new Date();
    const user = await requireUser("Log in to submit.");
    enforceExecutionLimits(request, user.id, "submit");
    const { slug } = await params;
    const { language, source, label } = await parseJsonBody(request, bodySchema);
    const target = await resolveContestSubmission(user.id, slug, label, receivedAt);
    const { submissionId, outcome } = await submitSolution({
      userId: user.id, problemId: target.problemId, language, source,
      contest: { id: target.contestId, mode: target.mode }, receivedAt,
    });
    return NextResponse.json({ data: { submissionId, mode: target.mode, ...outcome } }, { status: 201 });
  } catch (e) {
    return toErrorResponse(e);
  }
}
