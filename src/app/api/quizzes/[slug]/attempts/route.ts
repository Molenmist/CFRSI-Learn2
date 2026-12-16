import { NextResponse } from "next/server";
import { requireUser, enforceRateLimit } from "@/lib/route";
import { startAttempt } from "@/lib/quiz/service";
import { toErrorResponse } from "@/lib/service-error";

export const dynamic = "force-dynamic";

// Starts a new attempt, or resumes the open one. Returns questions WITHOUT answers or explanations.
export async function POST(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const user = await requireUser("Log in to take quizzes.");
    enforceRateLimit(`quiz-start:${user.id}`, 20, 60_000, "quiz starts");
    const { slug } = await params;
    const started = await startAttempt(user.id, slug);
    return NextResponse.json({ data: started }, { status: started.resumed ? 200 : 201 });
  } catch (e) {
    return toErrorResponse(e);
  }
}
