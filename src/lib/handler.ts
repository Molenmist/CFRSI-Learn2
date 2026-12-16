import { NextResponse } from "next/server";
import { toErrorResponse } from "@/lib/service-error";

/**
 * Wraps a route body: any ServiceError becomes the standard error response, anything else becomes a generic 500
 * that reveals nothing, and a returned value is sent as { data }.
 */
export function api<P = Record<string, string>>(fn: (req: Request, params: P) => Promise<unknown>, status = 200) {
  return async (req: Request, ctx: { params: Promise<P> }) => {
    try {
      const data = await fn(req, await ctx.params);
      return NextResponse.json({ data }, { status });
    } catch (e) {
      return toErrorResponse(e);
    }
  };
}
