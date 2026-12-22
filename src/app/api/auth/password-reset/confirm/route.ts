import { NextResponse } from "next/server";
import { parseJsonBody, enforceRateLimit } from "@/lib/route";
import { resetPasswordSchema } from "@/lib/validation/auth";
import { confirmPasswordReset } from "@/lib/account/service";
import { clientIp } from "@/lib/client-ip";
import { toErrorResponse } from "@/lib/service-error";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    enforceRateLimit(`pwreset-confirm-ip:${clientIp(request)}`, 10, 15 * 60_000, "attempts");
    const { token, password } = await parseJsonBody(request, resetPasswordSchema);
    await confirmPasswordReset(token, password);
    return NextResponse.json({ data: { message: "Password updated. You can now log in." } });
  } catch (e) {
    return toErrorResponse(e);
  }
}
