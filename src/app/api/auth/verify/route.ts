import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { consumeToken } from "@/lib/tokens";
import { appUrl } from "@/lib/email";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("token") ?? "";
  if (token.length < 20 || token.length > 200) {
    return NextResponse.redirect(appUrl("/login?verified=invalid"));
  }
  const userId = await consumeToken(token, "EMAIL_VERIFICATION");
  if (!userId) return NextResponse.redirect(appUrl("/login?verified=invalid"));

  await prisma.user.update({ where: { id: userId }, data: { emailVerifiedAt: new Date() } });
  return NextResponse.redirect(appUrl("/login?verified=1"));
}
