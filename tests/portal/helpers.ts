import { createHmac } from "node:crypto";
import type { LinkRecord, PortalStore, UserRecord } from "@/lib/portal/service";

export const SECRET = "0123456789abcdef0123456789abcdef-test-secret";
export const T0 = 1_800_000_000;
export const NOW = new Date(T0 * 1000 + 5_000);

export function sign(payload: Record<string, unknown>, secret = SECRET) {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${createHmac("sha256", secret).update(`cfrsi-sso-v1.${body}`).digest("base64url")}`;
}
export const claims = (over: Record<string, unknown> = {}) => ({ v: 1, iss: "cfrsi-portal", aud: "cfrsi-learn", sub: "7", email: "asha@example.com", name: "Asha Rao", reg: "CFRSI-2612-ABC123", batch: "AI", status: "Admitted", iat: T0, exp: T0 + 60, jti: "jti-0001-aaaa", ...over });

export type Enrollment = { approved: boolean; note: string };
/** In-memory PortalStore with the same uniqueness rules as the database. */
export function fakeStore() {
  const users = new Map<string, UserRecord & { emailVerified?: boolean }>();
  const links = new Map<string, LinkRecord>();     // by userId
  const jtis = new Set<string>();
  const enrollments = new Map<string, Enrollment>();   // `${userId}:${batch}`
  const calls: string[] = [];
  let seq = 0;
  const store: PortalStore = {
    async consumeJti(jti) { calls.push("consumeJti"); if (jtis.has(jti)) return false; jtis.add(jti); return true; },
    async findUserByEmail(email) { calls.push("findUserByEmail"); return [...users.values()].find((u) => u.email === email) ?? null; },
    async findUserById(id) { calls.push("findUserById"); return users.get(id) ?? null; },
    async findLinkByPortalId(pid) { calls.push("findLinkByPortalId"); return [...links.values()].find((l) => l.portalStudentId === pid) ?? null; },
    async findLinkByUserId(uid) { calls.push("findLinkByUserId"); return links.get(uid) ?? null; },
    async createStudent({ email, name, link }) {
      calls.push("createStudent");
      if ([...users.values()].some((u) => u.email === email)) throw new Error("unique violation: email");
      const u = { id: `user-${++seq}`, email, name, role: "STUDENT", suspended: false, emailVerified: true };
      users.set(u.id, u); links.set(u.id, { ...link, userId: u.id }); return u;
    },
    async updateLink(uid, patch) { calls.push("updateLink"); const l = links.get(uid); if (!l) throw new Error("no link"); links.set(uid, { ...l, ...patch }); },
    async setEnrollment(uid, batch, approved, note) { calls.push("setEnrollment"); enrollments.set(`${uid}:${batch}`, { approved, note }); },
  };
  const addUser = (u: Partial<UserRecord> & { email: string }) => { const user = { id: `user-${++seq}`, name: null, role: "STUDENT", suspended: false, ...u }; users.set(user.id, user); return user; };
  const addLink = (userId: string, over: Partial<LinkRecord> = {}) => { const l: LinkRecord = { userId, portalStudentId: "7", registrationId: "CFRSI-2612-ABC123", batchCode: "AI", status: "Admitted", admitted: true, checkedAt: NOW, ...over }; links.set(userId, l); return l; };
  return { store, users, links, jtis, enrollments, calls, addUser, addLink };
}
