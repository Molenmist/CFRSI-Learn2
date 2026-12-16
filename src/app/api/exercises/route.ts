import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/session";
import { listExercises } from "@/lib/exercises/service";
import { toErrorResponse } from "@/lib/service-error";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await getSessionUser();
    return NextResponse.json({ data: await listExercises(user?.id ?? null) });
  } catch (e) {
    return toErrorResponse(e);
  }
}
