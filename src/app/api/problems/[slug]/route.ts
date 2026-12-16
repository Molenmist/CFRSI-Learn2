import { NextResponse } from "next/server";
import { getProblemDetail } from "@/lib/problems";
import { ServiceError, toErrorResponse } from "@/lib/service-error";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await params;
    const problem = await getProblemDetail(slug);
    if (!problem) throw new ServiceError(404, "NOT_FOUND", "Problem not found.");
    const { id: _id, ...publicProblem } = problem;
    return NextResponse.json({ data: publicProblem });
  } catch (e) {
    return toErrorResponse(e);
  }
}
