<<<<<<< HEAD

import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";

=======
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
>>>>>>> origin/main
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/password";
import { loginSchema } from "@/lib/validation/auth";
import { authConfig } from "@/auth.config";

<<<<<<< HEAD
// Used to keep password verification timing similar when an account
// does not exist or does not have a password hash.
const DUMMY_HASH =
  "scrypt$32768$8$1$00000000000000000000000000000000$" +
  "00".repeat(64);

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,

  providers: [
    Credentials({
      credentials: {
        email: {
          label: "Email",
          type: "email",
        },
        password: {
          label: "Password",
          type: "password",
        },
      },

      async authorize(raw) {
        console.log(
          "[LOGIN DEBUG] Received fields:",
          Object.keys(raw ?? {})
        );

        // Validate submitted credentials.
        const parsed = loginSchema.safeParse(raw);

        if (!parsed.success) {
          console.log(
            "[LOGIN DEBUG] Validation failed:",
            parsed.error.issues
          );
          return null;
        }

        console.log("[LOGIN DEBUG] Validation passed");

        // Find account.
        const user = await prisma.user.findUnique({
          where: {
            email: parsed.data.email,
          },
        });

        console.log("[LOGIN DEBUG] Account found:", !!user);
        console.log(
          "[LOGIN DEBUG] Password hash exists:",
          !!user?.passwordHash
        );

        // Verify password.
        const valid = user?.passwordHash
          ? await verifyPassword(
              parsed.data.password,
              user.passwordHash
            )
          : await verifyPassword(
              parsed.data.password,
              DUMMY_HASH
            );

        console.log("[LOGIN DEBUG] Password matches:", valid);
        console.log(
          "[LOGIN DEBUG] Email verified:",
          !!user?.emailVerifiedAt
        );

        // Reject invalid credentials.
        if (!user || !valid || !user.passwordHash) {
          console.log("[LOGIN DEBUG] Authentication rejected");
          return null;
        }

        // Require email verification.
        if (!user.emailVerifiedAt) {
          console.log("[LOGIN DEBUG] Email is not verified");
          return null;
        }

        console.log(
          "[LOGIN DEBUG] All authentication checks passed"
        );

        // Return authenticated user.
        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
        };
=======
// A valid-format hash of a random string, used only to equalize login timing.
const DUMMY_HASH = "scrypt$32768$8$1$00000000000000000000000000000000$" + "00".repeat(64);

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(raw) {
        const parsed = loginSchema.safeParse(raw);
        if (!parsed.success) return null;
        const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });
        // Always run a verification to keep timing similar whether or not the user exists.
        const valid = user?.passwordHash
          ? await verifyPassword(parsed.data.password, user.passwordHash)
          : await verifyPassword(parsed.data.password, DUMMY_HASH);
        if (!user || !valid || !user.passwordHash) return null;
        if (!user.emailVerifiedAt) return null; // verification required before login
        return { id: user.id, email: user.email, name: user.name, role: user.role };
>>>>>>> origin/main
      },
    }),
  ],
});
