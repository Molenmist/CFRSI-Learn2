import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/session";
import { listProblems } from "@/lib/problems";
import { parseQuery } from "@/lib/route";
import { problemListSchema } from "@/lib/validation/practice";
import { toErrorResponse } from "@/lib/service-error";

export const dynamic = "force-dynamic";

// Published problems only, minus problems that belong to a contest that has not ended. No test data is returned.
export async function GET(request: Request) {
  try {
    const filters = parseQuery(request.url, problemListSchema);
    const user = await getSessionUser();
    return NextResponse.json({ data: await listProblems(filters, user?.id ?? null) });
  } catch (e) {
    return toErrorResponse(e);
  }
}
