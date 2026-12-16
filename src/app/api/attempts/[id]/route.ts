import { NextResponse } from "next/server";
import { requireUser } from "@/lib/route";
import { getAttemptView } from "@/lib/quiz/service";
import { toErrorResponse } from "@/lib/service-error";

export const dynamic = "force-dynamic";

// While IN_PROGRESS this returns public questions only. Answers and explanations appear only after submission.
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await params;
    return NextResponse.json({ data: await getAttemptView(user.id, id) });
  } catch (e) {
    return toErrorResponse(e);
  }
}
