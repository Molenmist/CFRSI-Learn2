import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/route";
import { ServiceError, toErrorResponse } from "@/lib/service-error";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const s = await prisma.submission.findUnique({
      where: { id },
      select: { id: true, userId: true, language: true, sourceCode: true, status: true, runtimeMs: true, memoryKb: true, passedTests: true, totalTests: true, testResults: true, createdAt: true, problem: { select: { slug: true, title: true } } },
    });
    // 404 for other people's submissions so ids cannot be probed.
    if (!s || s.userId !== user.id) throw new ServiceError(404, "NOT_FOUND", "Submission not found.");
    const { userId: _userId, ...own } = s;
    return NextResponse.json({ data: own });
  } catch (e) {
    return toErrorResponse(e);
  }
}
