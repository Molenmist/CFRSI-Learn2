import { NextResponse } from "next/server";
import { signIn } from "@/auth";
import { clientIp } from "@/lib/client-ip";
import { rateLimit } from "@/lib/rate-limit";
import { signAssertion } from "@/lib/portal/assertion";
import { learnUrl, portalLoginUrl, ssoSecret } from "@/lib/portal/config";
import { GATE_COOKIE, GATE_TTL_SECONDS, signGate } from "@/lib/portal/gate-cookie";
import { prismaStore } from "@/lib/portal/prisma-store";
import { signInFromPortal, type SignInFailure } from "@/lib/portal/service";

export const dynamic = "force-dynamic";

const REASON: Record<SignInFailure, string> = {
  NOT_CONFIGURED: "NOT_CONFIGURED", MALFORMED: "SIGN_IN_FAILED", BAD_SIGNATURE: "SIGN_IN_FAILED", EXPIRED: "LINK_EXPIRED", NOT_YET_VALID: "SIGN_IN_FAILED",
  WRONG_ISSUER: "SIGN_IN_FAILED", TOO_LONG_LIVED: "SIGN_IN_FAILED", NOT_ADMITTED: "NOT_ADMITTED", REPLAYED: "REPLAYED", ACCOUNT_CONFLICT: "ACCOUNT_CONFLICT",
  SUSPENDED: "SUSPENDED", UNKNOWN_PROGRAM: "SIGN_IN_FAILED",
};
const go = (path: string) => NextResponse.redirect(new URL(path, learnUrl()), 303);

/** Opening this address directly (not from the portal) just sends the visitor to the portal to sign in. */
export async function GET() {
  return NextResponse.redirect(portalLoginUrl(), 303);
}

/**
 * The CFRSI portal posts a one-time signed token here when an ADMITTED student clicks "Open CFRSI Learn".
 * Nothing but that token can sign a student in: there is no password, and Learn has no sign-up of its own.
 */
export async function POST(request: Request) {
  if (!rateLimit(`sso:${clientIp(request)}`, 30, 60_000).allowed) return go("/not-admitted?reason=SIGN_IN_FAILED");

  let token = "";
  try { token = String((await request.formData()).get("token") ?? ""); } catch { return go("/not-admitted?reason=SIGN_IN_FAILED"); }

  const result = await signInFromPortal(prismaStore, token, { secret: ssoSecret() });
  if (!result.ok) return go(`/not-admitted?reason=${REASON[result.code]}`);

  const authSecret = process.env.AUTH_SECRET;
  if (!authSecret) return go("/not-admitted?reason=NOT_CONFIGURED");

  try {
    await signIn("portal", { assertion: signAssertion(result.user.id, authSecret), redirect: false });
  } catch {
    return go("/not-admitted?reason=SIGN_IN_FAILED");
  }
  const response = go("/dashboard");
  response.cookies.set(GATE_COOKIE, await signGate(result.user.id, authSecret), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: GATE_TTL_SECONDS });
  return response;
}
