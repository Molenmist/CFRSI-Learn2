import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/session";
import { getRoadmap } from "@/lib/roadmap/service";
import { toErrorResponse } from "@/lib/service-error";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await getSessionUser();
    return NextResponse.json({ data: await getRoadmap(user?.id ?? null) });
  } catch (e) {
    return toErrorResponse(e);
  }
}
