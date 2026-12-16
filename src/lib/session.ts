import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export type SessionUser = { id: string; role: string };

/** Returns the signed-in user from the server session, or null. Always call this in route handlers. */
export async function getSessionUser(): Promise<SessionUser | null> {
  const session = await auth();
  if (!session?.user?.id) return null;
  // Re-check the database so deleted or demoted accounts lose access immediately.
  const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { id: true, role: true, suspendedAt: true } });
  // Suspended accounts lose access on their very next request, even with a valid session cookie.
  return user && !user.suspendedAt ? { id: user.id, role: user.role } : null;
}
