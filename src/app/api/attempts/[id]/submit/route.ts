import { NextResponse } from "next/server";
import { requireUser, parseJsonBody, enforceRateLimit } from "@/lib/route";
import { submitAttempt } from "@/lib/quiz/service";
import { submitAnswersSchema } from "@/lib/validation/learning";
import { toErrorResponse } from "@/lib/service-error";

export const dynamic = "force-dynamic";

// Scoring happens here, on the server. The client never sends or computes a score.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    enforceRateLimit(`quiz-submit:${user.id}`, 30, 60_000, "submissions");
    const { id } = await params;
    const { answers } = await parseJsonBody(request, submitAnswersSchema);
    return NextResponse.json({ data: await submitAttempt(user.id, id, answers) });
  } catch (e) {
    return toErrorResponse(e);
  }
}
