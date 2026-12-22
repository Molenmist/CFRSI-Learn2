import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";

import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/password";
import { loginSchema } from "@/lib/validation/auth";
import { authConfig } from "@/auth.config";

// Keeps password-verification timing similar when an account does not exist or has no password hash.
const DUMMY_HASH = "scrypt$32768$8$1$00000000000000000000000000000000$" + "00".repeat(64);

/** Staff sign-in only. Learner (STUDENT) accounts cannot sign in to the admin app. */
export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      id: "credentials",
      credentials: { email: { label: "Email", type: "email" }, password: { label: "Password", type: "password" } },
      async authorize(raw) {
        const parsed = loginSchema.safeParse(raw);
        if (!parsed.success) return null;
        const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });
        const valid = user?.passwordHash ? await verifyPassword(parsed.data.password, user.passwordHash) : await verifyPassword(parsed.data.password, DUMMY_HASH);
        // One silent refusal for every failure: unknown account, wrong password, unverified email, suspended, or not staff.
        if (!user || !valid || !user.passwordHash || !user.emailVerifiedAt || user.suspendedAt || user.role === "STUDENT") return null;
        return { id: user.id, email: user.email, name: user.name, role: user.role };
      },
    }),
  ],
});
