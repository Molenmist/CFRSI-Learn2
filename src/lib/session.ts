import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { admissionRequired, graceSeconds } from "@/lib/portal/config";
import { decideAccess } from "@/lib/portal/rules";

export type SessionUser = { id: string; role: string };

/** Returns the signed-in user from the server session, or null. Always call this in route handlers. */
export async function getSessionUser(): Promise<SessionUser | null> {
  const session = await auth();
  if (!session?.user?.id) return null;
  // Re-check the database so deleted or demoted accounts lose access immediately.
  const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { id: true, role: true, suspendedAt: true } });
  // Suspended accounts lose access on their very next request, even with a valid session cookie.
  if (!user || user.suspendedAt) return null;
  // Students must be currently admitted via the CFRSI portal. Staff are not subject to admission.
  if (user.role === "STUDENT" && admissionRequired()) {
    const link = await prisma.portalLink.findUnique({ where: { userId: user.id }, select: { admitted: true, status: true, checkedAt: true } });
    if (!decideAccess({ role: user.role, suspended: false, link, now: new Date(), graceSeconds: graceSeconds() }).allowed) return null;
  }
  return { id: user.id, role: user.role };
}
