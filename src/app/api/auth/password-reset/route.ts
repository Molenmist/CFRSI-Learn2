import { NextResponse } from "next/server";
import { parseJsonBody, enforceRateLimit } from "@/lib/route";
import { requestPasswordResetSchema } from "@/lib/validation/auth";
import { requestPasswordReset } from "@/lib/account/service";
import { clientIp } from "@/lib/client-ip";
import { toErrorResponse } from "@/lib/service-error";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    enforceRateLimit(`pwreset-ip:${clientIp(request)}`, 5, 15 * 60_000, "password reset requests");
    const { email } = await parseJsonBody(request, requestPasswordResetSchema);
    enforceRateLimit(`pwreset:${email}`, 3, 15 * 60_000, "password reset requests");
    await requestPasswordReset(email);
    return NextResponse.json({ data: { message: "If an account exists for that email, a reset link has been sent." } }, { status: 202 });
  } catch (e) {
    return toErrorResponse(e);
  }
}
