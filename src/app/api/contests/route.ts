import { NextResponse } from "next/server";
import { listContests } from "@/lib/contest/service";
import { toErrorResponse } from "@/lib/service-error";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json({ data: await listContests() });
  } catch (e) {
    return toErrorResponse(e);
  }
}
