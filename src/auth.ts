import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";

import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/password";
import { loginSchema } from "@/lib/validation/auth";
import { verifyAssertion } from "@/lib/portal/assertion";
import { authConfig } from "@/auth.config";

// Used to keep password verification timing similar when an account
// does not exist or does not have a password hash.
const DUMMY_HASH =
  "scrypt$32768$8$1$00000000000000000000000000000000$" +
  "00".repeat(64);

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,

  providers: [
    // Staff sign-in (instructors, administrators, moderators): email and password.
    // Students do not use this: they sign in through the CFRSI portal (see the "portal" provider below).
    Credentials({
      id: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },

      async authorize(raw) {
        const parsed = loginSchema.safeParse(raw);
        if (!parsed.success) return null;

        const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });

        // Always run a password verification so timing does not reveal whether the account exists.
        const valid = user?.passwordHash
          ? await verifyPassword(parsed.data.password, user.passwordHash)
          : await verifyPassword(parsed.data.password, DUMMY_HASH);

        // Same silent refusal for every failure: unknown account, wrong password, unverified email.
        if (!user || !valid || !user.passwordHash || !user.emailVerifiedAt) return null;

        return { id: user.id, email: user.email, name: user.name, role: user.role };
      },
    }),

    // Portal sign-in. The /sso route has ALREADY verified the portal's signed token and provisioned the account;
    // it passes a 30-second assertion signed with AUTH_SECRET. This provider will not sign in anyone without one.
    Credentials({
      id: "portal",
      credentials: { assertion: { label: "Assertion", type: "text" } },

      async authorize(raw) {
        const userId = verifyAssertion(raw?.assertion, process.env.AUTH_SECRET);
        if (!userId) return null;
        const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, email: true, name: true, role: true, suspendedAt: true } });
        if (!user || user.suspendedAt) return null;
        return { id: user.id, email: user.email, name: user.name, role: user.role };
      },
    }),
  ],
});
