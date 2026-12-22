import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { fetchPortalAccess } from "@/lib/portal/client";
import { graceSeconds, learnUrl, portalLoginUrl, recheckSeconds, ssoSecret } from "@/lib/portal/config";
import { GATE_COOKIE, GATE_TTL_SECONDS, signGate } from "@/lib/portal/gate-cookie";
import { safeNext } from "@/lib/portal/paths";
import { prismaStore } from "@/lib/portal/prisma-store";
import { refreshAccess } from "@/lib/portal/service";

export const dynamic = "force-dynamic";

/**
 * The authoritative admission check. Middleware sends a request here whenever the short-lived gate cookie is missing or
 * expired. Staff pass; a student passes only while the CFRSI portal confirms their admission (re-asked every few minutes).
 */
export async function GET(request: Request) {
  const id = (await auth())?.user?.id;
  if (!id) return NextResponse.redirect(portalLoginUrl());

  const secret = process.env.AUTH_SECRET;
  const decision = await refreshAccess(prismaStore, id, {
    recheckSeconds: recheckSeconds(), graceSeconds: graceSeconds(),
    fetchAccess: ssoSecret() ? (email) => fetchPortalAccess(email) : null,
  });

  if (!decision.allowed || !secret) {
    const res = NextResponse.redirect(new URL(`/not-admitted?reason=${decision.allowed ? "NOT_CONFIGURED" : decision.reason}`, learnUrl()));
    res.cookies.set(GATE_COOKIE, "", { path: "/", maxAge: 0 });
    return res;
  }
  const next = safeNext(new URL(request.url).searchParams.get("next"));
  const res = NextResponse.redirect(new URL(next, learnUrl()));
  res.cookies.set(GATE_COOKIE, await signGate(id, secret), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: GATE_TTL_SECONDS });
  return res;
}
