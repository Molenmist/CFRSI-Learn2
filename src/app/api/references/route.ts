import { NextResponse } from "next/server";
import { parseQuery } from "@/lib/route";
import { docSearchSchema } from "@/lib/validation/learning";
import { searchDocs } from "@/lib/docs/service";
import { toErrorResponse } from "@/lib/service-error";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const q = parseQuery(request.url, docSearchSchema);
    return NextResponse.json({ data: await searchDocs(q) });
  } catch (e) {
    return toErrorResponse(e);
  }
}
