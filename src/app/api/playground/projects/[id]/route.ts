import { NextResponse } from "next/server";
import { requireUser, parseJsonBody } from "@/lib/route";
import { saveProjectSchema } from "@/lib/validation/playground";
import { deleteProject, getOwnProject, updateProject } from "@/lib/playground/service";
import { toErrorResponse } from "@/lib/service-error";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

export async function GET(_r: Request, { params }: Ctx) {
  try {
    const user = await requireUser();
    return NextResponse.json({ data: await getOwnProject(user.id, (await params).id) });
  } catch (e) {
    return toErrorResponse(e);
  }
}

export async function PUT(request: Request, { params }: Ctx) {
  try {
    const user = await requireUser();
    const body = await parseJsonBody(request, saveProjectSchema);
    return NextResponse.json({ data: await updateProject(user.id, (await params).id, body) });
  } catch (e) {
    return toErrorResponse(e);
  }
}

export async function DELETE(_r: Request, { params }: Ctx) {
  try {
    const user = await requireUser();
    await deleteProject(user.id, (await params).id);
    return NextResponse.json({ data: { deleted: true } });
  } catch (e) {
    return toErrorResponse(e);
  }
}
