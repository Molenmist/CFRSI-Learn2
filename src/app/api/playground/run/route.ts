import { NextResponse } from "next/server";
import { requireUser, parseJsonBody, enforceExecutionLimits } from "@/lib/route";
import { runPlaygroundSchema } from "@/lib/validation/playground";
import { runPlayground } from "@/lib/playground/service";
import { toErrorResponse } from "@/lib/service-error";

export const dynamic = "force-dynamic";

// Runs a project in the sandboxed judge. Size limits come from the schema (64 KB of files, 64 KB of input).
// The web app itself never executes the code.
export async function POST(request: Request) {
  try {
    const user = await requireUser("Log in to run code.");
    enforceExecutionLimits(request, user.id, "playground");
    const body = await parseJsonBody(request, runPlaygroundSchema);
    return NextResponse.json({ data: await runPlayground(body) });
  } catch (e) {
    return toErrorResponse(e);
  }
}
