import { NextResponse } from "next/server";
import { requireUser, parseJsonBody } from "@/lib/route";
import { shareSchema } from "@/lib/validation/playground";
import { setSharing } from "@/lib/playground/service";
import { toErrorResponse } from "@/lib/service-error";

export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { enabled } = await parseJsonBody(request, shareSchema);
    return NextResponse.json({ data: await setSharing(user.id, (await params).id, enabled) });
  } catch (e) {
    return toErrorResponse(e);
  }
}
