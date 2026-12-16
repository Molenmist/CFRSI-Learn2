import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser, parseQuery } from "@/lib/route";
import { computeProblemStats } from "@/lib/judge/stats";
import { toErrorResponse } from "@/lib/service-error";

export const dynamic = "force-dynamic";

const querySchema = z.object({ page: z.coerce.number().int().min(1).max(1000).default(1), pageSize: z.coerce.number().int().min(1).max(50).default(20) });

// The caller's own submission history and statistics. Source code is only returned by /api/submissions/[id].
export async function GET(request: Request) {
  try {
    const user = await requireUser("Log in to see your submissions.");
    const { page, pageSize } = parseQuery(request.url, querySchema);
    const [total, rows, all] = await Promise.all([
      prisma.submission.count({ where: { userId: user.id } }),
      prisma.submission.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: { id: true, language: true, status: true, runtimeMs: true, memoryKb: true, passedTests: true, totalTests: true, createdAt: true, problem: { select: { slug: true, title: true } } },
      }),
      prisma.submission.findMany({ where: { userId: user.id }, select: { problemId: true, status: true }, take: 5000, orderBy: { createdAt: "desc" } }),
    ]);
    const stats = computeProblemStats(all);
    return NextResponse.json({
      data: {
        items: rows,
        page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)),
        stats: { totalSubmissions: stats.totalSubmissions, acceptedSubmissions: stats.acceptedSubmissions, accuracyPercent: stats.accuracyPercent, problemsSolved: stats.solvedProblemIds.length },
      },
    });
  } catch (e) {
    return toErrorResponse(e);
  }
}
