import { NextResponse } from "next/server";
import { requireUser, parseJsonBody, enforceRateLimit } from "@/lib/route";
import { recordTabSwitch } from "@/lib/quiz/service";
import { attemptEventSchema } from "@/lib/validation/learning";
import { toErrorResponse } from "@/lib/service-error";

export const dynamic = "force-dynamic";

// Records that the learner left the tab. The count is informational and never triggers a penalty.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    enforceRateLimit(`attempt-event:${user.id}`, 120, 60_000, "events");
    const { id } = await params;
    await parseJsonBody(request, attemptEventSchema);
    const recorded = await recordTabSwitch(user.id, id);
    return NextResponse.json({ data: { recorded } });
  } catch (e) {
    return toErrorResponse(e);
  }
}
