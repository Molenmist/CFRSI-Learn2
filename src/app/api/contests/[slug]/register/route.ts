import { NextResponse } from "next/server";
import { requireUser } from "@/lib/route";
import { registerForContest } from "@/lib/contest/service";
import { toErrorResponse } from "@/lib/service-error";

export const dynamic = "force-dynamic";

export async function POST(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const user = await requireUser("Log in to register for contests.");
    const { slug } = await params;
    await registerForContest(user.id, slug);
    return NextResponse.json({ data: { slug, registered: true } }, { status: 201 });
  } catch (e) {
    return toErrorResponse(e);
  }
}
