import { COURSE_BY_BATCH } from "./config";
import { PortalAuthError, verifySsoToken, type PortalErrorCode } from "./token";
import { decideAccess, isStaffRole, needsRecheck, type AccessDecision, type DenyReason, type LinkState } from "./rules";
import { PortalUnreachableError, type PortalAccess } from "./client";

export interface LinkRecord extends LinkState { userId: string; portalStudentId: string; registrationId: string; batchCode: string }
export interface UserRecord { id: string; email: string; name: string | null; role: string; suspended: boolean }

/** Everything the service needs from storage. The Prisma implementation lives in prisma-store.ts. */
export interface PortalStore {
  /** Records a token id. Returns false if it was already used (replay). */
  consumeJti(jti: string, expiresAt: Date): Promise<boolean>;
  findUserByEmail(email: string): Promise<UserRecord | null>;
  findUserById(id: string): Promise<UserRecord | null>;
  findLinkByPortalId(portalStudentId: string): Promise<LinkRecord | null>;
  findLinkByUserId(userId: string): Promise<LinkRecord | null>;
  /** Creates a STUDENT account and its portal link in one step. */
  createStudent(data: { email: string; name: string; link: Omit<LinkRecord, "userId"> }): Promise<UserRecord>;
  updateLink(userId: string, patch: Partial<Pick<LinkRecord, "admitted" | "status" | "registrationId" | "batchCode" | "checkedAt">>): Promise<void>;
  /** Approves or withdraws the student's enrolment in the course for their program (creating the course shell if needed). */
  setEnrollment(userId: string, batchCode: string, approved: boolean, note: string, now: Date): Promise<void>;
}

export type SignInFailure = PortalErrorCode | "NOT_ADMITTED" | "REPLAYED" | "ACCOUNT_CONFLICT" | "SUSPENDED" | "UNKNOWN_PROGRAM";
export type SignInResult = { ok: true; user: UserRecord } | { ok: false; code: SignInFailure };

const ADMITTED = "Admitted";

/** Verifies a portal hand-off token and provisions (or refreshes) the student's Learn account. Never trusts anything unsigned. */
export async function signInFromPortal(store: PortalStore, token: string, deps: { secret: string | null; now?: Date }): Promise<SignInResult> {
  const now = deps.now ?? new Date();
  let claims;
  try {
    claims = verifySsoToken(token, { secret: deps.secret, now: Math.floor(now.getTime() / 1000) });
  } catch (e) {
    if (e instanceof PortalAuthError) return { ok: false, code: e.code };
    throw e;
  }
  if (!(await store.consumeJti(claims.jti, new Date(claims.exp * 1000 + 60_000)))) return { ok: false, code: "REPLAYED" };

  const existing = await store.findLinkByPortalId(claims.sub);

  if (claims.status !== ADMITTED) {
    if (existing) { await store.updateLink(existing.userId, { admitted: false, status: claims.status, checkedAt: now }); await store.setEnrollment(existing.userId, existing.batchCode, false, "Admission withdrawn in the CFRSI portal", now); }
    return { ok: false, code: "NOT_ADMITTED" };
  }
  if (!COURSE_BY_BATCH[claims.batch]) return { ok: false, code: "UNKNOWN_PROGRAM" };

  let user: UserRecord | null;
  if (existing) {
    user = await store.findUserById(existing.userId);
    if (!user) return { ok: false, code: "ACCOUNT_CONFLICT" };
    if (user.suspended) return { ok: false, code: "SUSPENDED" };
    // A link only ever belongs to a student account. Never let it open a staff account.
    if (isStaffRole(user.role)) return { ok: false, code: "ACCOUNT_CONFLICT" };
    await store.updateLink(user.id, { admitted: true, status: claims.status, registrationId: claims.reg, batchCode: claims.batch, checkedAt: now });
  } else {
    // The portal does not verify email ownership, so an email match alone must NEVER link to an existing account.
    if (await store.findUserByEmail(claims.email)) return { ok: false, code: "ACCOUNT_CONFLICT" };
    user = await store.createStudent({ email: claims.email, name: claims.name, link: { portalStudentId: claims.sub, registrationId: claims.reg, batchCode: claims.batch, status: claims.status, admitted: true, checkedAt: now } });
  }
  await store.setEnrollment(user.id, claims.batch, true, "Admitted via the CFRSI portal", now);
  return { ok: true, user };
}

export interface RefreshDeps {
  now?: Date; recheckSeconds: number; graceSeconds: number;
  /** null when the portal is not configured (development): the stored state is used as it is */
  fetchAccess: ((email: string) => Promise<PortalAccess>) | null;
}

/**
 * The authoritative, database-backed admission check used by /gate. Staff pass. A student passes only if the portal
 * says they are admitted: re-asked when the last answer is older than the recheck interval, and a stale answer is
 * trusted for the grace period only if the portal cannot be reached.
 */
export async function refreshAccess(store: PortalStore, userId: string, deps: RefreshDeps): Promise<AccessDecision> {
  const now = deps.now ?? new Date();
  const user = await store.findUserById(userId);
  if (!user) return { allowed: false, reason: "NO_PORTAL_LINK" };
  const decide = (link: LinkState | null) => decideAccess({ role: user.role, suspended: user.suspended, link, now, graceSeconds: deps.graceSeconds });
  if (isStaffRole(user.role) || user.suspended) return decide(null);

  let link = await store.findLinkByUserId(userId);
  if (!link) return decide(null);

  if (deps.fetchAccess && needsRecheck(link, now, deps.recheckSeconds)) {
    try {
      const a = await deps.fetchAccess(user.email);
      // If the portal now maps this email to a different student, this link is no longer trustworthy.
      const admitted = a.admitted && a.studentId === link.portalStudentId;
      const batch = a.batch && COURSE_BY_BATCH[a.batch.toUpperCase()] ? a.batch.toUpperCase() : link.batchCode;
      await store.updateLink(userId, { admitted, status: a.status, registrationId: a.registrationId ?? link.registrationId, batchCode: batch, checkedAt: now });
      await store.setEnrollment(userId, batch, admitted, admitted ? "Admission confirmed by the CFRSI portal" : "Admission withdrawn in the CFRSI portal", now);
      link = { ...link, admitted, status: a.status, batchCode: batch, checkedAt: now };
    } catch (e) {
      if (!(e instanceof PortalUnreachableError)) throw e;
      // keep the stored state; decideAccess enforces the grace period
    }
  }
  return decide(link);
}

export const denyReasonOf = (d: AccessDecision): DenyReason | null => (d.allowed ? null : d.reason);
