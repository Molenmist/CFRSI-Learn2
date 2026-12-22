// Edge-safe configuration. Must NOT import Prisma. Used by middleware.
import type { NextAuthConfig } from "next-auth";

// The learner app has no staff areas: administrators and instructors use the separate admin app. Every API route
// and page still checks the signed-in user on the SERVER (see getSessionUser); this config only carries the session.

export const authConfig = {
  session: { strategy: "jwt", maxAge: 60 * 60 * 12 }, // 12 hours; admission is re-confirmed far more often than that by the gate
  pages: { signIn: "/login" },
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
