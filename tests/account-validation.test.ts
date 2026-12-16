import { describe, expect, it } from "vitest";
import { deleteAccountSchema } from "@/lib/validation/account";
import { requestPasswordResetSchema, resetPasswordSchema } from "@/lib/validation/auth";
import { preferencesSchema, profileSchema } from "@/lib/validation/profile";

describe("deleteAccountSchema", () => {
  it("requires the exact confirmation word", () => {
    expect(deleteAccountSchema.safeParse({ password: "x", confirmation: "delete" }).success).toBe(false);
    expect(deleteAccountSchema.safeParse({ password: "x", confirmation: "DELETE" }).success).toBe(true);
  });
  it("requires a password and rejects unknown fields", () => {
    expect(deleteAccountSchema.safeParse({ password: "", confirmation: "DELETE" }).success).toBe(false);
    expect(deleteAccountSchema.safeParse({ password: "x", confirmation: "DELETE", role: "ADMIN" }).success).toBe(false);
  });
});

describe("password reset schemas", () => {
  it("normalizes the email", () => {
    expect(requestPasswordResetSchema.parse({ email: " A@B.com " }).email).toBe("a@b.com");
  });
  it("rejects short tokens and weak passwords", () => {
    expect(resetPasswordSchema.safeParse({ token: "short", password: "abcdefghi1" }).success).toBe(false);
    expect(resetPasswordSchema.safeParse({ token: "t".repeat(43), password: "weak" }).success).toBe(false);
    expect(resetPasswordSchema.safeParse({ token: "t".repeat(43), password: "abcdefghi1" }).success).toBe(true);
  });
});

describe("profile and preferences", () => {
  it("accepts a valid profile and rejects too many skills", () => {
    const base = { name: "Ada", username: "ada_l", bio: null, skills: ["js"], profileVisibility: "PUBLIC" as const };
    expect(profileSchema.safeParse(base).success).toBe(true);
    expect(profileSchema.safeParse({ ...base, skills: Array.from({ length: 21 }, (_, i) => `s${i}`) }).success).toBe(false);
  });
  it("rejects bad usernames", () => {
    const base = { name: "Ada", skills: [], profileVisibility: "PRIVATE" as const };
    for (const username of ["ab", "Has Space", "UPPER", "12345"]) {
      expect(profileSchema.safeParse({ ...base, username }).success).toBe(false);
    }
  });
  it("only accepts the three themes", () => {
    expect(preferencesSchema.safeParse({ theme: "DARK" }).success).toBe(true);
    expect(preferencesSchema.safeParse({ theme: "PINK" }).success).toBe(false);
  });
});
