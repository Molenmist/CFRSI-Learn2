// Edge-safe configuration. Must NOT import Prisma. Used by middleware.
import type { NextAuthConfig } from "next-auth";

// Coarse, edge-only gate based on the role stored in the session token. It is NOT the authority: every page and API
// route re-checks permissions against the role in the database (src/lib/permissions.ts), so a stale token never grants access.
const STAFF_ROLES = ["ADMIN", "SUPER_ADMIN", "MODERATOR", "CONTENT_MANAGER"];
const INSTRUCTOR_ROLES = ["INSTRUCTOR", "ADMIN", "SUPER_ADMIN"];
const PROTECTED_PREFIXES = ["/dashboard", "/profile", "/progress", "/settings", "/admin", "/instructor", "/notifications", "/achievements", "/certificates", "/projects/review", "/community/new", "/materials"];

export const authConfig = {
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  providers: [], // providers are added in auth.ts (they need Prisma)
  callbacks: {
    authorized({ auth, request: { nextUrl } }) {
      const path = nextUrl.pathname;
      const isProtected = PROTECTED_PREFIXES.some((p) => path === p || path.startsWith(p + "/"));
      if (!isProtected) return true;
      if (!auth?.user) return false; // NextAuth redirects to /login
      if ((path === "/admin" || path.startsWith("/admin/")) && !STAFF_ROLES.includes(auth.user.role)) {
        return Response.redirect(new URL("/dashboard?forbidden=1", nextUrl));
      }
      if ((path === "/instructor" || path.startsWith("/instructor/")) && !INSTRUCTOR_ROLES.includes(auth.user.role)) {
        return Response.redirect(new URL("/dashboard?forbidden=1", nextUrl));
      }
      return true;
    },
    jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
      }
      return token;
    },
    session({ session, token }) {
      session.user.id = token.id as string;
      session.user.role = token.role as string;
      return session;
    },
  },
} satisfies NextAuthConfig;
