// Single source of truth for who may do what. Every sensitive route calls `can` on the SERVER with the role
// read from the database (see getSessionUser), never with a role sent by the browser.
export const ROLES = ["STUDENT", "INSTRUCTOR", "ADMIN", "SUPER_ADMIN", "MODERATOR", "CONTENT_MANAGER"] as const;
export type Role = (typeof ROLES)[number];

export const PERMISSIONS = [
  "admin.access", "analytics.view", "users.view", "users.role", "users.suspend", "content.manage", "certificates.manage",
  "moderation.queue", "moderation.act", "audit.view", "settings.view", "settings.manage", "announce.send",
  "projects.manage", "projects.review", "instructor.courses",
  "enrollments.review", "documents.upload", "documents.review",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

const ADMIN: Permission[] = [
  "admin.access", "analytics.view", "users.view", "users.role", "users.suspend", "content.manage", "certificates.manage",
  "moderation.queue", "moderation.act", "audit.view", "settings.view", "announce.send", "projects.manage", "projects.review", "instructor.courses",
  "enrollments.review", "documents.upload", "documents.review",
];

const MATRIX: Record<Role, readonly Permission[]> = {
  STUDENT: [],
  INSTRUCTOR: ["instructor.courses", "projects.review", "enrollments.review", "documents.upload"],
  CONTENT_MANAGER: ["admin.access", "content.manage", "projects.manage", "projects.review"],
  MODERATOR: ["admin.access", "moderation.queue", "moderation.act"],
  ADMIN,
  SUPER_ADMIN: [...ADMIN, "settings.manage"],
};

export function isRole(v: string): v is Role {
  return (ROLES as readonly string[]).includes(v);
}

/** Unknown roles and missing roles have no permissions. */
export function can(role: string | null | undefined, permission: Permission): boolean {
  if (!role || !isRole(role)) return false;
  return MATRIX[role].includes(permission);
}

const RANK: Record<Role, number> = { STUDENT: 0, INSTRUCTOR: 1, CONTENT_MANAGER: 1, MODERATOR: 1, ADMIN: 2, SUPER_ADMIN: 3 };

/**
 * Role changes. Nobody changes their own role, nobody touches an account of equal or higher rank than their own
 * (a SUPER_ADMIN may manage ADMINs), and nobody grants a role at or above their own rank unless they are SUPER_ADMIN.
 */
export function canAssignRole(actor: { id: string; role: string }, target: { id: string; role: string }, newRole: string): { ok: true } | { ok: false; reason: string } {
  if (!can(actor.role, "users.role")) return { ok: false, reason: "You may not change roles." };
  if (!isRole(actor.role) || !isRole(target.role) || !isRole(newRole)) return { ok: false, reason: "Unknown role." };
  if (actor.id === target.id) return { ok: false, reason: "You cannot change your own role." };
  if (actor.role === "SUPER_ADMIN") return { ok: true };
  if (RANK[target.role] >= RANK[actor.role]) return { ok: false, reason: "You cannot change the role of someone at or above your level." };
  if (RANK[newRole] >= RANK[actor.role]) return { ok: false, reason: "You cannot grant a role at or above your own level." };
  return { ok: true };
}

/** Which roles may open which admin area (used by the edge middleware and by pages). */
export const AREA_PERMISSION: Record<string, Permission> = {
  "/admin/users": "users.view",
  "/admin/moderation": "moderation.queue",
  "/admin/content": "content.manage",
  "/admin/audit": "audit.view",
  "/admin/settings": "settings.view",
  "/admin/certificates": "certificates.manage",
  "/admin/documents": "documents.review",
  "/instructor": "instructor.courses",
};
