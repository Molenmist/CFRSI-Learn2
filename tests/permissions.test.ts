import { describe, expect, it } from "vitest";
import { PERMISSIONS, ROLES, can, canAssignRole, type Permission, type Role } from "@/lib/permissions";

const GRANTS: Record<Role, Permission[]> = {
  STUDENT: [],
  INSTRUCTOR: ["instructor.courses", "projects.review", "enrollments.review", "documents.upload"],
  CONTENT_MANAGER: ["admin.access", "content.manage", "projects.manage", "projects.review"],
  MODERATOR: ["admin.access", "moderation.queue", "moderation.act"],
  ADMIN: ["admin.access", "analytics.view", "users.view", "users.role", "users.suspend", "content.manage", "certificates.manage", "moderation.queue", "moderation.act", "audit.view", "settings.view", "announce.send", "projects.manage", "projects.review", "instructor.courses", "enrollments.review", "documents.upload", "documents.review"],
  SUPER_ADMIN: [...PERMISSIONS],
};

describe("permission matrix, every role against every permission", () => {
  for (const role of ROLES) {
    for (const perm of PERMISSIONS) {
      it(`${role} ${GRANTS[role].includes(perm) ? "may" : "may not"} ${perm}`, () => {
        expect(can(role, perm)).toBe(GRANTS[role].includes(perm));
      });
    }
  }
  it("denies unknown, empty and missing roles", () => {
    expect(can("ROOT", "admin.access")).toBe(false);
    expect(can("", "admin.access")).toBe(false);
    expect(can(null, "admin.access")).toBe(false);
    expect(can(undefined, "users.role")).toBe(false);
  });
  it("only SUPER_ADMIN manages settings", () => {
    expect(ROLES.filter((r) => can(r, "settings.manage"))).toEqual(["SUPER_ADMIN"]);
  });
  it("moderators cannot manage users or content; content managers cannot moderate", () => {
    expect(can("MODERATOR", "users.role")).toBe(false);
    expect(can("MODERATOR", "content.manage")).toBe(false);
    expect(can("CONTENT_MANAGER", "moderation.act")).toBe(false);
  });
});

describe("role assignment (privilege escalation)", () => {
  const admin = { id: "a", role: "ADMIN" };
  const sup = { id: "s", role: "SUPER_ADMIN" };
  it("admins can promote a student to moderator", () => {
    expect(canAssignRole(admin, { id: "u", role: "STUDENT" }, "MODERATOR").ok).toBe(true);
  });
  it("admins cannot create admins or super admins", () => {
    expect(canAssignRole(admin, { id: "u", role: "STUDENT" }, "ADMIN").ok).toBe(false);
    expect(canAssignRole(admin, { id: "u", role: "STUDENT" }, "SUPER_ADMIN").ok).toBe(false);
  });
  it("admins cannot touch other admins or super admins", () => {
    expect(canAssignRole(admin, { id: "x", role: "ADMIN" }, "STUDENT").ok).toBe(false);
    expect(canAssignRole(admin, { id: "x", role: "SUPER_ADMIN" }, "STUDENT").ok).toBe(false);
  });
  it("nobody changes their own role", () => {
    expect(canAssignRole(sup, { id: "s", role: "SUPER_ADMIN" }, "STUDENT").ok).toBe(false);
    expect(canAssignRole(admin, { id: "a", role: "ADMIN" }, "SUPER_ADMIN").ok).toBe(false);
  });
  it("super admins can manage anyone else", () => {
    expect(canAssignRole(sup, { id: "x", role: "ADMIN" }, "STUDENT").ok).toBe(true);
    expect(canAssignRole(sup, { id: "u", role: "STUDENT" }, "SUPER_ADMIN").ok).toBe(true);
  });
  it("other roles cannot assign roles at all", () => {
    for (const role of ["STUDENT", "INSTRUCTOR", "MODERATOR", "CONTENT_MANAGER"]) {
      expect(canAssignRole({ id: "m", role }, { id: "u", role: "STUDENT" }, "STUDENT").ok).toBe(false);
    }
  });
  it("rejects unknown target roles", () => {
    expect(canAssignRole(sup, { id: "u", role: "STUDENT" }, "GOD").ok).toBe(false);
  });
});
