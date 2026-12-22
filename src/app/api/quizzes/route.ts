import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/session";
import { listQuizzes } from "@/lib/quiz/service";
import { parseQuery } from "@/lib/route";
import { toErrorResponse } from "@/lib/service-error";

export const dynamic = "force-dynamic";

// Lists published quizzes or assessments. Questions, answers and explanations are never part of this response.
export async function GET(request: Request) {
  try {
    const { kind } = parseQuery(request.url, z.object({ kind: z.enum(["QUIZ", "ASSESSMENT"]).default("QUIZ") }));
    const user = await getSessionUser();
    return NextResponse.json({ data: await listQuizzes(kind, user?.id ?? null) });
  } catch (e) {
    return toErrorResponse(e);
  }
}
