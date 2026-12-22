import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig } from "@/auth.config";
import { GATE_COOKIE, verifyGate } from "@/lib/portal/gate-cookie";
import { gateAction } from "@/lib/portal/gate-logic";
import { admissionRequired, localRegistrationAllowed, portalLoginUrl } from "@/lib/portal/config";

const { auth } = NextAuth(authConfig);

/**
 * Everything except the paths in portal/paths.ts needs a signed-in session. By default (user mode) visitors without one are
 * sent to Learn's own /login and may register at /register. In portal mode (LEARN_REQUIRE_ADMISSION=1) they are sent to the
 * CFRSI portal instead, and every request additionally needs a fresh gate cookie proving that the database-backed admission
 * check passed within the last two minutes; without one the request goes through /gate, which re-checks.
 * API routes are additionally enforced inside getSessionUser(), so they cannot be reached with a stale cookie either.
 */
export const middleware = auth(async (req) => {
  const { pathname, search } = req.nextUrl;
  const userId = req.auth?.user?.id;
  const action = gateAction({
    pathname, search, userId, admissionRequired: admissionRequired(), localRegistration: localRegistrationAllowed(),
    gateOk: userId ? await verifyGate(req.cookies.get(GATE_COOKIE)?.value, userId, process.env.AUTH_SECRET) : false,
  });
  switch (action.type) {
    case "allow": return;
    case "portal-login": return NextResponse.redirect(portalLoginUrl());
    case "local-login": { const url = req.nextUrl.clone(); url.pathname = "/login"; url.search = `?callbackUrl=${encodeURIComponent(action.next)}`; return NextResponse.redirect(url); }
    case "api-unauthenticated": return NextResponse.json({ error: { code: "UNAUTHENTICATED", message: admissionRequired() ? "Sign in through the CFRSI portal." : "Please sign in." } }, { status: 401 });
    case "gate": { const url = req.nextUrl.clone(); url.pathname = "/gate"; url.search = `?next=${encodeURIComponent(action.next)}`; return NextResponse.redirect(url); }
  }
});

export const config = {
  // Everything except Next's own static files and common public assets.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|images/|robots.txt|sitemap.xml).*)"],
};
