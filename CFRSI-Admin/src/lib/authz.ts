import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser, type SessionUser } from "@/lib/session";
import { can, type Permission } from "@/lib/permissions";
import { ServiceError } from "@/lib/service-error";

/** Signed-in user whose role, read from the database, grants `permission`. 401 when anonymous, 403 otherwise. */
export async function requirePermission(permission: Permission): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw new ServiceError(401, "UNAUTHENTICATED", "Log in to continue.");
  if (!can(user.role, permission)) throw new ServiceError(403, "FORBIDDEN", "You do not have permission to do that.");
  return user;
}

/** Every admin, moderator and content action writes one of these. Meta must never hold passwords, tokens or code. */
export async function audit(actorId: string | null, action: string, targetType: string, targetId: string | null, summary: string, meta?: Record<string, unknown>) {
  await prisma.auditLog.create({ data: { actorId, action, targetType, targetId, summary: summary.slice(0, 300), meta: (meta ?? undefined) as Prisma.InputJsonValue | undefined } });
}
