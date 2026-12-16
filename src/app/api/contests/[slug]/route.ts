import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/session";
import { getContestPage } from "@/lib/contest/service";
import { ServiceError, toErrorResponse } from "@/lib/service-error";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await params;
    const user = await getSessionUser();
    const page = await getContestPage(slug, user?.id ?? null);
    if (!page) throw new ServiceError(404, "NOT_FOUND", "Contest not found.");
    const { contest, ...rest } = page;
    const { id: _id, ...publicContest } = contest;
    return NextResponse.json({ data: { contest: publicContest, ...rest, serverTime: rest.now } });
  } catch (e) {
    return toErrorResponse(e);
  }
}
