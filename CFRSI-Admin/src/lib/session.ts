import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export type SessionUser = { id: string; role: string };

/**
 * Returns the signed-in STAFF user from the server session, or null. Always call this in route handlers and pages.
 * The role is re-read from the database, so deleted, suspended or demoted accounts lose access on their very next request.
 */
export async function getSessionUser(): Promise<SessionUser | null> {
  const session = await auth();
  if (!session?.user?.id) return null;
  const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { id: true, role: true, suspendedAt: true } });
  if (!user || user.suspendedAt || user.role === "STUDENT") return null;
  return { id: user.id, role: user.role };
}
