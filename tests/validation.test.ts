import { describe, expect, it } from "vitest";
import { registerSchema, changePasswordSchema } from "@/lib/validation/auth";
import { usernameSchema, profileSchema } from "@/lib/validation/profile";

describe("registerSchema", () => {
  const valid = { name: "Ada", email: "Ada@Example.com", password: "abcdefghi1" };

  it("accepts valid input and normalizes the email", () => {
    const r = registerSchema.parse(valid);
    expect(r.email).toBe("ada@example.com");
  });

  it("rejects passwords shorter than 10 characters", () => {
    expect(registerSchema.safeParse({ ...valid, password: "abc123" }).success).toBe(false);
  });

  it("rejects passwords without a number", () => {
    expect(registerSchema.safeParse({ ...valid, password: "abcdefghijk" }).success).toBe(false);
  });

  it("rejects unknown fields (strict mode, prevents mass assignment)", () => {
    expect(registerSchema.safeParse({ ...valid, role: "ADMIN" }).success).toBe(false);
  });
});

describe("changePasswordSchema", () => {
  it("rejects reusing the current password", () => {
    const r = changePasswordSchema.safeParse({ currentPassword: "same-pass-1", newPassword: "same-pass-1" });
    expect(r.success).toBe(false);
  });
});

describe("usernameSchema", () => {
  it.each([
    ["ab", false],
    ["valid_name1", true],
    ["Has-Caps", false],
    ["12345", false],
    ["spaces here", false],
  ])("%s -> valid=%s", (value, expected) => {
    expect(usernameSchema.safeParse(value).success).toBe(expected);
  });
});

describe("profileSchema", () => {
  it("caps skills at 20 entries", () => {
    const skills = Array.from({ length: 21 }, (_, i) => `skill${i}`);
    const r = profileSchema.safeParse({ name: "A", skills, profileVisibility: "PRIVATE" });
    expect(r.success).toBe(false);
  });

  it("rejects visibility values outside the enum", () => {
    expect(profileSchema.safeParse({ name: "A", profileVisibility: "FRIENDS" }).success).toBe(false);
  });
});
