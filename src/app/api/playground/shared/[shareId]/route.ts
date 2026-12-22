import { NextResponse } from "next/server";
import { enforceRateLimit, clientIp } from "@/lib/route";
import { shareIdParam } from "@/lib/validation/playground";
import { getSharedProject } from "@/lib/playground/service";
import { ServiceError, toErrorResponse } from "@/lib/service-error";

export const dynamic = "force-dynamic";

// Public read of a shared project by its unguessable id.
export async function GET(request: Request, { params }: { params: Promise<{ shareId: string }> }) {
  try {
    enforceRateLimit(`shared-ip:${clientIp(request)}`, 120, 60_000, "requests");
    const { shareId } = await params;
    if (!shareIdParam.safeParse(shareId).success) throw new ServiceError(404, "NOT_FOUND", "Shared project not found.");
    const project = await getSharedProject(shareId);
    if (!project) throw new ServiceError(404, "NOT_FOUND", "Shared project not found.");
    return NextResponse.json({ data: project });
  } catch (e) {
    return toErrorResponse(e);
  }
}
