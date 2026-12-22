import { NextResponse } from "next/server";
import { requireUser, parseJsonBody, enforceRateLimit } from "@/lib/route";
import { processExercise } from "@/lib/exercises/service";
import { exerciseCheckSchema } from "@/lib/validation/learning";
import { toErrorResponse } from "@/lib/service-error";

export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const user = await requireUser("Log in to check exercises.");
    enforceRateLimit(`exercise:${user.id}`, 60, 60_000, "exercise checks");
    const { slug } = await params;
    const { action, values } = await parseJsonBody(request, exerciseCheckSchema);
    return NextResponse.json({ data: await processExercise(user.id, slug, action, values) });
  } catch (e) {
    return toErrorResponse(e);
  }
}
