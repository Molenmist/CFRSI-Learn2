// Edge-safe configuration. Must NOT import Prisma. Used by middleware.
import type { NextAuthConfig } from "next-auth";

// This is the staff-only admin app. Learners use the separate learner app. Every API route
// and page still checks the signed-in user on the SERVER (see getSessionUser); middleware.ts keeps non-staff out.

export const authConfig = {
  session: { strategy: "jwt", maxAge: 60 * 60 * 12 }, // 12 hours; admission is re-confirmed far more often than that by the gate
  pages: { signIn: "/login" },
  // Browsers share cookies between ports on the same host (localhost:3000 and localhost:3001), so the admin app uses its
  // own cookie names. Otherwise signing in to one app would overwrite the other app's session.
  cookies: {
    sessionToken: { name: "cfrsi-admin.session-token", options: { httpOnly: true, sameSite: "lax", path: "/", secure: process.env.NODE_ENV === "production" } },
    callbackUrl: { name: "cfrsi-admin.callback-url", options: { sameSite: "lax", path: "/", secure: process.env.NODE_ENV === "production" } },
    csrfToken: { name: "cfrsi-admin.csrf-token", options: { httpOnly: true, sameSite: "lax", path: "/", secure: process.env.NODE_ENV === "production" } },
  },
  providers: [], // providers are added in auth.ts (they need Prisma)
  callbacks: {
    // Who may enter at all is decided in middleware.ts (sign-in, and portal admission when that mode is switched on).
    authorized() {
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
