import { NextResponse } from "next/server";
import { requireUser, parseJsonBody } from "@/lib/route";
import { saveProjectSchema } from "@/lib/validation/playground";
import { createProject, listProjects } from "@/lib/playground/service";
import { toErrorResponse } from "@/lib/service-error";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireUser("Log in to see your projects.");
    return NextResponse.json({ data: await listProjects(user.id) });
  } catch (e) {
    return toErrorResponse(e);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser("Log in to save projects.");
    const body = await parseJsonBody(request, saveProjectSchema);
    return NextResponse.json({ data: await createProject(user.id, body) }, { status: 201 });
  } catch (e) {
    return toErrorResponse(e);
  }
}
