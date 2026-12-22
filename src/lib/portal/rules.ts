/** Pure access rules. No I/O: everything the decision needs is passed in, so it is trivially testable. */
export type DenyReason = "NO_PORTAL_LINK" | "NOT_ADMITTED" | "PORTAL_UNREACHABLE" | "SUSPENDED";
export type AccessDecision = { allowed: true; kind: "STAFF" | "ADMITTED" } | { allowed: false; reason: DenyReason };

export interface LinkState { admitted: boolean; status: string; checkedAt: Date }

/** Everyone except a plain student is CFRSI staff (instructors, admins, moderators, content managers). */
export const isStaffRole = (role: string) => role !== "STUDENT";

export function decideAccess(i: { role: string; suspended: boolean; link: LinkState | null; now: Date; graceSeconds: number }): AccessDecision {
  if (i.suspended) return { allowed: false, reason: "SUSPENDED" };
  if (isStaffRole(i.role)) return { allowed: true, kind: "STAFF" };
  if (!i.link) return { allowed: false, reason: "NO_PORTAL_LINK" };
  if (!i.link.admitted) return { allowed: false, reason: "NOT_ADMITTED" };
  // Admitted at the last check, but that check is too old to rely on (the portal has been unreachable for too long).
  if (i.now.getTime() - i.link.checkedAt.getTime() > i.graceSeconds * 1000) return { allowed: false, reason: "PORTAL_UNREACHABLE" };
  return { allowed: true, kind: "ADMITTED" };
}

export function needsRecheck(link: LinkState, now: Date, recheckSeconds: number): boolean {
  return now.getTime() - link.checkedAt.getTime() >= recheckSeconds * 1000;
}

export const DENY_COPY: Record<DenyReason | "ACCOUNT_CONFLICT" | "LINK_EXPIRED" | "NOT_CONFIGURED" | "REPLAYED" | "SIGN_IN_FAILED", { title: string; body: string }> = {
  NO_PORTAL_LINK: { title: "Sign in through the CFRSI portal", body: "CFRSI Learn is open to admitted CFRSI students. Sign in at the CFRSI portal and open Learn from your dashboard." },
  NOT_ADMITTED: { title: "Your admission is not confirmed yet", body: "CFRSI Learn opens as soon as CFRSI confirms your admission. Your application status is shown on your portal dashboard." },
  PORTAL_UNREACHABLE: { title: "We could not confirm your admission", body: "We could not reach the CFRSI portal to confirm your access. Please try again in a few minutes." },
  SUSPENDED: { title: "This account is suspended", body: "Please contact CFRSI if you think this is a mistake." },
  ACCOUNT_CONFLICT: { title: "We could not link your account", body: "An account with your email already exists in CFRSI Learn and is not linked to your admission. Please contact CFRSI so we can fix this safely." },
  LINK_EXPIRED: { title: "That sign-in link has expired", body: "Sign-in links work once and expire after a minute. Open CFRSI Learn again from your portal dashboard." },
  REPLAYED: { title: "That sign-in link was already used", body: "Sign-in links work once. Open CFRSI Learn again from your portal dashboard." },
  NOT_CONFIGURED: { title: "CFRSI Learn sign-in is not available", body: "Portal sign-in is not set up on this server yet. Please contact CFRSI." },
  SIGN_IN_FAILED: { title: "We could not sign you in", body: "Please open CFRSI Learn again from your portal dashboard." },
};
