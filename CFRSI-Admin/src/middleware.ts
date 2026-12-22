import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig } from "@/auth.config";

const { auth } = NextAuth(authConfig);

/**
 * The admin app is for staff only. Everything except /login and the auth endpoints needs a signed-in session whose role is
 * not STUDENT. This is a coarse edge check from the session token; every page and API route re-checks the role and the
 * specific permission against the database (src/lib/permissions.ts, src/lib/session.ts).
 */
export const middleware = auth((req) => {
  const { pathname, search } = req.nextUrl;
  if (pathname === "/login" || pathname.startsWith("/api/auth/")) return;
  const user = req.auth?.user;
  const isStaff = !!user && user.role !== "STUDENT";
  if (isStaff) return;
  if (pathname.startsWith("/api/")) return NextResponse.json({ error: { code: "UNAUTHENTICATED", message: "Staff sign-in required." } }, { status: 401 });
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = user ? "?error=staff-only" : `?callbackUrl=${encodeURIComponent(pathname + search)}`;
  return NextResponse.redirect(url);
});

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|images/|robots.txt).*)"] };
